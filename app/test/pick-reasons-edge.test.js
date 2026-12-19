// Tester (2026-11-29), W1 "Why this pick" edge cases: ties, a bye, preseason / last season / the game being picked
// left out, a team with no games, equal or missing moneylines, and cards still drawing when the data has no `why`.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');

const ROOT = path.join(__dirname, '..', '..');
const DATA_FILE = path.join(__dirname, '..', 'samples', 'app-data.json');
const noPython = (() => { try { execFileSync('python3', ['--version']); return false; } catch (e) { return 'python3 not available'; } })();

// Made-up teams AAA/BBB/CCC: week 1 AAA–BBB tie, week 2 AAA bye, plus a preseason and a 2025 game that must not count.
const EDGE_PY = String.raw`
import sys, json
sys.path.insert(0, 'scripts')
import pick_reasons as P
H = 'game_id,season,game_type,week,gameday,away_team,away_score,home_team,home_score,result,home_rest,away_rest,home_qb_id,away_qb_id,home_qb_name,away_qb_name,roof'.split(',')
def row(gid, day, a, as_, h, hs, gt='REG', season='2026'):
    res = '' if hs == '' else str(int(hs) - int(as_))
    return dict(zip(H, [gid, season, gt, '1', day, a, as_, h, hs, res, '7', '7', 'q1', 'q2', 'Q H', 'Q A', 'outdoors']))
rows = [row('g1', '2026-09-10', 'AAA', '20', 'BBB', '20'), row('g2', '2026-09-17', 'BBB', '10', 'CCC', '30'),
        row('p1', '2026-08-20', 'AAA', '50', 'CCC', '0', gt='PRE'), row('o1', '2025-12-01', 'AAA', '0', 'CCC', '50', season='2025'),
        row('up', '2026-09-24', 'AAA', '', 'CCC', '')]
TG = P.team_games(rows); S = {t: P.stats(g) for t, g in TG.items()}
rating, qbs = P.model_inputs(rows)
names = {'AAA': 'Alpha As', 'BBB': 'Beta Bs', 'CCC': 'Gamma Cs'}
g = dict(id='up', away='AAA', home='CCC', awayName='Alpha As', homeName='Gamma Cs', awayML=150, homeML=-170)
out = dict(stats={t: [s['record'], s['games'], s['pf'], s['pa']] for t, s in S.items()},
           why=P.why(rows[-1], g, S, TG, rating, qbs, names),
           equal=P.why(rows[-1], dict(g, awayML=-110, homeML=-110), S, TG, rating, qbs, names),
           noml=P.why(rows[-1], dict(g, awayML=None, homeML=None), S, TG, rating, qbs, names),
           nogames=P.why(rows[-1], dict(g, away='DDD', awayName='Delta Ds'), S, TG, rating, qbs, names))
print(json.dumps(out))
`;

test('edge: ties count as ties, a bye is not a game, preseason / last season / the picked game are left out', { skip: noPython }, () => {
  const r = JSON.parse(execFileSync('python3', ['-c', EDGE_PY], { cwd: ROOT, encoding: 'utf8' }));
  assert.deepEqual(r.stats.AAA, ['0–0–1', 1, 20, 20], 'AAA: one tie, bye week, PRE and 2025 games not counted');
  assert.deepEqual(r.stats.BBB, ['0–1–1', 2, 15, 25]);
  assert.deepEqual(r.stats.CCC, ['1–0', 1, 30, 10], 'CCC: upcoming game and PRE/2025 games not counted');
  assert.deepEqual(r.why.last5.away, ['T 20–20 at Bs']);
  assert.equal(r.why.likely.side, 'HOME');
  assert.ok(r.why.likely.bullets.includes('Cs are 1–0 this season; As are 0–0–1.'));
  assert.ok(r.why.likely.bullets.length >= 3 && r.why.likely.bullets.length <= 5);
  assert.equal(r.equal.likely, undefined, 'equal prices: no favorite, no Most likely bullets');
  assert.equal(r.noml.likely, undefined, 'no prices: no Most likely bullets');
  assert.equal(r.nogames, null, 'a team with no games yet: no Why at all (nothing invented)');
});

let playwright = null;
try { playwright = require('playwright'); } catch (e) { playwright = null; }

test('browser 390px: data without any `why` still draws every Our Picks card, model picks fall back to the one-line reason', { skip: playwright ? false : 'playwright not available' }, async () => {
  const { buildHtml } = require('../build.js');
  const { pathToFileURL } = require('url');
  const data = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
  data.upcoming.forEach((g) => { delete g.why; });
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'why-edge-'));
  const dataFile = path.join(dir, 'app-data.json');
  fs.writeFileSync(dataFile, JSON.stringify(data));
  const file = path.join(__dirname, '..', '.test-why-edge-' + process.pid + '.html');
  fs.writeFileSync(file, buildHtml({ dataFile }));
  const browser = await playwright.chromium.launch();
  try {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    await context.route('**/*', (r) => (r.request().url().startsWith('file:') ? r.continue() : r.abort()));
    await context.clock.setFixedTime(new Date('2026-11-29T12:00:00Z'));
    await context.addInitScript(() => localStorage.setItem('bl-age-ok', 'yes'));
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.goto(pathToFileURL(file).href);
    const body = page.locator('#picks-body');
    assert.ok(await body.locator('.ml-card').count() >= 1, 'Most likely cards still drawn');
    assert.equal(await body.locator('.why-list, .why-note, .why-label').count(), 0, 'no empty Why parts');
    const model = body.locator('.pick-card');
    assert.ok(await model.count() >= 1, 'model pick cards still drawn');
    const c = model.first();
    await c.locator(':scope > .more-btn').click();
    assert.equal(await c.locator('.more .pick-reason').count(), 1, 'old one-line reason comes back');
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth), false);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
    try { fs.unlinkSync(file); } catch (e) { /* gone */ }
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

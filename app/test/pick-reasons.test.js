// "Why this pick" in football words (Nebula, 2026-11-29): bullets made by scripts/pick_reasons.py into app/samples/app-data.json,
// drawn by app/src/picks.js. Checks the numbers against games.csv (recomputed here in JS), 3–5 short bullets, no banned words,
// the market % and model numbers, and the card layout. Run: node --test
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const picks = require('../src/picks.js');
const plain = require('../src/plain.js');

const ROOT = path.join(__dirname, '..', '..');
const DATA_FILE = path.join(__dirname, '..', 'samples', 'app-data.json');
const data = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
const withWhy = data.upcoming.filter((g) => g.why);
const nick = (name) => String(name).split(/\s+/).pop();

// This season's completed games from games.csv, per team (a second, independent count).
function seasonStats() {
  const lines = fs.readFileSync(path.join(ROOT, 'data', 'nflverse', 'games.csv'), 'utf8').trim().split('\n');
  const head = lines[0].split(',');
  const col = (name) => head.indexOf(name);
  const games = lines.slice(1).map((l) => l.split(',')).filter((r) => r[col('season')] === '2026' && r[col('game_type')] === 'REG' && r[col('result')] !== '')
    .sort((a, b) => (a[col('gameday')] + a[col('game_id')]).localeCompare(b[col('gameday')] + b[col('game_id')]));
  const T = {};
  const add = (t, pf, pa) => (T[t] = T[t] || []).push({ pf, pa });
  games.forEach((r) => {
    const hs = Number(r[col('home_score')]), as = Number(r[col('away_score')]);
    add(r[col('home_team')], hs, as); add(r[col('away_team')], as, hs);
  });
  const out = {};
  Object.keys(T).forEach((t) => {
    const g = T[t], w = g.filter((x) => x.pf > x.pa).length, l = g.filter((x) => x.pf < x.pa).length, ties = g.length - w - l;
    out[t] = { record: w + '–' + l + (ties ? '–' + ties : ''), last5: g.slice(-5).filter((x) => x.pf > x.pa).length,
      pf: (g.reduce((s, x) => s + x.pf, 0) / g.length).toFixed(1), pa: (g.reduce((s, x) => s + x.pa, 0) / g.length).toFixed(1) };
  });
  return out;
}
const S = seasonStats();

function allLists() {
  const out = [];
  withWhy.forEach((g) => ['likely', 'spread', 'total', 'ml'].forEach((k) => { if (g.why[k]) out.push({ g, k, side: g.why[k].side, bullets: g.why[k].bullets }); }));
  return out;
}

test('the sample data has Why bullets for this week, and every list is 3–5 short bullets', () => {
  const lists = allLists();
  assert.ok(lists.length >= 10, 'lists: ' + lists.length);
  lists.forEach(({ g, k, bullets }) => {
    assert.ok(bullets.length >= 3 && bullets.length <= 5, g.id + ' ' + k + ': ' + bullets.length + ' bullets');
    bullets.forEach((b) => assert.ok(b.split(/\s+/).length <= 14, 'too long (' + b.split(/\s+/).length + ' words): ' + b));
  });
  // Every model pick shown on Our Picks has its own list.
  data.upcoming.filter((g) => g.leans).forEach((g) => ['spread', 'total', 'ml'].forEach((m) => {
    const side = g.leans[m] && g.leans[m].side;
    if (side) assert.deepEqual(picks.whyFor(g, m, side).length >= 3, true, g.id + ' ' + m);
  }));
});

test('no banned words: no locks, no "bet this", no guarantees, no made-up news', () => {
  const banned = /\blocks?\b|bet this|guarantee|sure thing|can't lose|cannot lose|free money|injur|ruled out|questionable|news/i;
  allLists().forEach(({ bullets }) => bullets.forEach((b) => assert.doesNotMatch(b, banned, b)));
});

test('numbers match games.csv: records, last 5 and points per game for every team named', () => {
  const byNick = {};
  data.upcoming.forEach((g) => { byNick[nick(g.awayName)] = g.away; byNick[nick(g.homeName)] = g.home; });
  let checked = 0;
  allLists().forEach(({ bullets }) => bullets.forEach((b) => {
    let m;
    const rec = /(\w+) are ([\d–]+) this season; (\w+) are ([\d–]+)\./.exec(b);
    if (rec) { assert.equal(S[byNick[rec[1]]].record, rec[2], b); assert.equal(S[byNick[rec[3]]].record, rec[4], b); checked++; }
    if ((m = /(\w+) won (\d) of their last 5; (\w+) won (\d)/.exec(b))) { assert.equal(S[byNick[m[1]]].last5, Number(m[2]), b); assert.equal(S[byNick[m[3]]].last5, Number(m[4]), b); checked++; }
    if ((m = /(\w+) score ([\d.]+),? (?:and )?allow ([\d.]+) a game; (\w+) score ([\d.]+), allow ([\d.]+)\./.exec(b))) {
      assert.deepEqual([S[byNick[m[1]]].pf, S[byNick[m[1]]].pa, S[byNick[m[4]]].pf, S[byNick[m[4]]].pa], [m[2], m[3], m[5], m[6]], b); checked++;
    }
    if ((m = /^(\w+) score ([\d.]+) a game; (\w+) allow ([\d.]+)\.$/.exec(b))) { assert.equal(S[byNick[m[1]]].pf, m[2], b); assert.equal(S[byNick[m[3]]].pa, m[4], b); checked++; }
  }));
  assert.ok(checked >= 20, 'checked ' + checked + ' bullets');
  // One team spelled out: the Raiders and Browns from games.csv.
  const g = data.upcoming.find((x) => x.id === '2026_12_LV_CLE');
  assert.ok(g.why.likely.bullets.includes('Browns are ' + S.CLE.record + ' this season; Raiders are ' + S.LV.record + '.'));
});

test('Most likely: first bullet is the market favorite with the same no-vig % the app uses; same favorite as the card', () => {
  withWhy.filter((g) => g.why.likely).forEach((g) => {
    const side = g.homeML < g.awayML ? 'HOME' : 'AWAY';
    assert.equal(g.why.likely.side, side, g.id);
    const p = plain.noVigChance(side === 'HOME' ? g.homeML : g.awayML, side === 'HOME' ? g.awayML : g.homeML).p;
    assert.equal(g.why.likely.bullets[0], 'The betting market favors the ' + nick(side === 'HOME' ? g.homeName : g.awayName) + ': about ' + Math.round(p * 100) + '% after removing the sportsbook\'s cut.');
  });
});

test('model picks: first bullet is what the model expects, from its own numbers', () => {
  withWhy.forEach((g) => {
    const L = g.leans;
    if (g.why.total) assert.match(g.why.total.bullets[0], new RegExp('^Our model expects about ' + Math.round(L.projTotal) + ' points; the over/under line is ' + g.total + '\\.$'));
    if (g.why.spread) assert.match(g.why.spread.bullets[0], new RegExp('^Our model expects (the \\w+ by about ' + Math.round(Math.abs(L.projMargin)) + '|a very close game);'));
    if (g.why.ml) {
      const mine = g.why.ml.side === 'HOME' ? L.modelHomeWin : 1 - L.modelHomeWin;
      assert.match(g.why.ml.bullets[0], new RegExp('win about ' + Math.round(mine * 100) + ' in 100 games like this'));
    }
    ['spread', 'ml'].forEach((m) => { if (g.why[m]) assert.match(g.why[m].bullets[1], /^Team strength, points better than average: \w+ [+−]\d+\.\d, \w+ [+−]\d+\.\d\.$/); });
  });
});

test('the stored bullets are exactly what scripts/pick_reasons.py makes today (data is up to date)', { skip: (() => { try { execFileSync('python3', ['--version']); return false; } catch (e) { return 'python3 not available'; } })() }, () => {
  const code = [
    'import json, sys; sys.path.insert(0, "scripts")',
    'from pick_reasons import add_reasons',
    'd = json.load(open(sys.argv[1])); gl = {r["game"]: r for r in json.load(open("backtests/game_lines_v1_rows.json"))}',
    'up = [dict((k, v) for k, v in g.items() if k != "why") for g in d["upcoming"]]',
    'names = dict([(g["away"], g["awayName"]) for g in up] + [(g["home"], g["homeName"]) for g in up] + [(g["away"], g["awayName"]) for g in d["lastweek"]] + [(g["home"], g["homeName"]) for g in d["lastweek"]])',
    'add_reasons(up, names, gl_rows=gl); print(json.dumps({g["id"]: g.get("why") for g in up}))'].join('\n');
  const fresh = JSON.parse(execFileSync('python3', ['-c', code, DATA_FILE], { cwd: ROOT, encoding: 'utf8' }));
  data.upcoming.forEach((g) => assert.deepEqual(fresh[g.id] || undefined, g.why || undefined, g.id));
});

test('card: Most likely shows the first 3 bullets, the note once; the rest and last-5 scores sit in Show me more; Watch out is marked', () => {
  const g = withWhy.find((x) => x.why.likely && x.why.likely.bullets.length > 3 && x.why.likely.bullets.some((b) => /^Watch out:/.test(b)) && x.why.likely.bullets.indexOf(x.why.likely.bullets.find((b) => /^Watch out:/.test(b))) < 3);
  assert.ok(g, 'a sample game with a visible Watch out');
  const html = picks.likelyCardHtml({ g, side: g.why.likely.side, bucket: data.mostLikely.buckets[0] });
  const [card, more] = html.split('class="more-btn"');
  assert.equal((card.match(/<li/g) || []).length, 3);
  assert.equal((card.match(/Reasons explain the pick — they don&#39;t guarantee it\.|Reasons explain the pick — they don't guarantee it\./g) || []).length, 1);
  assert.equal((html.match(/why-note/g) || []).length, 1, 'note once per card');
  assert.match(card, /<li class="why-watch"><b>Watch out:<\/b> /);
  assert.equal((more.match(/<li/g) || []).length, g.why.likely.bullets.length - 3);
  assert.match(more, /last 5 \(newest first\): [WLT] \d+–\d+ (vs|at) /);
  // No Why data (older files): the card is unchanged, no empty list.
  const bare = Object.assign({}, g); delete bare.why;
  assert.doesNotMatch(picks.likelyCardHtml({ g: bare, side: 'HOME', bucket: data.mostLikely.buckets[0] }), /why-|more-btn/);
  assert.deepEqual(picks.whyFor(g, 'likely', g.why.likely.side === 'HOME' ? 'AWAY' : 'HOME'), [], 'other side: no bullets');
  assert.equal(picks.whyHtml([]), '');
  assert.equal(picks.WHY_NOTE, 'Reasons explain the pick — they don\'t guarantee it.');
});

let playwright = null;
try { playwright = require('playwright'); } catch (e) { playwright = null; }
const skip = playwright ? false : 'playwright not available';

test('browser 390px on the real sample data: Why on every Our Picks card; model Why inside Show me more', { skip }, async () => {
  const { buildHtml } = require('../build.js');
  const { pathToFileURL } = require('url');
  const file = path.join(__dirname, '..', '.test-why-' + process.pid + '.html');
  fs.writeFileSync(file, buildHtml({ dataFile: DATA_FILE }));
  const browser = await playwright.chromium.launch();
  try {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    await context.route('**/*', (r) => (r.request().url().startsWith('file:') ? r.continue() : r.abort()));
    await context.clock.setFixedTime(new Date('2026-11-29T12:00:00Z')); // Sunday morning, before the week-12 games
    await context.addInitScript(() => localStorage.setItem('bl-age-ok', 'yes'));
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.goto(pathToFileURL(file).href);
    const body = page.locator('#picks-body');
    const likely = body.locator('.ml-card');
    assert.ok(await likely.count() >= 1);
    for (let i = 0; i < await likely.count(); i++) {
      const c = likely.nth(i);
      const shown = c.locator(':scope > .why-list > li');
      assert.equal(await shown.count(), 3, 'three bullets without a tap');
      assert.ok(await shown.first().isVisible());
      assert.match(await shown.first().innerText(), /^The betting market favors the \w+: about \d+% after removing the sportsbook's cut\.$/);
      assert.equal((await c.locator(':scope > .why-note').innerText()).trim(), 'Reasons explain the pick — they don\'t guarantee it.');
      assert.doesNotMatch(await c.innerText(), /\block\b|bet this|chance to win/i);
    }
    const model = body.locator('.pick-card');
    assert.ok(await model.count() >= 1);
    for (let i = 0; i < await model.count(); i++) {
      const c = model.nth(i);
      assert.equal(await c.locator(':scope > .why-list').count(), 0, 'model Why sits inside Show me more');
      await c.locator(':scope > .more-btn').click();
      const n = await c.locator('.more .why-list > li').count();
      assert.ok(n >= 3 && n <= 5, 'model bullets: ' + n);
      assert.match(await c.locator('.more .why-list > li').first().innerText(), /^Our model/);
      assert.equal(await c.locator('.more .why-note').count(), 1);
      assert.equal(await c.locator('.more .pick-reason').count(), 0, 'the Why list replaces the one-line reason');
    }
    const rose = await body.locator('li.why-watch').first().evaluate((e) => getComputedStyle(e, '::marker').color);
    assert.equal(rose, 'rgb(244, 63, 94)', 'Watch out marker is rose');
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    assert.equal(overflow, false, 'no sideways scroll at 390px');
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
    try { fs.unlinkSync(file); } catch (e) { /* gone */ }
  }
});

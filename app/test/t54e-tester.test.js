// T54e tester checks (Tess): extra edge cases beyond app/test/t54e-game-card-weather-demo-words.test.js.
// - T54e's own change (e4420f3 -> fb392b5), pinned at BOTH ends: only glossary.js, index.html and the new test changed;
//   index.html grew by under 4 KB and carries the new text; Break-even, Hit rate, Pass, Payout and the T54–T54d words
//   (and every other word) are byte-identical across it; only the five rule lines were rewritten
// - today: the five words carry their three fields
// - EVERY number in the new text is accounted for, tied to the app's own code where it exists
// - words that already link TO the five (Record, Last 5, Points a game) now land on sheets with the new sections
// - search: strings that only live in the new text find nothing new
// - browser on the REAL data (samples/app-data.json, as in app/index.html): Learn -> Games, tap Division place in a
//   game card's "How they're doing" panel -> Last meetings -> Neutral site; tap Kickoff forecast (Open-Meteo answered
//   locally with a made-up forecast, nothing leaves the machine) -> Weather -> Total, at 320 / 390 / 1280
// - browser: demo cards all carry DEMO; the built-in demo looks the same on two different device dates;
//   Enter and Space on every Related word of the five; double-click on every Related word; 320x568 reach
// Served over http by test/serve.js; every outside request is blocked or answered locally. Fake data only. Run: node --test
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const Module = require('module');
const { execFileSync } = require('child_process');
const glossary = require('../src/glossary.js');
const render = require('../src/render.js');
const games = require('../src/games.js');
const S = require('../src/library-search.js');
const { LESSONS } = require('../src/lessons.js');
const { buildHtml } = require('../build.js');
const { startServer } = require('./serve.js');

let playwright = null;
try { playwright = require('playwright'); } catch (e) { playwright = null; }
const skip = playwright ? false : 'playwright not available';

const T = glossary.TERMS;
const FIVE = ['division-place', 'head-to-head', 'neutral-site', 'weather', 'demo-data'];
const EARLIER = ['moneyline', 'spread', 'total', 'parlay', 'push', 'over-under', 'odds', 'minus-odds', 'plus-odds', 'prop',
  'line', 'half-point', 'stake', 'payout', 'hit-miss', 'bankroll', 'record', 'last-5', 'points-per-game', 'consensus'];
const NEW_FIELDS = ['technical', 'misconception', 'related'];
const TEXT_FIELDS = ['technical', 'misconception'];
const ROOT = path.join(__dirname, '..', '..');

const BEFORE = 'e4420f3';
const AFTER = 'fb392b5';
function git(args) {
  try { return execFileSync('git', args, { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'] }); } catch (e) { return null; }
}
const gitShow = (rev, file) => git(['show', rev + ':' + file]);
const oldGlossarySrc = gitShow(BEFORE, 'app/src/glossary.js');
const newGlossarySrc = gitShow(AFTER, 'app/src/glossary.js');
const noGit = oldGlossarySrc && newGlossarySrc ? false : 'T54e commits not available in git';
function loadGlossary(src, name) {
  const m = new Module(path.join(__dirname, '..', 'src', name));
  m.filename = m.id; m.paths = Module._nodeModulePaths(path.dirname(m.id));
  m._compile(src, m.id);
  return m.exports.TERMS;
}

test('T54e Tess: T54e itself (e4420f3 -> fb392b5) changed only glossary.js, index.html and its new test', { skip: noGit }, () => {
  const files = git(['diff', '--name-only', BEFORE, AFTER]).trim().split('\n').sort();
  assert.deepEqual(files, ['app/index.html', 'app/src/glossary.js', 'app/test/t54e-game-card-weather-demo-words.test.js']);
});

test('T54e Tess: T54e itself grew index.html by under 4 KB and put the new text in it', { skip: noGit }, () => {
  const before = gitShow(BEFORE, 'app/index.html');
  const after = gitShow(AFTER, 'app/index.html');
  const grew = Buffer.byteLength(after) - Buffer.byteLength(before);
  assert.ok(grew > 0 && grew < 4096, 'grew by ' + grew + ' bytes');
  const NEW = loadGlossary(newGlossarySrc, 'glossary-t54e-tess.js');
  FIVE.forEach((k) => TEXT_FIELDS.forEach((f) => assert.ok(after.includes(NEW[k][f].replace(/'/g, "\\'")), k + '.' + f + ' in index.html in full')));
});

test('T54e Tess: across T54e, every word except the five is byte-identical (Break-even, Hit rate, Pass, Payout, T54–T54d named)', { skip: noGit }, () => {
  const OLD = loadGlossary(oldGlossarySrc, 'glossary-before-t54e-tess.js');
  const NEW = loadGlossary(newGlossarySrc, 'glossary-after-t54e-tess.js');
  assert.deepEqual(Object.keys(NEW), Object.keys(OLD));
  Object.keys(NEW).forEach((k) => {
    if (FIVE.includes(k)) {
      NEW_FIELDS.forEach((f) => assert.ok(!(f in OLD[k]) && (f in NEW[k]), k + '.' + f + ' added'));
      assert.deepEqual(Object.keys(NEW[k]), Object.keys(OLD[k]).concat(NEW_FIELDS), k + ' field order');
      Object.keys(OLD[k]).forEach((f) => assert.deepEqual(NEW[k][f], OLD[k][f], k + '.' + f + ' unchanged'));
    } else {
      assert.equal(JSON.stringify(NEW[k]), JSON.stringify(OLD[k]), k + ' unchanged');
    }
  });
  ['break-even', 'hit-rate', 'pass', 'payout'].concat(EARLIER).forEach((k) => {
    assert.equal(JSON.stringify(NEW[k]), JSON.stringify(OLD[k]), k + ' byte-identical');
    assert.equal(JSON.stringify(T[k]), JSON.stringify(OLD[k]), k + ' byte-identical today');
  });
  assert.equal(T.payout.term, OLD.payout.term, 'Payout label unchanged');
  const diff = git(['diff', '-U0', BEFORE, AFTER, '--', 'app/src/glossary.js']);
  const removed = diff.split('\n').filter((l) => l.startsWith('-') && !l.startsWith('---'));
  assert.equal(removed.length, 5, 'only the five rule lines were re-written (to add a comma)');
  removed.forEach((l) => assert.match(l, /^-\s+rule: '.*' \},$/));
});

test('T54e Tess: the five words carry their three new fields today', () => {
  FIVE.forEach((k) => {
    TEXT_FIELDS.forEach((f) => assert.ok(typeof T[k][f] === 'string' && T[k][f].length > 20, k + '.' + f));
    assert.ok(Array.isArray(T[k].related) && T[k].related.length >= 3, k + '.related');
    T[k].related.forEach((r) => assert.ok(T[r] && r !== k && r !== 'pass', k + ' -> ' + r + ' is a real other word'));
  });
});

test('T54e Tess: every number in the new text is accounted for', () => {
  const nums = (t) => t.match(/\d+(?:\.\d+)?%?/g) || [];
  const gsrc = fs.readFileSync(path.join(__dirname, '..', 'src', 'games.js'), 'utf8');
  // Weather limits, found from the app's own code (edges just below and at each limit).
  const f = (w) => games.weatherFlags(Object.assign({ temp: 50, wind: 0, gust: 0, rainChance: 0 }, w));
  const windAt = [14, 15].map((v) => f({ wind: v }).wind), gustAt = [24, 25].map((v) => f({ gust: v }).wind);
  const rainAt = [49, 50].map((v) => f({ rainChance: v }).rain), coldAt = [32, 33].map((v) => f({ temp: v }).cold);
  assert.deepEqual([windAt, gustAt, rainAt, coldAt], [[false, true], [false, true], [false, true], [true, false]]);
  // Rounding edge: 14.5 mph rounds to 15 and is flagged, 24.4 gusts round to 24 and aren't.
  assert.equal(f({ wind: 14.5 }).wind, true);
  assert.equal(f({ gust: 24.4 }).wind, false);
  const kick = Date.parse('2027-01-03T18:00:00Z');
  const outdoor = [{ kickoff: '2027-01-03T18:00:00Z', roof: 'outdoors' }];
  const refresh = games.weatherDelay(outdoor, kick - 3600e3) / 60000, live = games.weatherDelay(outdoor, kick + 3600e3) / 60000;
  assert.deepEqual([refresh, live], [30, 10]);
  assert.ok(gsrc.includes('since 1999') && gsrc.includes('ms.slice(0, 3)'), 'back to 1999, up to 3 meetings');
  const lesson = (id) => String(LESSONS.findIndex((l) => l.id === id) + 1);
  const expected = {
    'division-place.technical': ['4', '7', '3', '6', '4', '6', '4', '2', '8', '1', '2', '2', '4', '4'],
    'division-place.misconception': ['1'],
    'head-to-head.technical': ['3', '1999', '2', '3', '2', '1'],
    'head-to-head.misconception': ['3', '101', lesson('prop-averages'), lesson('matchup-home-away')],
    'neutral-site.technical': ['5'],
    'neutral-site.misconception': ['101', lesson('matchup-home-away')],
    'weather.technical': [String(refresh), String(live), '15', '25', '50%', '32', '12', '26'],
    'weather.misconception': ['101', lesson('line-movement')],
    'demo-data.technical': [],
    'demo-data.misconception': [],
  };
  assert.deepEqual(expected['head-to-head.misconception'], ['3', '101', '17', '20']);
  assert.deepEqual(expected['weather.misconception'], ['101', '13']);
  FIVE.forEach((k) => TEXT_FIELDS.forEach((fl) => assert.deepEqual(nums(T[k][fl]), expected[k + '.' + fl], k + '.' + fl + ' numbers')));
  // Division example, through the app's own "2nd of 4, tied" wording (games.formHtml).
  const rows = [[7, 3], [6, 4], [6, 4], [2, 8]];
  const pct = rows.map(([w, l]) => (2 * w) / (2 * (w + l)));
  const shown = pct.map((p) => {
    const place = 1 + pct.filter((q) => q > p).length, tied = pct.filter((q) => q === p).length > 1;
    const g = { away: 'AAA', home: 'BBB', awayName: 'Made A', homeName: 'Made B', form: { away: { record: '0–0', homeRec: '0–0', awayRec: '0–0', div: { name: 'Made-up', place, tied, of: 4 }, pf: 0, pa: 0, last5: [] }, home: null, meetings: [] } };
    return games.formHtml(g, {}, 0).match(/(\d+(?:st|nd|rd|th) of 4(?:, tied)?)/)[1];
  });
  assert.deepEqual(shown, ['1st of 4', '2nd of 4, tied', '2nd of 4, tied', '4th of 4']);
  // Made-up weather example: 12 mph with 26 gusts shows the gusts and a wind warning.
  const d = games.describeWeather({ temp: 50, wind: 12, gust: 26, rainChance: 0 });
  assert.ok(d.text.includes('wind 12 mph, gusts 26'), d.text);
  assert.ok(d.warn.some((w) => /wind/i.test(w)));
  // "won 2 of the last 3": the app's own summary for 2 wins and 1 loss.
  const ms = [{ away: 'AAA', home: 'BBB', awayScore: 20, homeScore: 10 }, { away: 'BBB', home: 'AAA', awayScore: 3, homeScore: 17 }, { away: 'AAA', home: 'BBB', awayScore: 7, homeScore: 14 }];
  assert.equal(games.meetingSummary(ms, 'AAA', 'Made A', 'Made B'), 'Made A won 2 of the last 3.');
});

test('T54e Tess: the meetings and neutral-site wording the text quotes is what the app prints', () => {
  const nameOf = (c) => ({ AAA: 'Made A', BBB: 'Made B' }[c]);
  const neutral = games.meetingText({ date: '2020-10-04', away: 'AAA', home: 'BBB', awayScore: 24, homeScore: 7, neutral: true, stadium: 'Made-up Stadium', playoff: true }, nameOf);
  assert.equal(neutral, 'Oct 4, 2020 · Made A 24, Made B 7 · at Made-up Stadium (neutral site) · Playoffs');
  const g = { away: 'AAA', home: 'BBB', awayName: 'Made A', homeName: 'Made B', form: {
    away: { record: '1–0', homeRec: '0–0', awayRec: '0–0', neutralRec: '1–0', div: null, pf: 24, pa: 7, last5: [{ res: 'W', pf: 24, pa: 7, oppName: 'B', where: 'neutral' }] }, home: null, meetings: [] } };
  const h = games.formHtml(g, {}, 0);
  assert.ok(h.includes('Neutral site 1–0'), 'records list neutral apart');
  assert.ok(h.includes('W 24–7 vs B (neutral site)'), 'last 5 chip says (neutral site)');
  assert.ok(h.includes('No meetings in our data (since 1999).'), 'no meetings wording');
  assert.ok(h.includes('data-term="head-to-head"') && h.includes('data-term="division-place"'), 'panel words still tappable with no meetings / no division');
});

test('T54e Tess: words that already linked to the five now land on sheets with the new sections', () => {
  const into = {};
  Object.keys(T).forEach((k) => (T[k].related || []).forEach((r) => { if (FIVE.includes(r)) (into[r] = into[r] || []).push(k); }));
  assert.ok((into['division-place'] || []).includes('record'), 'Record -> Division place');
  assert.ok((into['head-to-head'] || []).length > 0, 'something links to Last meetings');
  FIVE.forEach((k) => {
    const h = render.renderHelpEntry(k);
    ['The exact meaning', 'Common mix-up', 'Related words'].forEach((hd) => assert.equal((h.match(new RegExp('class="eyebrow">' + hd + '<', 'g')) || []).length, 1, k + ' one ' + hd));
    assert.ok(!/\[\[|\]\]|undefined|NaN/.test(h), k + ' no leftovers');
    assert.ok(!h.includes('data-open-term="' + k + '"'), k + ' does not link to itself');
    TEXT_FIELDS.forEach((f) => assert.equal(h.split(render.esc(T[k][f])).length - 1, 1, k + '.' + f + ' shown once, escaped'));
    if (/"/.test(T[k].technical + T[k].misconception)) assert.ok(h.includes('&quot;'), k + ' double quotes escaped');
  });
});

test('T54e Tess: search ignores strings that only live in the new text', () => {
  const stripped = {};
  Object.keys(T).forEach((k) => {
    const copy = Object.assign({}, T[k]);
    if (FIVE.includes(k)) NEW_FIELDS.forEach((f) => delete copy[f]);
    stripped[k] = copy;
  });
  ['win %', 'half a win', 'official standings', 'moved cities', 'tiny sample', 'international game', 'traveled', 'fans',
    'Open-Meteo', 'nearest kickoff', 'gusts', '26 mph', 'automatic Under', 'DEMO tag', 'practice reading', 'invented', 'tip',
    '7–3', '1st', 'Playoffs', '', '   ', 'DIVISION', 'Weather', 'h2h', 'neutral']
    .forEach((q) => {
      const now = S.search(q, { terms: T, findTerm: glossary.findTerm, lessons: LESSONS });
      const before = S.search(q, { terms: stripped, findTerm: glossary.findTerm, lessons: LESSONS });
      assert.deepEqual(now, before, 'library search: ' + JSON.stringify(q));
    });
});

// ---- Browser ----
let FIX, REAL, srv, browser;
async function setup() {
  if (browser) return;
  FIX = path.join(__dirname, '..', '.test-t54et-fix-' + process.pid + '.html');
  REAL = path.join(__dirname, '..', '.test-t54et-real-' + process.pid + '.html');
  fs.writeFileSync(FIX, buildHtml({ dataFile: path.join(__dirname, 'fixtures', 'app-data.json'), ufcDir: path.join(__dirname, 'fixtures', 'ufc') }));
  fs.writeFileSync(REAL, buildHtml()); // the real games data, same as app/index.html
  srv = await startServer();
  browser = await playwright.chromium.launch();
}
test.after(async () => {
  if (browser) await browser.close();
  if (srv) await srv.close();
  [FIX, REAL].forEach((f) => { if (f) { try { fs.unlinkSync(f); } catch (e) { /* gone */ } } });
});

// A made-up Open-Meteo answer: 50°F, 12 mph wind, 26 mph gusts, 0% rain every hour around kickoff.
function fakeForecast(kickIso) {
  const k = Date.parse(kickIso), time = [];
  for (let h = -48; h <= 48; h++) time.push(new Date(k + h * 3600e3).toISOString().slice(0, 13) + ':00');
  const n = time.length, fill = (v) => Array(n).fill(v);
  return { hourly: { time, temperature_2m: fill(50), wind_speed_10m: fill(12), wind_gusts_10m: fill(26), precipitation_probability: fill(0) } };
}

async function open(width, opts) {
  await setup();
  opts = opts || {};
  const ctx = await browser.newContext({ viewport: { width, height: opts.height || 800 } });
  const outside = [];
  await ctx.route('**/*', (r) => {
    const u = r.request().url();
    if (srv.isOwn(u)) return r.continue();
    if (opts.forecast && u.startsWith(games.WEATHER_HOST)) { outside.push('weather(local)'); return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(opts.forecast) }); }
    outside.push(u);
    return r.abort();
  });
  await ctx.addInitScript(() => { try { localStorage.setItem('bl-age-ok', 'yes'); localStorage.setItem('fts-tip-dismissed', '1'); } catch (e) { /* none */ } });
  const p = await ctx.newPage();
  if (opts.time) await p.clock.setFixedTime(opts.time);
  p.errors = [];
  p.outside = outside;
  p.on('pageerror', (e) => p.errors.push(String(e)));
  await p.goto(srv.urlFor(opts.real ? REAL : FIX));
  return { ctx, p };
}
const title = async (p) => (await p.textContent('#sheet-title')).trim();
const re = (k) => new RegExp('^' + T[k].term.replace(/[()/.]/g, '\\$&') + '$');
const related = (p, k) => p.locator('#sheet-body .gloss-related .word[data-open-term="' + k + '"]');
const sheetOpen = (p) => p.evaluate(() => !document.getElementById('sheet-backdrop').hidden);
async function fits(p, where) {
  const f = await p.evaluate(() => {
    const b = document.getElementById('sheet-body');
    return { page: document.documentElement.scrollWidth <= window.innerWidth, body: b.scrollWidth <= b.clientWidth + 1 };
  });
  assert.ok(f.page, where + ': page scrolls sideways');
  assert.ok(f.body, where + ': sheet body scrolls sideways');
}
async function hasSections(p, k, where) {
  assert.ok(await sheetOpen(p), where + ': sheet open');
  assert.match(await title(p), re(k), where);
  const body = await p.locator('#sheet-body').innerText();
  ['The exact meaning', 'Common mix-up', 'Related words'].forEach((hd) => assert.ok(body.toLowerCase().includes(hd.toLowerCase()), where + ': ' + hd));
  TEXT_FIELDS.forEach((f) => assert.ok(body.includes(T[k][f]), where + ': ' + f + ' verbatim'));
  ['short', 'story', 'screen', 'rule'].forEach((f) => assert.ok(body.includes(T[k][f]), where + ': ' + f + ' as before'));
  await fits(p, where);
}
async function openFromGlossary(p, k) {
  if (await sheetOpen(p)) await p.evaluate(() => window.BL.ui.closeSheet());
  await p.evaluate(() => window.BL.ui.selectTab('glossary'));
  await p.fill('#gloss-search', '');
  await p.locator('.gloss-item[data-open-term="' + k + '"]').evaluate((el) => el.click());
  assert.match(await title(p), re(k));
}

const realData = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'samples', 'app-data.json'), 'utf8'));
const outdoorGame = (realData.upcoming || []).find((g) => g.form && g.form.away && g.form.away.div && g.roof === 'outdoors' && g.lat !== undefined && g.lat !== null);

for (const width of [320, 390, 1280]) {
  test('T54e Tess ' + width + 'px real data: game card Division place -> Last meetings -> Neutral site; Kickoff forecast -> Weather -> Total', { skip: skip || (!outdoorGame && 'no outdoor game with form in the real data'), timeout: 180000 }, async () => {
    const kick = Date.parse(outdoorGame.kickoff);
    const { ctx, p } = await open(width, { real: true, time: kick - 24 * 3600e3, forecast: fakeForecast(outdoorGame.kickoff) });
    try {
      await p.click('.tab[data-tab="learn"]');
      await p.click('.seg[data-tab="games"]');
      const card = p.locator('#screen-games .game-card[data-game="' + outdoorGame.id + '"]');
      assert.equal(await card.count(), 1, 'card for ' + outdoorGame.id);
      assert.ok((await card.locator('.form-panel').textContent()).includes('How they\'re doing'), 'How they\'re doing panel shown');
      assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), 'Games screen: no sideways scroll');
      // Acceptance 1, on the real card.
      const dp = card.locator('.form-panel .term[data-term="division-place"]');
      await dp.scrollIntoViewIfNeeded();
      await dp.click();
      await hasSections(p, 'division-place', 'card -> Division place');
      await related(p, 'head-to-head').click();
      await hasSections(p, 'head-to-head', 'Division place -> Last meetings');
      await related(p, 'neutral-site').click();
      await hasSections(p, 'neutral-site', 'Last meetings -> Neutral site');
      await p.evaluate(() => window.BL.ui.closeSheet());
      // The panel's own Last meetings word too.
      await card.locator('.form-panel .term[data-term="head-to-head"]').click();
      await hasSections(p, 'head-to-head', 'card -> Last meetings');
      await p.evaluate(() => window.BL.ui.closeSheet());
      // Acceptance 2: the Kickoff forecast line (inside "Show me more"), answered with the made-up forecast.
      await card.locator('.more-btn').first().click();
      const wx = card.locator('[data-weather="' + outdoorGame.id + '"] .term[data-term="weather"]');
      await wx.waitFor({ state: 'visible', timeout: 10000 });
      assert.equal((await wx.innerText()).trim(), 'Kickoff forecast');
      assert.ok((await card.locator('[data-weather="' + outdoorGame.id + '"]').innerText()).includes('gusts 26'), 'made-up 12 mph / 26 gusts shows the gusts');
      assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), 'forecast line: no sideways scroll');
      await wx.scrollIntoViewIfNeeded();
      await wx.click();
      await hasSections(p, 'weather', 'Kickoff forecast -> Weather');
      await related(p, 'total').click();
      assert.match(await title(p), re('total'));
      assert.ok((await p.locator('#sheet-body').innerText()).includes(T.total.short), 'Total sheet as before');
      await fits(p, 'Weather -> Total');
      assert.deepEqual(p.errors, []);
      assert.deepEqual(p.outside.filter((u) => u !== 'weather(local)' && !u.startsWith('https://site.api.espn.com/')), [], 'no other outside requests');
    } finally { await ctx.close(); }
  });

  test('T54e Tess ' + width + 'px: Enter and Space open every Related word of the five; Back returns; nothing scrolls sideways', { skip, timeout: 240000 }, async () => {
    const { ctx, p } = await open(width);
    try {
      for (const k of FIVE) {
        for (const key of ['Enter', 'Space']) {
          for (const r of T[k].related) {
            await openFromGlossary(p, k);
            await fits(p, k);
            await related(p, r).focus();
            await p.keyboard.press(key);
            assert.match(await title(p), re(r), k + ' -> ' + key + ' on ' + r);
            await fits(p, k + ' -> ' + r);
            await p.locator('#sheet-back').focus();
            await p.keyboard.press('Enter');
            assert.match(await title(p), re(k), k + ' -> ' + r + ' -> Back');
          }
        }
      }
      assert.deepEqual(p.errors, []);
    } finally { await ctx.close(); }
  });

  test('T54e Tess ' + width + 'px: double-click on every Related word of the five opens only that word', { skip, timeout: 180000 }, async () => {
    const { ctx, p } = await open(width);
    try {
      for (const k of FIVE) {
        for (const r of T[k].related) {
          await openFromGlossary(p, k);
          await related(p, r).dblclick();
          assert.ok(await sheetOpen(p), k + ' -> dblclick ' + r + ': sheet still open');
          assert.match(await title(p), re(r), k + ' -> dblclick ' + r);
          await p.locator('#sheet-back').click();
          assert.match(await title(p), re(k), k + ' -> ' + r + ' -> one Back returns');
        }
      }
      assert.deepEqual(p.errors, []);
    } finally { await ctx.close(); }
  });
}

test('T54e Tess 320x568: the last Related word of each of the five can be scrolled to and opened', { skip, timeout: 120000 }, async () => {
  const { ctx, p } = await open(320, { height: 568 });
  try {
    for (const k of FIVE) {
      await openFromGlossary(p, k);
      await fits(p, k + ' at 320x568');
      const last = T[k].related[T[k].related.length - 1];
      const w = related(p, last);
      await w.scrollIntoViewIfNeeded();
      const b = await w.boundingBox();
      assert.ok(b && b.y >= 0 && b.y + b.height <= 568 + 1, k + ': last Related word inside the screen (bottom ' + (b && b.y + b.height) + ')');
      const hit = await p.evaluate(({ x, y, key }) => { const el = document.elementFromPoint(x, y); return !!el && !!el.closest('[data-open-term="' + key + '"]'); }, { x: b.x + b.width / 2, y: b.y + b.height / 2, key: last });
      assert.ok(hit, k + ': last Related word not covered');
      await w.click();
      assert.match(await title(p), re(last), k + ' -> ' + last);
    }
    assert.deepEqual(p.errors, []);
  } finally { await ctx.close(); }
});

// What the Demo data text claims: DEMO DATA in the status bar, a DEMO tag on each card, and the same look any day.
test('T54e Tess browser: every demo card has a DEMO tag and the built-in demo looks the same on two different dates', { skip, timeout: 120000 }, async () => {
  const shot = async (time) => {
    const { ctx, p } = await open(390, { time });
    try {
      await p.evaluate(() => { window.BL.ui.selectTab('learn'); window.BL.ui.selectTab('props'); });
      await p.locator('#btn-demo').click();
      const status = await p.locator('#status').innerText();
      const cards = await p.evaluate(() => [...document.querySelectorAll('#cards .card')].map((c) => ({ demo: !!c.querySelector('.tag-demo'), tag: (c.querySelector('.tag-demo') || {}).textContent })));
      const html = await p.locator('#cards').innerHTML();
      const look = await p.locator('#cards .term[data-term="worth-a-look"]').count();
      assert.deepEqual(p.errors, []);
      return { status, cards, html, look };
    } finally { await ctx.close(); }
  };
  const a = await shot(Date.parse('2027-01-01T12:00:00Z'));
  const b = await shot(Date.parse('2031-07-15T12:00:00Z'));
  assert.ok(a.status.includes('DEMO DATA'), 'status bar says DEMO DATA');
  assert.ok(a.cards.length > 0, 'demo has cards');
  a.cards.forEach((c, i) => { assert.ok(c.demo, 'card ' + i + ' has a DEMO tag'); assert.equal(c.tag, 'DEMO'); });
  assert.ok(a.look > 0, 'a demo card can say "Worth a look" (the mix-up the text warns about)');
  assert.equal(a.html, b.html, 'same demo cards any day');
});

test('T54e Tess browser: Glossary tab search lists the same results with and without the new text', { skip, timeout: 120000 }, async () => {
  const { ctx, p } = await open(390);
  try {
    await p.evaluate(() => window.BL.ui.selectTab('glossary'));
    const queries = ['division', 'standings', 'h2h', 'neutral', 'london', 'wind', 'forecast', 'demo', 'DEMO', '  weather  ', '',
      'tie-breakers', 'open-meteo', 'playoffs', 'gusts', 'made-up', 'official standings', 'tip', 'invented', 'international'];
    const list = async (q) => {
      await p.fill('#gloss-search', q);
      return p.evaluate(() => ({
        words: [...document.querySelectorAll('#gloss-list [data-open-term]')].map((e) => e.dataset.openTerm),
        lessons: [...document.querySelectorAll('#lib-lessons [data-lib-lesson]')].map((e) => e.dataset.libLesson),
        myths: [...document.querySelectorAll('#lib-myths [data-lib-myth]')].map((e) => e.dataset.libMyth),
      }));
    };
    const now = {};
    for (const q of queries) now[q] = await list(q);
    await p.evaluate((args) => { args.five.forEach((k) => args.fields.forEach((f) => { delete window.BL.glossary.TERMS[k][f]; })); }, { five: FIVE, fields: NEW_FIELDS });
    for (const q of queries) assert.deepEqual(await list(q), now[q], 'search ' + JSON.stringify(q));
    assert.ok(now.division.words.includes('division-place') && now.h2h.words.includes('head-to-head') && now.neutral.words.includes('neutral-site') && now.forecast.words.includes('weather') && now.demo.words.includes('demo-data'));
    ['gusts', 'official standings', 'invented', 'tie-breakers', 'open-meteo'].forEach((q) => assert.ok(!now[q].words.some((w) => FIVE.includes(w)), JSON.stringify(q) + ' (new text only) finds none of the five'));
    assert.deepEqual(p.errors, []);
  } finally { await ctx.close(); }
});

// E14a (Tess): try to break Betting 101 lessons 17 (prop-averages) and 18 (usage-role).
// Spec: docs/specs/e14-player-prop-university.md. Numbers recomputed a second, different way from the Builder's tests;
// math comments checked for real names too; browser at 320, 390 and 1280px (fit, underlined words, quiz optional,
// Done without quiz, double clicks, a brand-new visitor, 16 -> 17 -> 18, reload on 127.0.0.1, library search).
// All outside requests blocked. Run: node --test
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const { LESSONS } = require('../src/lessons.js');
const glossary = require('../src/glossary.js');
const teams = require('../src/teams.js');
const S = require('../src/library-search.js');
const { FILE_URL } = require('./fixture-app.js');
const { startServer } = require('./serve.js');

let playwright = null;
try { playwright = require('playwright'); } catch (e) { playwright = null; }
const skip = playwright ? false : 'playwright not available';

const L17 = LESSONS[16];
const L18 = LESSONS[17];
const strip = (s) => s.replace(/\[\[[^|\]]+\|([^\]]+)\]\]/g, '$1');
const all = (l) => [l.title, l.rule].concat(l.explain.map(strip), l.example.title, l.example.lines, l.quiz.flatMap((q) => [q.q, q.why].concat(q.choices))).join('\n');

// ---------- Unit ----------

test('Tess E14a: positions and ids (lessons 17 and 18 in order; E14b adds 19–20 after them)', () => {
  assert.equal(LESSONS.length, 20);
  assert.equal(L17.id, 'prop-averages'); assert.equal(L18.id, 'usage-role');
  assert.equal(new Set(LESSONS.map((l) => l.id)).size, 20, 'ids unique');
});

test('Tess E14a: lesson 17 numbers recomputed with integer math (no float rounding hiding a slip)', () => {
  const g = [142, 48, 51, 55, 64];
  // average: 360 / 5 exactly
  const total = g.reduce((a, b) => a + b, 0);
  assert.equal(total % 5, 0); assert.equal(total / 5, 72);
  // median of 5 = 3rd smallest; also: exactly 2 below and 2 above it
  const med = g.slice().sort((a, b) => a - b)[2];
  assert.equal(med, 55);
  assert.equal(g.filter((x) => x < med).length, 2); assert.equal(g.filter((x) => x > med).length, 2);
  // without the big game: 218 * 10 / 4 = 545 tenths
  assert.equal((total - Math.max(...g)) * 10 / 4, 545);
  // over 59.5 in whole yards = 60+
  assert.equal(g.filter((x) => x >= 60).length, 2);
  // −115 break-even in tenths of a percent, rounded half up: 115000 / 215 = 534.88 -> 535
  assert.equal(Math.round(115 * 1000 / 215), 535);
  // one game of five = 20 points
  assert.equal(100 / g.length, 20);
  // quiz 1: average 60, median 36; the other two choices are the average and the max
  const t = [30, 36, 33, 39, 162];
  assert.equal(t.reduce((a, b) => a + b, 0) / 5, 60);
  assert.equal(t.slice().sort((a, b) => a - b)[2], 36);
  assert.equal(Math.max(...t), 162);
  assert.deepEqual(L17.quiz[0].choices, ['The average, 60', 'The middle game, 36', 'The biggest game, 162']);
  assert.ok(t.filter((x) => x >= 30 && x < 40).length === 4, '"most of his games were in the 30s" is true (4 of 5)');
  // quiz 3: 4 of 5 = 80%
  assert.equal(4 * 100 / 5, 80);
  // Every spec number is in the lesson exactly as the spec writes it.
  const s = all(L17);
  ['72', '55', '54.5', '2 of 5 (40%)', '59.5', '53.5%', '20 points', '360 ÷ 5', '218 ÷ 4', '60', '36', '80%']
    .forEach((x) => assert.ok(s.includes(x), x));
  // No wrong neighbours slipped in (e.g. 53.4%, 54.6, 73).
  ['53.4%', '53.6%', '54.6', '71 yards', '73 yards'].forEach((x) => assert.ok(!s.includes(x), 'unexpected ' + x));
});

test('Tess E14a: lesson 18 numbers recomputed from targets × yards per target', () => {
  const old = { games: 6, targets: 4, ypt: 8 }, now = { games: 3, targets: 8, ypt: 8 };
  const perGame = (r) => r.targets * r.ypt;
  assert.equal(perGame(old), 32); assert.equal(perGame(now), 64);
  assert.equal(perGame(now) / perGame(old), 2, 'yards doubled');
  assert.equal(now.targets / old.targets, 2, 'chances doubled');
  const season = old.games * perGame(old) + now.games * perGame(now);
  assert.equal(season, 384);
  assert.equal(Math.round(season * 10 / 9), 427, '384 ÷ 9 = 42.67 -> 42.7');
  assert.ok(season / 9 < 49.5 && perGame(now) > 49.5);
  assert.equal(old.games + now.games, 9);
  // quiz 1: 54 right, the two mix-ups 15 and 1.5
  assert.deepEqual(L18.quiz[0].choices, [String(6 * 9), String(6 + 9), String(9 / 6)]);
  const s = all(L18);
  ['42.7', '384 ÷ 9', '32 ÷ 4 and 64 ÷ 8', 'stayed 8', '49.5', '55%', '85%', '54']
    .forEach((x) => assert.ok(s.includes(x), x));
  // the quiz's "55% for 6 games, then 85% for the last 3" agrees with the example
  assert.match(L18.example.lines[0], /^Games 1–6: .*55% of snaps/); assert.match(L18.example.lines[1], /^Games 7–9: .*85% of snaps/);
  assert.match(L18.quiz[1].q, /55% of snaps for 6 games, then 85% for the last 3/);
});

test('Tess E14a: math comments and lesson text name no real player or team (comments included)', () => {
  const csv = zlib.gunzipSync(fs.readFileSync(path.join(__dirname, '../../data/nflverse/stats_player_week_2026.csv.gz'))).toString('utf8');
  const rows = csv.split('\n');
  const head = rows[0].split(',');
  const cols = ['player_display_name', 'player_name'].map((c) => head.indexOf(c)).filter((i) => i >= 0);
  assert.ok(cols.length >= 1);
  const names = new Set();
  rows.slice(1).forEach((r) => { const f = r.split(','); cols.forEach((i) => { const n = (f[i] || '').trim(); if (n.length > 3 && /[ .]/.test(n)) names.add(n); }); });
  assert.ok(names.size > 500, String(names.size));
  const src = fs.readFileSync(path.join(__dirname, '../src/lessons.js'), 'utf8');
  const block = src.slice(src.indexOf('// Lesson 17 (E14a)'), src.indexOf('// Lesson 19 (E14b)')); // E14a lessons only (E14b checked in prop-lessons-e14b.test.js)
  assert.ok(block.length > 2000);
  const hay = block + '\n' + JSON.stringify([L17, L18]);
  names.forEach((n) => assert.ok(!new RegExp('(^|[^A-Za-z])' + n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '($|[^A-Za-z])').test(hay), 'real player ' + n));
  Object.values(teams.TEAMS).forEach((t) => {
    const full = t[0], nick = full.split(' ').pop();
    [full, nick].forEach((n) => assert.ok(!new RegExp('\\b' + n + '\\b').test(hay), 'real team ' + n));
  });
  // Who is mentioned: only Receiver A / Receiver C, a made-up tight end, or "a receiver".
  const who = hay.match(/\b(Receiver|Running back|Quarterback|Tight end|Team) [A-Z]\b/g) || [];
  assert.deepEqual([...new Set(who)].sort(), ['Receiver A', 'Receiver C']);
  // No sportsbook, no promise words, no "real" stat claims
  assert.doesNotMatch(hay, /betmgm|draftkings|fanduel|caesars|bet365|pointsbet|espn ?bet|fanatics|hard rock|betrivers|bovada|prizepicks|underdog/i);
  assert.doesNotMatch(hay, /lock|guarantee|free money|sure thing|can'?t lose|easy money|can't miss/i);
  assert.doesNotMatch(hay, /\b(NFL|real|actual) (stat|data|player)/i);
});

test('Tess E14a: "chance"/"probability" only appear negated or as the wrong quiz choice', () => {
  const wrong = new Set();
  [L17, L18].forEach((l) => l.quiz.forEach((q) => q.choices.forEach((c, i) => { if (i !== q.answer) wrong.add(c); })));
  [L17, L18].forEach((l) => all(l).split('\n').forEach((piece) => {
    if (wrong.has(piece)) return;
    piece.split(/(?<=[.;?])\s+/).forEach((s) => {
      if (/\bchance\b(?!s)|probabilit|likely|odds of/i.test(s)) assert.match(s, /\bnot\b|isn't|Neither|nor/i, l.id + ': ' + s);
    });
  }));
});

test('Tess E14a: lesson 18 bullet 1 ("he gets") — under 140 characters shown, and "he"/"him" consistent', () => {
  const b = strip(L18.explain[0]);
  assert.ok(b.length <= 140, String(b.length));
  assert.match(b, /how many chances he gets: targets \(passes thrown to him\)/);
  // Lesson 17 already talks about "he"/"his" with no named player, so the generic "he" is the course's voice.
  assert.match(L17.explain[1], /\bhe had\b/); assert.match(L17.explain[3], /\bhis role\b/);
});

test('Tess E14a: library search finds the new lessons by title and body words; odd queries do not throw', () => {
  const src = { terms: glossary.TERMS, findTerm: glossary.findTerm, lessons: LESSONS };
  const ids = (q) => S.search(q, src).lessons.map((x) => x.id);
  const n = (q, id) => S.search(q, src).lessons.find((x) => x.id === id);
  assert.ok(ids('averages').includes('prop-averages'));
  assert.equal(n('averages', 'prop-averages').where, 'title');
  assert.equal(n('averages', 'prop-averages').n, 17);
  assert.ok(ids('sample size').includes('prop-averages'));
  assert.ok(ids('median').includes('prop-averages'));
  assert.ok(ids('usage').includes('usage-role'));
  assert.equal(n('usage', 'usage-role').n, 18);
  assert.ok(ids('targets').includes('usage-role'));
  assert.ok(ids('snaps').includes('usage-role'));
  assert.ok(ids('role').includes('usage-role'));
  assert.ok(ids('hit rate').includes('prop-averages'));
  assert.ok(ids('384').includes('usage-role') || ids('42.7').includes('usage-role'));
  for (const q of ['−115', '-115', '÷', '≈', '(40%)', '1–6', 'Receiver C', '[[hit-rate', '']) assert.doesNotThrow(() => S.search(q, src), q);
});

// ---------- Browser ----------

let server;
test.before(async () => { server = await startServer(); });
test.after(async () => { if (server) await server.close(); });

async function open(browser, url, width, init) {
  const context = await browser.newContext({ viewport: { width, height: 800 } });
  const outside = [];
  await context.route('**/*', (r) => {
    const u = r.request().url();
    if (u.startsWith('file:') || server.isOwn(u)) return r.continue();
    outside.push(new URL(u).hostname); return r.abort();
  });
  if (init) await context.addInitScript(init);
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(url);
  return { context, page, errors, outside };
}
async function passGate(page) { if (await page.locator('#age-yes').isVisible().catch(() => false)) await page.click('#age-yes'); }
const fits = (page, w) => page.evaluate((w) => document.documentElement.scrollWidth <= w && document.body.scrollWidth <= w, w);
async function closeSheet(page) {
  await page.keyboard.press('Escape');
  await page.mouse.move(0, 0);
  if (await page.locator('#tooltip').isVisible().catch(() => false)) await page.keyboard.press('Escape');
}
const ALLOWED = ['api.open-meteo.com', 'site.api.espn.com'];

for (const width of [320, 390, 1280]) {
  test('Tess E14a browser at ' + width + 'px: brand-new visitor, 16 -> 17 -> 18, fit, underlined words, quiz optional, Done without quiz, double clicks', { skip }, async () => {
    const browser = await playwright.chromium.launch();
    try {
      const { page, errors, outside } = await open(browser, FILE_URL, width);
      await passGate(page); // brand-new visitor: age gate first, nothing saved
      assert.equal(await page.evaluate(() => localStorage.getItem('bl.learn.v1')), null);
      await page.click('.seg[data-tab="start"]');
      assert.ok(await fits(page, width), 'list fits');
      const row17 = page.locator('[data-lesson-open="prop-averages"]');
      assert.match(await row17.innerText(), /Averages and sample size[\s\S]*3\s*min/);
      assert.match(await page.locator('[data-lesson-open="usage-role"]').innerText(), /Usage and role[\s\S]*3\s*min/);
      assert.match(await page.textContent('.course-head'), /Done so far: 0 of 20/);

      await page.click('[data-lesson-open="correlated-legs"]');
      assert.match(await page.textContent('.lesson-progress'), /Lesson 16 of 20/);
      await page.click('[data-lesson-next="prop-averages"]');
      assert.match(await page.textContent('.lesson-progress'), /Lesson 17 of 20/);
      assert.ok(await fits(page, width), 'lesson 17 fits ' + width);
      // Every underlined word opens its sheet.
      for (const k of ['line', 'hit-rate']) {
        const term = page.locator('.lesson-explain .term[data-term="' + k + '"]');
        assert.equal(await term.count(), 1, k);
        await term.scrollIntoViewIfNeeded();
        await term.click();
        assert.match(await page.locator('#sheet').innerText(), new RegExp(glossary.TERMS[k].term, 'i'), k);
        assert.ok(await fits(page, width), 'sheet fits ' + k);
        await closeSheet(page);
      }
      // Quiz is optional: nothing answered, Done works. Double-click Done: still done once, no error.
      const done = page.locator('[data-lesson-done]');
      await done.scrollIntoViewIfNeeded();
      await done.dblclick();
      assert.match(await page.textContent('#lesson-end'), /^Done\./);
      const saved = JSON.parse(await page.evaluate(() => localStorage.getItem('bl.learn.v1')));
      assert.equal(saved.lessons['prop-averages'].done, true);
      assert.equal(saved.lessons['prop-averages'].quiz, undefined, 'no quiz score recorded');
      // Double-click Next lesson: lands on 18, not skipped past or broken.
      const next = page.locator('[data-lesson-next="usage-role"]');
      await next.scrollIntoViewIfNeeded();
      await next.dblclick();
      assert.match(await page.textContent('.lesson-progress'), /Lesson 18 of 20/);
      assert.ok(await fits(page, width), 'lesson 18 fits ' + width);
      assert.equal(await page.locator('.lesson-explain .term').count(), 0, 'lesson 18 has no underlined words');
      assert.equal(await page.locator('[data-lesson-next="injuries-workload"]').count(), 1, 'E14b: lesson 18 leads on to lesson 19');
      // Quiz on 18 at this width: all right, then Done.
      for (const q of L18.quiz) {
        await page.click('[data-quiz-pick="' + q.answer + '"]');
        assert.ok(await fits(page, width), 'quiz feedback fits');
        await page.click('[data-quiz-next]');
      }
      assert.match(await page.textContent('#quiz-score'), /You got 3 of 3\./);
      await page.locator('[data-lesson-done]').click();
      assert.doesNotMatch(await page.textContent('#lesson-end'), /every lesson/, 'E14b: end-of-course note moved to lesson 20');
      assert.ok(await fits(page, width), 'end fits');
      assert.match(await page.locator('.rg-footer').innerText(), /1-800-GAMBLER/);
      assert.deepEqual(outside.filter((h) => !ALLOWED.includes(h)), []);
      assert.deepEqual(errors, []);
    } finally { await browser.close(); }
  });

  test('Tess E14a browser at ' + width + 'px: library search finds lessons 17 and 18 and opens them', { skip }, async () => {
    const browser = await playwright.chromium.launch();
    try {
      const { page, errors } = await open(browser, FILE_URL, width, () => { try { localStorage.setItem('bl-age-ok', 'yes'); } catch (e) { /* none */ } });
      await passGate(page);
      for (const [q, id, n] of [['median', 'prop-averages', 17], ['usage', 'usage-role', 18], ['sample size', 'prop-averages', 17]]) {
        await page.click('.tab[data-tab="glossary"]');
        await page.fill('#gloss-search', q);
        const item = page.locator('[data-lib-lesson="' + id + '"]');
        assert.equal(await item.count(), 1, q);
        assert.ok(await fits(page, width), 'results fit: ' + q);
        await item.scrollIntoViewIfNeeded();
        await item.click();
        assert.match(await page.textContent('.lesson-progress'), new RegExp('Lesson ' + n + ' of 20'), q);
      }
      assert.deepEqual(errors, []);
    } finally { await browser.close(); }
  });
}

test('Tess E14a browser (127.0.0.1): progress on 17 and 18 survives two reloads; untouched lessons stay untouched', { skip }, async () => {
  const browser = await playwright.chromium.launch();
  try {
    const { page, errors } = await open(browser, server.urlFor(FILE_URL), 390, () => { try { localStorage.setItem('bl-age-ok', 'yes'); } catch (e) { /* none */ } });
    await passGate(page);
    await page.click('.seg[data-tab="start"]');
    await page.click('[data-lesson-open="usage-role"]');
    // 1 of 3 first, then retry for 2 of 3: best must be 2.
    const wrongAll = L18.quiz.map((q, i) => (i === 0 ? q.answer : (q.answer + 1) % 3));
    for (const p of wrongAll) { await page.click('[data-quiz-pick="' + p + '"]'); await page.click('[data-quiz-next]'); }
    assert.match(await page.textContent('#quiz-score'), /You got 1 of 3\./);
    await page.click('[data-quiz-again]');
    const two = L18.quiz.map((q, i) => (i === 2 ? (q.answer + 1) % 3 : q.answer));
    for (const p of two) { await page.click('[data-quiz-pick="' + p + '"]'); await page.click('[data-quiz-next]'); }
    assert.match(await page.textContent('#quiz-score'), /You got 2 of 3\./);
    await page.click('[data-lesson-done]');
    await page.click('#lesson-end [data-lesson-back]');
    await page.click('[data-lesson-open="prop-averages"]');
    await page.click('[data-lesson-done]');
    for (let i = 0; i < 2; i++) {
      await page.reload();
      await page.click('.seg[data-tab="start"]');
      const saved = JSON.parse(await page.evaluate(() => localStorage.getItem('bl.learn.v1')));
      assert.deepEqual(saved.lessons['usage-role'], { done: true, quiz: { best: 2, total: 3 } });
      assert.deepEqual(saved.lessons['prop-averages'], { done: true });
      assert.deepEqual(Object.keys(saved.lessons).sort(), ['prop-averages', 'usage-role']);
      assert.match(await page.textContent('.course-head'), /Done so far: 2 of 20/);
    }
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});

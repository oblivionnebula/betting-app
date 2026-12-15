// E14b (Tess): try to break Betting 101 lessons 19 (injuries-workload) and 20 (matchup-home-away).
// Spec: docs/specs/e14-player-prop-university.md. Numbers recomputed a second, different way (integer tenths, weighted
// sums built from per-game lists) from the Builder's tests; real-name check on lessons 19–20 AND their math comments
// (the equivalent of the E14a check Bianca narrowed to 17–18), with the allowed role + letter names pinned;
// honesty wording; browser at 320, 390 and 1280px (fit, underlined words, quiz optional, Done without quiz,
// double clicks, a brand-new visitor, 18 -> 19 -> 20, 20 leads on to 21 (E17a), reload on 127.0.0.1, library search).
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

const L19 = LESSONS[18];
const L20 = LESSONS[19];
const strip = (s) => s.replace(/\[\[[^|\]]+\|([^\]]+)\]\]/g, '$1');
const all = (l) => [l.title, l.rule].concat(l.explain.map(strip), l.example.title, l.example.lines, l.quiz.flatMap((q) => [q.q, q.why].concat(q.choices))).join('\n');
const shown = (l) => [l.title, l.rule].concat(l.explain.map(strip), l.example.title, l.example.lines).join('\n'); // without the quiz
const SRC = fs.readFileSync(path.join(__dirname, '../src/lessons.js'), 'utf8');
const BLOCK = SRC.slice(SRC.indexOf('// Lesson 19 (E14b)'), SRC.indexOf('// Lesson 21 (E17a)')); // E14b lessons only (E17a checked in research-lessons.test.js)
const right = (l, n) => l.quiz[n].choices[l.quiz[n].answer];

// ---------- Unit ----------

test('Tess E14b: positions and ids (19 and 20 in order, 17–18 still before them; E17a adds 21–22 after them)', () => {
  assert.equal(LESSONS.length, 22);
  assert.deepEqual(LESSONS.slice(16, 20).map((l) => l.id), ['prop-averages', 'usage-role', 'injuries-workload', 'matchup-home-away']);
  assert.equal(new Set(LESSONS.map((l) => l.id)).size, 22);
  assert.ok(BLOCK.length > 2000 && BLOCK.indexOf('// Lesson 20 (E14b)') > 0);
});

test('Tess E14b: lesson 19 numbers recomputed in tenths of a yard (integer math)', () => {
  const ypcT = 42; // 4.2 yards a carry, in tenths
  assert.equal(6 * ypcT, 252); assert.equal(Math.round(252 / 10), 25, '25.2 -> about 25');
  assert.equal(15 * ypcT, 630); assert.equal(630 % 10, 0, '63 exactly'); assert.equal(630 / 10, 63);
  // the lines fit the story: old 24.5 sits just under the normal-week 25; new 54.5 sits under the without-D 63
  assert.ok(245 < 252 && 545 < 630 && 545 > 252);
  // −110 break-even in tenths of a percent, rounded: 110000 / 210 = 523.8 -> 524
  assert.equal(Math.round(110 * 1000 / 210), 524);
  // quiz 1: 14 × 4 = 56; mix-ups are 14 + 4 = 18 and 40 (10 × 4, a wrong carry count)
  assert.deepEqual(L19.quiz[0].choices, [String(14 * 4), String(14 + 4), '40']);
  assert.equal(right(L19, 0), '56');
  // the without-D games: E 15 + third back 5 = 20 carries split (not all to one player)
  assert.ok(15 < 15 + 5);
  const s = all(L19);
  ['16 carries', '6 × 4.2 = 25', '15 × 4.2 = 63', '24.5', '54.5', '52.4%', '−110', '56', '2 games is a tiny sample']
    .forEach((x) => assert.ok(s.includes(x), x));
  ['52.3%', '52.5%', '25.2 yards', '62 yards', '64 yards', '-110'].forEach((x) => assert.ok(!s.includes(x), 'unexpected ' + x));
  assert.deepEqual(L19.quiz.map((q) => q.answer), [0, 1, 2]);
});

test('Tess E14b: lesson 20 numbers recomputed from per-game lists (weighted, not averaged pairs)', () => {
  const games = [300, 300, 300, 300, 225, 225, 225, 225, 225, 225];
  const sum = games.reduce((a, b) => a + b, 0);
  assert.equal(games.length, 10); assert.equal(sum, 2550); assert.equal(sum / 10, 255);
  assert.equal(games.filter((g) => g === 225).length, 6, 'other 6 at 225 = the made-up average defense');
  assert.equal((300 + 225) * 10 / 2, 2625, 'mix-up 262.5');
  const home = [262, 262, 262, 262], away = [238, 238, 238, 238];
  const avg = (a) => a.reduce((x, y) => x + y, 0) / a.length;
  assert.equal(avg(home.concat(away)), 250); assert.equal(avg(home) - avg(away), 24);
  assert.ok(avg(home.concat(away)) > 239.5 && avg(away) < 239.5, '250 over the line; away 238 just under it');
  assert.equal(70 - 58, 12, 'quiz 2 gap');
  assert.deepEqual(L20.quiz[0].choices, ['262.5', String(sum / 10), '300']);
  assert.deepEqual(L20.quiz.map((q) => q.answer), [1, 2, 0]);
  const s = all(L20);
  ['255', '225', '300 a game', '262 at home', '238 away', '24-yard gap', '239.5', '52.4%', '2,550 ÷ 10 = 255', '262.5', '12-yard gap', '4 games each', '3 games each']
    .forEach((x) => assert.ok(s.includes(x), x));
  // 250 is only in the math comment (the spec's lesson text never states it), as Bianca reported.
  assert.ok(!s.includes('250'), 'lesson 20 text does not show 250');
  assert.match(BLOCK, /\(262 \+ 238\) ÷ 2 = 250; gap 262 − 238 = 24/);
  assert.match(BLOCK, /4 games vs strong passing offenses at 300 \(= 1,200\) \+ 6 others at 225 \(= 1,350\)/);
});

test('Tess E14b: lesson text matches the spec word for word (bullets, example, rule, quiz)', () => {
  const spec = fs.readFileSync(path.join(__dirname, '../../docs/specs/e14-player-prop-university.md'), 'utf8');
  const sec = spec.slice(spec.indexOf('## E14b'), spec.indexOf('## Files to touch'));
  [L19, L20].forEach((l) => {
    l.explain.concat(l.example.title, l.example.lines, l.rule, l.quiz.flatMap((q) => [q.q, q.why].concat(q.choices)))
      .forEach((t) => assert.ok(sec.includes('`' + t + '`'), l.id + ' not in spec: ' + t));
  });
});

test('Tess E14b: lessons 19–20 and their math comments name no real player or team; only the made-up roles', () => {
  const csv = zlib.gunzipSync(fs.readFileSync(path.join(__dirname, '../../data/nflverse/stats_player_week_2026.csv.gz'))).toString('utf8');
  const rows = csv.split('\n');
  const head = rows[0].split(',');
  const cols = ['player_display_name', 'player_name'].map((c) => head.indexOf(c)).filter((i) => i >= 0);
  assert.ok(cols.length >= 1);
  const names = new Set();
  rows.slice(1).forEach((r) => { const f = r.split(','); cols.forEach((i) => { const n = (f[i] || '').trim(); if (n.length > 3 && /[ .]/.test(n)) names.add(n); }); });
  assert.ok(names.size > 500, String(names.size));
  const hay = BLOCK + '\n' + JSON.stringify([L19, L20]);
  names.forEach((n) => assert.ok(!new RegExp('(^|[^A-Za-z])' + n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '($|[^A-Za-z])').test(hay), 'real player ' + n));
  // Surnames alone too (e.g. "Henry" in a comment): last word of every real full name, 5+ letters, capitalised.
  const surnames = new Set([...names].map((n) => n.split(' ').pop()).filter((x) => /^[A-Z][a-z]{4,}$/.test(x)));
  const words = new Set(hay.match(/\b[A-Z][a-z]{4,}\b/g) || []);
  const COMMON = new Set(['Every', 'Normal', 'Backup', 'Quarterback', 'Lesson', 'Matchup', 'Check', 'Could', 'Injury', 'Games', 'Treat',
    'Usually', 'Almost', 'Anyone', 'Weight', 'Small', 'Looks', 'Running', 'Played', 'Rushing', 'Passing', 'Starter', 'Teams', 'Their',
    'Which', 'There', 'Their', 'Under', 'Over', 'Yards', 'Before', 'After', 'Average', 'Whether', 'Ruled', 'Price', 'Point', 'Again', 'Story', 'Notes']);
  const hits = [...words].filter((w) => surnames.has(w) && !COMMON.has(w));
  assert.deepEqual(hits, [], 'capitalised words that are also real surnames: ' + hits.join(', '));
  Object.values(teams.TEAMS).forEach((t) => {
    const full = t[0], nick = full.split(' ').pop(), city = full.split(' ').slice(0, -1).join(' ');
    [full, nick, city].filter(Boolean).forEach((n) => assert.ok(!new RegExp('\\b' + n + '\\b').test(hay), 'real team ' + n));
  });
  // Who is mentioned: exactly the spec's made-up cast.
  const who = hay.match(/\b(Receiver|Running back|running back|Quarterback|Tight end|Backup|Team) [A-Z]\b/g) || [];
  assert.deepEqual([...new Set(who)].sort(), ['Backup E', 'Quarterback F', 'Team A', 'Team B', 'running back D']);
  // Bare letters used as names line up with the cast (D, E, F only).
  assert.deepEqual([...new Set((all(L19) + all(L20)).match(/\b[D-F](?= (gets|gains|got|averages|missed|'s))/g) || [])].sort(), ['D', 'E', 'F']);
  assert.doesNotMatch(hay, /betmgm|draftkings|fanduel|caesars|bet365|pointsbet|espn ?bet|fanatics|hard rock|betrivers|bovada|prizepicks|underdog|betonline|mybookie/i);
  assert.doesNotMatch(hay, /lock|guarantee|free money|sure thing|can'?t lose|easy money|can'?t miss|risk[- ]free/i);
  assert.doesNotMatch(hay, /\b(NFL|real|actual) (stat|data|player|team)/i);
  [L19, L20].forEach((l) => { assert.match(l.example.title, /\(every number invented\)$/); l.quiz.forEach((q) => assert.match(q.q, /^Made-up:/)); });
});

test('Tess E14b: honest framing — tiny samples, could be luck, line already knows; no win chance from a record', () => {
  const s19 = all(L19), s20 = all(L20);
  assert.match(s19, /small sample/); assert.match(s19, /tiny sample/); assert.match(s19, /as a guess/);
  assert.match(s19, /Could go wrong/); assert.match(s19, /has often moved already/);
  assert.match(s20, /could easily be luck/); assert.match(s20, /tiny sample/); assert.match(s20, /usually includes them already/);
  assert.match(s20, /nudge an estimate; they don't decide it/); assert.match(L20.explain[2], /luck \(\[\[variance\|variance\]\]\)/);
  // "chance"/"probability"/"likely": only negated, as the wrong quiz choice, or about the line including news (not a win chance).
  const wrong = new Set();
  [L19, L20].forEach((l) => l.quiz.forEach((q) => q.choices.forEach((c, i) => { if (i !== q.answer) wrong.add(c); })));
  [L19, L20].forEach((l) => all(l).split('\n').forEach((piece) => {
    if (wrong.has(piece)) return;
    piece.split(/(?<=[.;?])\s+/).forEach((x) => {
      if (/probabilit|odds of|chance (it|to|of) (hit|win)|will hit|will win|\d+% (chance|to hit|to win)/i.test(x)) assert.fail(l.id + ': ' + x);
      if (/\blikely\b/i.test(x)) assert.match(x, /line likely includes it/, l.id + ': ' + x);
    });
  }));
  // The break-even % is framed as what the price needs, never as a chance it hits.
  [L19, L20].forEach((l) => assert.ok(l.example.lines.some((x) => /needs 52\.4% to break even/.test(x)), l.id));
  // Nothing tells the reader to bet.
  assert.doesNotMatch(s19 + s20, /\b(bet it|take the over|hammer|smash|good bet|must bet)\b/i);
});

test('Tess E14b: lesson 20 is followable without "250" stated (beginner reading check, documented)', () => {
  // The example never compares F to 239.5 directly; it shows home 262 / away 238 and the 24-yard gap, and the point
  // is "the gap could easily be luck". A beginner does not need 250 to follow that. But acceptance check 3 says
  // "I see ... 250 ... in 20" — the spec contradicts itself; this test pins what is actually shown.
  const ex = L20.example.lines.join(' ');
  assert.match(ex, /262 at home and 238 away/); assert.match(ex, /24-yard gap/); assert.doesNotMatch(ex, /\b250\b/);
  assert.match(L20.example.title, /playing away/, 'the reader knows the game is away');
});

test('Tess E14b: library search finds the new lessons; odd queries do not throw', () => {
  const src = { terms: glossary.TERMS, findTerm: glossary.findTerm, lessons: LESSONS };
  const ids = (q) => S.search(q, src).lessons.map((x) => x.id);
  const n = (q, id) => S.search(q, src).lessons.find((x) => x.id === id);
  assert.ok(ids('injuries').includes('injuries-workload')); assert.equal(n('injuries', 'injuries-workload').where, 'title');
  assert.equal(n('injuries', 'injuries-workload').n, 19);
  assert.ok(ids('workload').includes('injuries-workload'));
  assert.ok(ids('questionable').includes('injuries-workload'));
  assert.ok(ids('carries').includes('injuries-workload'));
  assert.ok(ids('matchup').includes('matchup-home-away')); assert.equal(n('matchup', 'matchup-home-away').n, 20);
  assert.ok(ids('home/away').includes('matchup-home-away'));
  assert.ok(ids('home').includes('matchup-home-away'));
  assert.ok(ids('defense').includes('matchup-home-away'));
  for (const q of ['−110', '-110', '4.2', '2,550', '262.5', 'Quarterback F', 'Team B', '[[variance', '"questionable"', '/', ' ', '']) assert.doesNotThrow(() => S.search(q, src), q);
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

async function clickTerms(page, width, keys, label) {
  for (const k of keys) {
    const term = page.locator('.lesson-explain .term[data-term="' + k + '"]');
    assert.equal(await term.count(), 1, label + ' ' + k);
    await term.scrollIntoViewIfNeeded();
    await term.click();
    assert.match(await page.locator('#sheet').innerText(), new RegExp(glossary.TERMS[k].term, 'i'), label + ' ' + k);
    assert.ok(await fits(page, width), label + ' sheet fits ' + k);
    await closeSheet(page);
  }
}

for (const width of [320, 390, 1280]) {
  test('Tess E14b browser at ' + width + 'px: brand-new visitor, 18 -> 19 -> 20, fit, underlined words, quiz optional, Done without quiz, 20 leads on to 21, double clicks', { skip }, async () => {
    const browser = await playwright.chromium.launch();
    try {
      const { page, errors, outside } = await open(browser, FILE_URL, width);
      await passGate(page);
      assert.equal(await page.evaluate(() => localStorage.getItem('bl.learn.v1')), null);
      await page.click('.seg[data-tab="start"]');
      assert.ok(await fits(page, width), 'list fits');
      assert.equal(await page.locator('[data-lesson-open]').count(), 22);
      assert.match(await page.locator('[data-lesson-open="injuries-workload"]').innerText(), /Injuries and workload[\s\S]*3\s*min/);
      assert.match(await page.locator('[data-lesson-open="matchup-home-away"]').innerText(), /Matchup and home\/away[\s\S]*3\s*min/);
      for (const id of ['injuries-workload', 'matchup-home-away']) assert.doesNotMatch(await page.locator('[data-lesson-open="' + id + '"]').innerText(), /video|advanced/i);

      await page.click('[data-lesson-open="usage-role"]');
      assert.match(await page.textContent('.lesson-progress'), /Lesson 18 of 22/);
      const to19 = page.locator('[data-lesson-next="injuries-workload"]');
      await to19.scrollIntoViewIfNeeded();
      await to19.dblclick(); // double click must land on 19, not skip to 20
      assert.match(await page.textContent('.lesson-progress'), /Lesson 19 of 22/);
      assert.ok(await fits(page, width), 'lesson 19 fits ' + width);
      assert.match(await page.locator('main').innerText(), /6 × 4\.2 = 25 yards/);
      await clickTerms(page, width, ['line'], 'L19');
      // Done without quiz (double click): saved once, no quiz score.
      const done = page.locator('[data-lesson-done]');
      await done.scrollIntoViewIfNeeded();
      await done.dblclick();
      assert.match(await page.textContent('#lesson-end'), /^Done\./);
      assert.doesNotMatch(await page.textContent('#lesson-end'), /every lesson/, 'no end note on 19');
      let saved = JSON.parse(await page.evaluate(() => localStorage.getItem('bl.learn.v1')));
      assert.deepEqual(saved.lessons['injuries-workload'], { done: true });

      const to20 = page.locator('[data-lesson-next="matchup-home-away"]');
      await to20.scrollIntoViewIfNeeded();
      await to20.dblclick();
      assert.match(await page.textContent('.lesson-progress'), /Lesson 20 of 22/);
      assert.ok(await fits(page, width), 'lesson 20 fits ' + width);
      await clickTerms(page, width, ['variance', 'line'], 'L20');
      assert.equal(await page.locator('[data-lesson-next="testing-rules"]').count(), 1, 'E17a: lesson 20 leads on to lesson 21');
      // Quiz on 20: the tempting wrong answer 262.5 first, then retry all right.
      await page.click('[data-quiz-pick="0"]');
      assert.match(await page.locator('main').innerText(), /Weight by games/);
      assert.ok(await fits(page, width), 'feedback fits');
      await page.click('[data-quiz-next]');
      for (const q of L20.quiz.slice(1)) { await page.click('[data-quiz-pick="' + q.answer + '"]'); await page.click('[data-quiz-next]'); }
      assert.match(await page.textContent('#quiz-score'), /You got 2 of 3\./);
      await page.click('[data-quiz-again]');
      for (const q of L20.quiz) { await page.click('[data-quiz-pick="' + q.answer + '"]'); await page.click('[data-quiz-next]'); }
      assert.match(await page.textContent('#quiz-score'), /You got 3 of 3\./);
      const done20 = page.locator('[data-lesson-done]');
      await done20.scrollIntoViewIfNeeded();
      await done20.dblclick();
      assert.doesNotMatch(await page.textContent('#lesson-end'), /every lesson/, 'E17a: end-of-course note moved to lesson 22');
      assert.ok(await fits(page, width), 'end note fits');
      saved = JSON.parse(await page.evaluate(() => localStorage.getItem('bl.learn.v1')));
      assert.deepEqual(saved.lessons['matchup-home-away'], { done: true, quiz: { best: 3, total: 3 } });
      // "Next lesson" counts as finishing the lesson you leave (lesson-view.js, existing behaviour), so 18 is done too.
      assert.deepEqual(Object.keys(saved.lessons).sort(), ['injuries-workload', 'matchup-home-away', 'usage-role']);
      assert.deepEqual(saved.lessons['usage-role'], { done: true });
      assert.match(await page.locator('.rg-footer').innerText(), /1-800-GAMBLER/);
      assert.deepEqual(outside.filter((h) => !ALLOWED.includes(h)), []);
      assert.deepEqual(errors, []);
    } finally { await browser.close(); }
  });

  test('Tess E14b browser at ' + width + 'px: library search finds lessons 19 and 20 and opens them', { skip }, async () => {
    const browser = await playwright.chromium.launch();
    try {
      const { page, errors } = await open(browser, FILE_URL, width, () => { try { localStorage.setItem('bl-age-ok', 'yes'); } catch (e) { /* none */ } });
      await passGate(page);
      for (const [q, id, n] of [['workload', 'injuries-workload', 19], ['questionable', 'injuries-workload', 19], ['matchup', 'matchup-home-away', 20], ['home/away', 'matchup-home-away', 20]]) {
        await page.click('.tab[data-tab="glossary"]');
        await page.fill('#gloss-search', q);
        const item = page.locator('[data-lib-lesson="' + id + '"]');
        assert.equal(await item.count(), 1, q);
        assert.ok(await fits(page, width), 'results fit: ' + q);
        await item.scrollIntoViewIfNeeded();
        await item.click();
        assert.match(await page.textContent('.lesson-progress'), new RegExp('Lesson ' + n + ' of 22'), q);
      }
      assert.deepEqual(errors, []);
    } finally { await browser.close(); }
  });
}

test('Tess E14b browser (127.0.0.1): progress on 19 and 20 survives two reloads next to older saved lessons', { skip }, async () => {
  const browser = await playwright.chromium.launch();
  try {
    const { page, errors } = await open(browser, server.urlFor(FILE_URL), 390, () => {
      try {
        localStorage.setItem('bl-age-ok', 'yes');
        if (!sessionStorage.getItem('seeded')) {
          sessionStorage.setItem('seeded', '1');
          localStorage.setItem('bl.learn.v1', JSON.stringify({ lessons: { 'prop-averages': { done: true } }, myths: { m1: 'x' } }));
        }
      } catch (e) { /* none */ }
    });
    await passGate(page);
    await page.click('.seg[data-tab="start"]');
    await page.click('[data-lesson-open="matchup-home-away"]');
    const two = L20.quiz.map((q, i) => (i === 1 ? (q.answer + 1) % 3 : q.answer));
    for (const p of two) { await page.click('[data-quiz-pick="' + p + '"]'); await page.click('[data-quiz-next]'); }
    assert.match(await page.textContent('#quiz-score'), /You got 2 of 3\./);
    await page.click('[data-lesson-done]');
    await page.click('#lesson-end [data-lesson-back]');
    await page.click('[data-lesson-open="injuries-workload"]');
    await page.click('[data-lesson-done]');
    for (let i = 0; i < 2; i++) {
      await page.reload();
      await page.click('.seg[data-tab="start"]');
      const saved = JSON.parse(await page.evaluate(() => localStorage.getItem('bl.learn.v1')));
      assert.deepEqual(saved.lessons['matchup-home-away'], { done: true, quiz: { best: 2, total: 3 } });
      assert.deepEqual(saved.lessons['injuries-workload'], { done: true });
      assert.deepEqual(saved.lessons['prop-averages'], { done: true }, 'older lesson kept');
      assert.deepEqual(saved.myths, { m1: 'x' }, 'myths kept');
      assert.deepEqual(Object.keys(saved.lessons).sort(), ['injuries-workload', 'matchup-home-away', 'prop-averages']);
      assert.match(await page.textContent('.course-head'), /Done so far: 3 of 22/);
    }
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});

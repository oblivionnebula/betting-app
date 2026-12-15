// E14a acceptance checks: Betting 101 lessons 17 (Averages and sample size) and 18 (Usage and role).
// Spec: docs/specs/e14-player-prop-university.md. Every number in the two lessons is recomputed here from scratch,
// every quiz answer points at the starred choice, lessons 1–16 are pinned to the copy taken before E14, and the
// text is clean (no promise words even as substrings, no real teams or players, no sportsbook names, no hit rate
// called a win chance). Browser: rows, Next chain 16 → 17 → 18, end note on 18, Done without quiz on 17 and
// quiz 2 of 3 + Done on 18 saved in bl.learn.v1 (other keys kept), storage blocked, 390 px fit, footer, no outside requests.
// Run: node --test
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const { LESSONS, COMING_SOON } = require('../src/lessons.js');
const glossary = require('../src/glossary.js');
const plain = require('../src/plain.js');
const teams = require('../src/teams.js');
const V = require('../src/lesson-view.js');
const BEFORE = require('./fixtures/lessons-before-e14.json'); // lessons 1–16 exactly as they were before E14
const { FILE_URL } = require('./fixture-app.js');
const { startServer } = require('./serve.js');

let playwright = null;
try { playwright = require('playwright'); } catch (e) { playwright = null; }
const skip = playwright ? false : 'playwright not available';
const KEY = 'bl.learn.v1';
const ALLOWED_HOSTS = ['api.open-meteo.com', 'site.api.espn.com']; // the existing allow-list (browser.test.js, T24)
const L17 = LESSONS.find((l) => l.id === 'prop-averages');
const L18 = LESSONS.find((l) => l.id === 'usage-role');
const NEW = [L17, L18];
const PROMISE = /lock|guarantee|free money|sure thing|can't lose/i; // substring match: also catches block, clock, unlock, locked
const BOOKS = /betmgm|draftkings|fanduel|caesars|bet365|pointsbet|espn bet|fanatics/i;

const sum = (xs) => xs.reduce((a, b) => a + b, 0);
const median = (xs) => { const s = xs.slice().sort((a, b) => a - b); return s[(s.length - 1) / 2]; }; // odd lengths only
const be = (o) => (o < 0 ? -o / (-o + 100) : 100 / (o + 100));
const text = (l) => [l.title, l.rule].concat(l.explain, l.example.title, l.example.lines, l.quiz.flatMap((q) => [q.q, q.why].concat(q.choices))).join('\n');
const right = (l, n) => l.quiz[n].choices[l.quiz[n].answer];

// ---- Data ----
test('E14a: lessons 1–16 unchanged; 17–18 appended after them (E14b adds 19–20) with the same shape, no group, label, video, tool or exercise', () => {
  assert.equal(LESSONS.length, 22); // E14b added 19–20 (prop-lessons-e14b.test.js), E17a 21–22 (research-lessons.test.js)
  assert.deepEqual(JSON.parse(JSON.stringify(LESSONS.slice(0, 16))), BEFORE);
  assert.deepEqual(LESSONS.slice(15, 18).map((l) => l.id), ['correlated-legs', 'prop-averages', 'usage-role']);
  assert.deepEqual(NEW.map((l) => [l.title, l.minutes]), [['Averages and sample size', 3], ['Usage and role', 3]]);
  assert.deepEqual(NEW.map((l) => l.rule), [
    'Check the middle game and the count against the exact line, not just the average.',
    'Follow the chances (snaps, targets, carries), not just the yards.'
  ]);
  const terms = { 'prop-averages': ['hit-rate', 'line'], 'usage-role': [] };
  NEW.forEach((l) => {
    assert.deepEqual(V.checkLesson(l), [], l.id);
    assert.deepEqual(Object.keys(l).sort(), Object.keys(LESSONS[13]).sort(), l.id + ': same shape as lessons 13–14');
    assert.equal(l.video, null); assert.equal(l.tool, undefined); assert.equal(l.exercise, undefined); assert.equal(l.group, undefined);
    assert.equal(l.explain.length, 5, l.id); assert.equal(l.example.lines.length, 4, l.id); assert.equal(l.quiz.length, 3, l.id);
    assert.deepEqual(V.termsIn(l).sort(), terms[l.id], l.id + ': underlined words');
    V.termsIn(l).forEach((k) => assert.ok(glossary.TERMS[k], l.id + ': glossary word exists: ' + k));
    // [[key|word]] links only in the explain bullets.
    const outsideExplain = JSON.stringify(Object.assign({}, l, { explain: [] }));
    assert.doesNotMatch(outsideExplain, /\[\[/, l.id + ': links only in explain');
    assert.doesNotMatch(JSON.stringify(l), /advanced/i, l.id + ': no Advanced label');
  });
  assert.deepEqual(COMING_SOON, []);
  assert.match(fs.readFileSync(path.join(__dirname, '../src/lessons.js'), 'utf8'), /E10[\s\S]*var COMING_SOON = \[\];/, 'COMING_SOON keeps its E10 comment');
});

// ---- Lesson 17 numbers ----
test('lesson 17: average 72, median 55, 54.5 without the big game, 2 of 5 (40%), −115 → 53.5%, 20 points a game', () => {
  const games = [142, 48, 51, 55, 64];
  assert.equal(sum(games), 360); assert.equal(sum(games) / 5, 72);
  assert.equal(median(games), 55);
  const rest = games.filter((g) => g !== 142);
  assert.equal(sum(rest), 218); assert.equal(sum(rest) / 4, 54.5);
  const over = games.filter((g) => g > 59.5);
  assert.deepEqual(over, [142, 64]); assert.equal(over.length / 5 * 100, 40);
  assert.equal((be(-115) * 100).toFixed(2), '53.49'); assert.equal((be(-115) * 100).toFixed(1), '53.5');
  assert.equal(1 / 5 * 100, 20);
  // The average says Over, the count says under half: the lesson's point.
  assert.ok(sum(games) / 5 > 59.5 && over.length / 5 < 0.5);
  const t = text(L17);
  ['142, 48, 51, 55, 64', '360 ÷ 5 = 72', 'median): 55', '218 ÷ 4 = 54.5', '59.5', '2 of 5 (40%)', '−115 needs 53.5%', 'by 20 points']
    .forEach((s) => assert.ok(t.includes(s), 'lesson 17 says ' + s));
  assert.ok(L17.explain.includes('A hit rate counts the past. It is not the chance the prop hits next game.'));
});

test('lesson 17 quiz: average 60 vs median 36; 20 points; 80% is not the chance; answers 1, 0, 2', () => {
  const te = [30, 36, 33, 39, 162];
  assert.equal(sum(te), 300); assert.equal(sum(te) / 5, 60); assert.equal(median(te), 36);
  assert.deepEqual(L17.quiz.map((q) => q.answer), [1, 0, 2]);
  assert.equal(right(L17, 0), 'The middle game, 36');
  assert.equal(right(L17, 1), '20 points');
  assert.equal(right(L17, 2), 'The 80% counts past games; it isn\'t the chance it hits next');
  assert.ok(L17.quiz[0].choices.includes('The average, ' + sum(te) / 5));
  assert.equal(4 / 5 * 100, 80);
});

// ---- Lesson 18 numbers ----
test('lesson 18: 8 yards a target both roles, season average 384 ÷ 9 ≈ 42.7 under 49.5, new role 64 over it', () => {
  assert.equal(4 * 8, 32); assert.equal(8 * 8, 64);
  assert.equal(32 / 4, 8); assert.equal(64 / 8, 8);
  assert.equal(6 * 32, 192); assert.equal(3 * 64, 192); assert.equal(6 * 32 + 3 * 64, 384);
  const avg = 384 / 9;
  assert.equal(avg.toFixed(2), '42.67'); assert.equal(avg.toFixed(1), '42.7');
  assert.ok(avg < 49.5 && 64 > 49.5);
  const t = text(L18);
  ['55% of snaps', '85% of snaps', '4 targets a game, 32 yards', '8 targets a game, 64 yards', '32 ÷ 4 and 64 ÷ 8',
    '(6 × 32 + 3 × 64) ÷ 9 = 384 ÷ 9 ≈ 42.7', 'under 49.5', '3 games is a small sample']
    .forEach((s) => assert.ok(t.includes(s), 'lesson 18 says ' + s));
});

test('lesson 18 quiz: 6 × 9 = 54 (not 15 or 1.5); last 3 with care; few targets warning; answers 0, 2, 1', () => {
  assert.equal(6 * 9, 54); assert.equal(6 + 9, 15); assert.equal(9 / 6, 1.5);
  assert.deepEqual(L18.quiz.map((q) => q.answer), [0, 2, 1]);
  assert.equal(right(L18, 0), '54');
  assert.equal(right(L18, 1), 'The last 3, with care: it\'s still a small sample');
  assert.equal(right(L18, 2), 'Few chances: big yards on 3 targets often don\'t repeat');
  NEW.forEach((l) => l.quiz.forEach((q) => assert.equal(new Set(q.choices.map((c) => c.toLowerCase())).size, 3, l.id)));
});

// ---- Wording ----
test('E14a wording: no promise words (incl. block/clock/unlock/locked), no real teams or players, no sportsbook, no HTML', () => {
  ['block', 'clock', 'unlock', 'locked', 'Lock'].forEach((w) => assert.match(w, PROMISE, w));
  const full = Object.values(teams.TEAMS).map((t) => t[0]);
  const nick = full.map((n) => n.split(' ').pop());
  // Real player names, read locally from the saved nflverse file (no network).
  const csv = zlib.gunzipSync(fs.readFileSync(path.join(__dirname, '../../data/nflverse/stats_player_week_2026.csv.gz'))).toString('utf8');
  const lines = csv.split('\n');
  const col = lines[0].split(',').indexOf('player_display_name');
  assert.ok(col >= 0);
  const players = new Set(lines.slice(1).map((r) => (r.split(',')[col] || '').trim()).filter((n) => n.includes(' ')));
  assert.ok(players.size > 500, 'loaded the real player list: ' + players.size);
  const src = fs.readFileSync(path.join(__dirname, '../src/lessons.js'), 'utf8');
  const block = src.slice(src.indexOf('// Lesson 17 (E14a)'), src.indexOf('// Lesson 19 (E14b)')); // lessons 17–18 with math comments
  NEW.forEach((l) => {
    const json = JSON.stringify(l);
    assert.doesNotMatch(json, PROMISE, l.id);
    assert.equal(plain.bannedIn(json), null, l.id);
    assert.doesNotMatch(json, BOOKS, l.id + ': no named sportsbook');
    assert.doesNotMatch(json, /<[a-z/]/i, l.id + ': no HTML');
    full.concat(nick).forEach((n) => assert.ok(!new RegExp('\\b' + n + '\\b').test(json), l.id + ' mentions ' + n));
    players.forEach((n) => assert.ok(!json.includes(n), l.id + ' mentions real player ' + n));
    // Players are named by role + letter only; numbers are labeled made-up.
    (json.match(/\b(Receiver|Running back|Quarterback|Tight end) [A-Z]\b/g) || []).forEach((x) => assert.match(x, /^Receiver [AC]$/, l.id));
    assert.match(l.example.title, /^Made-up/); assert.match(l.example.title, /\(every number invented\)$/);
    l.quiz.forEach((q, i) => { if (/\d/.test(q.q) && !/^In a 5-game sample/.test(q.q)) assert.match(q.q, /made-up/i, l.id + ' quiz ' + (i + 1)); });
  });
  assert.doesNotMatch(block, PROMISE, 'math comments: no promise words');
  assert.doesNotMatch(block, BOOKS, 'math comments: no sportsbook');
  assert.match(block, /Lesson 17 \(E14a\)\. Every number invented\./); assert.match(block, /Lesson 18 \(E14a\)\. Every number invented\./);
});

test('E14a honesty: a hit rate is never called the chance or probability of winning (except as a wrong quiz choice)', () => {
  const wrong = new Set(NEW.flatMap((l) => l.quiz.flatMap((q) => q.choices.filter((c, i) => i !== q.answer))));
  NEW.forEach((l) => {
    const pieces = [l.title, l.rule].concat(l.explain, l.example.title, l.example.lines, l.quiz.flatMap((q) => [q.q, q.why].concat(q.choices)));
    pieces.forEach((p) => {
      if (wrong.has(p)) return;
      p.split(/(?<=[.;?])\s+/).forEach((s) => {
        if (/hit rate|\d of 5|80%|40%/i.test(s)) assert.doesNotMatch(s, /chance it hits is|probability|win chance is/i, l.id + ': ' + s);
      });
    });
  });
  assert.equal(L17.quiz[2].choices[0], 'The chance it hits next game is 80%', 'the trap is a wrong choice');
  assert.notEqual(L17.quiz[2].answer, 0);
  assert.match(L17.example.lines[3], /Neither 72 yards nor 40% is the chance it hits/);
});

// ---- Browser ----
let server;
test.before(async () => { server = await startServer(); });
test.after(async () => { if (server) await server.close(); });

async function open(browser, url, init, arg) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const outside = [];
  await context.route('**/*', (r) => {
    const u = r.request().url();
    if (u.startsWith('file:') || server.isOwn(u)) return r.continue();
    outside.push(new URL(u).hostname); return r.abort();
  });
  await context.addInitScript(init || (() => { try { localStorage.setItem('bl-age-ok', 'yes'); } catch (e) { /* none */ } }), arg);
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(url);
  if (await page.locator('#age-yes').isVisible().catch(() => false)) await page.click('#age-yes');
  await page.click('.seg[data-tab="start"]');
  return { context, page, errors, outside };
}
async function hideTip(page) { await page.mouse.move(0, 0); if (await page.locator('#tooltip').isVisible()) await page.keyboard.press('Escape'); await page.locator('#tooltip').waitFor({ state: 'hidden' }); }
const fits = (page) => page.evaluate(() => document.documentElement.scrollWidth <= 390);

test('browser: 22 rows; 17–18 read "Averages and sample size · 3 min" and "Usage and role · 3 min", no chip or heading', { skip }, async () => {
  const browser = await playwright.chromium.launch();
  try {
    const { page, errors, outside } = await open(browser, FILE_URL);
    const rows = page.locator('.lesson-row[data-lesson-open]');
    assert.equal(await rows.count(), 22);
    assert.deepEqual(await rows.evaluateAll((els) => els.map((e) => e.getAttribute('data-lesson-open'))), LESSONS.map((l) => l.id));
    assert.match(await page.locator('[data-lesson-open="prop-averages"]').innerText(), /Averages and sample size[\s\S]*3\s*min[\s\S]*Not started$/);
    assert.match(await page.locator('[data-lesson-open="usage-role"]').innerText(), /Usage and role[\s\S]*3\s*min[\s\S]*Not started$/);
    assert.equal(await page.locator('.lesson-row .chip-video').count(), 9, 'still 9 video chips');
    for (const l of NEW) assert.equal(await page.locator('[data-lesson-open="' + l.id + '"] .chip-video').count(), 0, l.id);
    assert.doesNotMatch(await page.textContent('#main'), /Advanced|Player Prop University/);
    assert.equal(await rows.evaluateAll((els) => new Set(els.map((e) => e.closest('ul, ol'))).size), 1, 'all rows in one list');
    assert.ok(await fits(page));
    assert.match(await page.locator('.rg-footer').innerText(), /1-800-GAMBLER/);
    assert.deepEqual(outside.filter((h) => !ALLOWED_HOSTS.includes(h)), []);
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});

test('browser: Next lesson goes 16 → 17 → 18 → 19 (E14b); numbers shown; sheets open; fits 390', { skip }, async () => {
  const browser = await playwright.chromium.launch();
  try {
    const { page, errors, outside } = await open(browser, FILE_URL);
    await page.click('[data-lesson-open="correlated-legs"]');
    await page.click('[data-lesson-next="prop-averages"]');
    assert.match(await page.textContent('.lesson-progress'), /Lesson 17 of 22/);
    const m17 = await page.textContent('#main');
    ['72', '55', '54.5', '2 of 5 (40%)', '59.5', '53.5%', 'It is not the chance the prop hits next game'].forEach((s) => assert.ok(m17.includes(s), 'lesson 17 shows ' + s));
    for (const k of ['line', 'hit-rate']) {
      await page.click('.lesson-explain .term[data-term="' + k + '"]');
      assert.match(await page.locator('#sheet').innerText(), new RegExp(glossary.TERMS[k].term), k);
      await page.keyboard.press('Escape');
      await hideTip(page);
    }
    assert.equal(await page.locator('.lesson-video').count(), 0, 'no video');
    assert.equal(await page.locator('.ev-tool').count(), 0, 'no tool');
    assert.ok(await fits(page), 'lesson 17 fits 390 wide');
    await page.click('[data-lesson-next="usage-role"]');
    assert.match(await page.textContent('.lesson-progress'), /Lesson 18 of 22/);
    const m18 = await page.textContent('#main');
    ['42.7', '32 ÷ 4 and 64 ÷ 8', '49.5'].forEach((s) => assert.ok(m18.includes(s), 'lesson 18 shows ' + s));
    assert.equal(await page.locator('[data-lesson-next="injuries-workload"]').count(), 1, 'E14b: lesson 18 leads on to lesson 19');
    await page.click('[data-lesson-done]');
    assert.doesNotMatch(await page.textContent('#lesson-end'), /every lesson/, 'E17a: end-of-course note is on lesson 22');
    assert.ok(await fits(page), 'lesson 18 fits 390 wide');
    assert.match(await page.locator('.rg-footer').innerText(), /1-800-GAMBLER/);
    assert.deepEqual(outside.filter((h) => !ALLOWED_HOSTS.includes(h)), []);
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});

test('browser (served on 127.0.0.1): Done without quiz on 17, quiz 2 of 3 + Done on 18, kept after reload; other lessons and myths untouched', { skip }, async () => {
  const browser = await playwright.chromium.launch();
  try {
    const before = { lessons: { moneyline: { done: true }, 'correlated-legs': { done: true, quiz: { best: 3, total: 3 } } }, myths: { favorites: 'false' } };
    const { page, errors, outside } = await open(browser, server.urlFor(FILE_URL), (seed) => {
      try {
        localStorage.setItem('bl-age-ok', 'yes');
        if (!sessionStorage.getItem('seeded')) { localStorage.setItem('bl.learn.v1', seed); sessionStorage.setItem('seeded', '1'); } // first load only
      } catch (e) { /* none */ }
    }, JSON.stringify(before));
    await page.click('[data-lesson-open="prop-averages"]');
    await page.click('[data-lesson-done]');
    await page.click('#lesson-end [data-lesson-back]');
    await page.click('[data-lesson-open="usage-role"]');
    const picks = L18.quiz.map((q, i) => (i === 0 ? (q.answer + 1) % 3 : q.answer));
    for (const p of picks) { await page.click('[data-quiz-pick="' + p + '"]'); await page.click('[data-quiz-next]'); }
    assert.match(await page.textContent('#quiz-score'), /You got 2 of 3\./);
    await page.click('[data-lesson-done]');
    await page.click('#lesson-end [data-lesson-back]');
    await page.reload();
    await page.click('.seg[data-tab="start"]');
    const saved = JSON.parse(await page.evaluate((k) => localStorage.getItem(k), KEY));
    assert.equal(saved.lessons['prop-averages'].done, true);
    assert.deepEqual(saved.lessons['usage-role'], { done: true, quiz: { best: 2, total: 3 } });
    assert.deepEqual(saved.lessons.moneyline, before.lessons.moneyline);
    assert.deepEqual(saved.lessons['correlated-legs'], before.lessons['correlated-legs']);
    assert.deepEqual(saved.myths, before.myths);
    assert.equal(await page.locator('[data-lesson-open="prop-averages"] .lesson-status').innerText(), 'Done');
    assert.equal(await page.locator('[data-lesson-open="usage-role"] .lesson-status').innerText(), 'Done · quiz 2/3');
    assert.match(await page.textContent('.course-head'), /Done so far: 4 of 22/);
    assert.deepEqual(outside.filter((h) => !ALLOWED_HOSTS.includes(h)), []);
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});

test('browser: storage blocked: Done on 17 and quiz + Done on 18 still work for the visit', { skip }, async () => {
  const browser = await playwright.chromium.launch();
  try {
    const { page, errors } = await open(browser, FILE_URL, () => {
      const deny = () => { throw new Error('blocked'); };
      try { Object.defineProperty(window, 'localStorage', { get: deny }); } catch (e) { /* none */ }
    });
    await page.click('[data-lesson-open="prop-averages"]');
    await page.click('[data-lesson-done]');
    assert.match(await page.textContent('#lesson-end'), /^Done\./);
    await page.click('#lesson-end [data-lesson-back]');
    assert.equal(await page.locator('[data-lesson-open="prop-averages"] .lesson-status').innerText(), 'Done');
    await page.click('[data-lesson-open="usage-role"]');
    for (const q of L18.quiz) { await page.click('[data-quiz-pick="' + q.answer + '"]'); await page.click('[data-quiz-next]'); }
    assert.match(await page.textContent('#quiz-score'), /You got 3 of 3\./);
    await page.click('[data-lesson-done]');
    await page.click('#lesson-end [data-lesson-back]');
    assert.equal(await page.locator('[data-lesson-open="usage-role"] .lesson-status').innerText(), 'Done · quiz 3/3');
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});

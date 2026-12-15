// E14b acceptance checks: Betting 101 lessons 19 (Injuries and workload) and 20 (Matchup and home/away).
// Spec: docs/specs/e14-player-prop-university.md. Every number in the two lessons is recomputed here from scratch,
// every quiz answer points at the starred choice, lessons 1–18 are pinned to the copy taken before E14b, and the
// text is clean (no promise words even as substrings, no real teams or players, no sportsbook names, no hit rate
// called a win chance). Browser: rows, Next chain 18 → 19 → 20 → 21 (E17a), Done without quiz on 19 and
// quiz 2 of 3 + Done on 20 saved in bl.learn.v1 (other keys kept), storage blocked, 390 px fit, footer, no outside requests.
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
const BEFORE = require('./fixtures/lessons-before-e14b.json'); // lessons 1–18 exactly as they were after E14a, before E14b
const { FILE_URL } = require('./fixture-app.js');
const { startServer } = require('./serve.js');

let playwright = null;
try { playwright = require('playwright'); } catch (e) { playwright = null; }
const skip = playwright ? false : 'playwright not available';
const KEY = 'bl.learn.v1';
const ALLOWED_HOSTS = ['api.open-meteo.com', 'site.api.espn.com']; // the existing allow-list (browser.test.js, T24)
const L19 = LESSONS.find((l) => l.id === 'injuries-workload');
const L20 = LESSONS.find((l) => l.id === 'matchup-home-away');
const NEW = [L19, L20];
const PROMISE = /lock|guarantee|free money|sure thing|can't lose/i; // substring match: also catches block, clock, unlock, locked
const BOOKS = /betmgm|draftkings|fanduel|caesars|bet365|pointsbet|espn bet|fanatics/i;

const be = (o) => (o < 0 ? -o / (-o + 100) : 100 / (o + 100));
const text = (l) => [l.title, l.rule].concat(l.explain, l.example.title, l.example.lines, l.quiz.flatMap((q) => [q.q, q.why].concat(q.choices))).join('\n');
const right = (l, n) => l.quiz[n].choices[l.quiz[n].answer];
const src = fs.readFileSync(path.join(__dirname, '../src/lessons.js'), 'utf8');
const block = src.slice(src.indexOf('// Lesson 19 (E14b)'), src.indexOf('// Lesson 21 (E17a)')); // lessons 19–20 with math comments

// ---- Data ----
test('E14b: lessons 1–18 unchanged; 19–20 appended after them (E17a adds 21–22) with the same shape, no group, label, video, tool or exercise', () => {
  assert.equal(LESSONS.length, 22);
  assert.deepEqual(JSON.parse(JSON.stringify(LESSONS.slice(0, 18))), BEFORE);
  assert.deepEqual(LESSONS.slice(17, 20).map((l) => l.id), ['usage-role', 'injuries-workload', 'matchup-home-away']);
  assert.deepEqual(NEW.map((l) => [l.title, l.minutes]), [['Injuries and workload', 3], ['Matchup and home/away', 3]]);
  assert.deepEqual(NEW.map((l) => l.rule), [
    'When a player is out, ask who gets his work, and whether the line already knows.',
    'Check who a defense played before trusting its numbers. Small home/away gaps are often just noise.'
  ]);
  const terms = { 'injuries-workload': ['line'], 'matchup-home-away': ['line', 'variance'] };
  NEW.forEach((l) => {
    assert.deepEqual(V.checkLesson(l), [], l.id);
    assert.deepEqual(Object.keys(l).sort(), Object.keys(LESSONS[17]).sort(), l.id + ': same shape as lessons 17–18');
    assert.equal(l.video, null); assert.equal(l.tool, undefined); assert.equal(l.exercise, undefined); assert.equal(l.group, undefined);
    assert.equal(l.explain.length, 5, l.id); assert.equal(l.example.lines.length, 4, l.id); assert.equal(l.quiz.length, 3, l.id);
    l.explain.forEach((b) => assert.ok(b.replace(/\[\[[^|\]]+\|?([^\]]*)\]\]/g, '$1').length <= 140, l.id + ': bullet ≤ 140: ' + b));
    assert.deepEqual(V.termsIn(l).sort(), terms[l.id], l.id + ': underlined words');
    V.termsIn(l).forEach((k) => assert.ok(glossary.TERMS[k], l.id + ': glossary word exists: ' + k));
    const outsideExplain = JSON.stringify(Object.assign({}, l, { explain: [] }));
    assert.doesNotMatch(outsideExplain, /\[\[/, l.id + ': links only in explain');
    assert.doesNotMatch(JSON.stringify(l), /advanced/i, l.id + ': no Advanced label');
  });
  assert.deepEqual(COMING_SOON, []);
  assert.match(src, /E10[\s\S]*var COMING_SOON = \[\];/, 'COMING_SOON keeps its E10 comment');
});

// ---- Lesson 19 numbers ----
test('lesson 19: 6 × 4.2 ≈ 25, 15 × 4.2 = 63, line 24.5 → 54.5, −110 → 52.4%; quiz 14 × 4 = 56; answers 0, 1, 2', () => {
  assert.equal(6 * 42, 252); assert.equal(Math.round(6 * 4.2), 25); // 25.2 → about 25
  assert.equal(15 * 42, 630); assert.equal(Math.round(15 * 4.2), 63); // 63.0
  assert.equal(16 + 6, 22); assert.equal(15 + 5, 20);
  assert.ok(63 > 54.5 && 25 < 54.5 && 25 > 24.5, 'old line fit the old role; new line sits under the without-D games');
  assert.equal((be(-110) * 100).toFixed(2), '52.38'); assert.equal((be(-110) * 100).toFixed(1), '52.4');
  const t = text(L19);
  ['16 carries', 'E gets 6', '4.2 yards a carry', '6 × 4.2 = 25', '15 carries', 'third back got 5', '15 × 4.2 = 63', '24.5', '54.5', '−110 needs 52.4%', '2 games is a tiny sample']
    .forEach((s) => assert.ok(t.includes(s), 'lesson 19 says ' + s));
  assert.equal(14 * 4, 56); assert.equal(14 + 4, 18);
  assert.deepEqual(L19.quiz.map((q) => q.answer), [0, 1, 2]);
  assert.equal(right(L19, 0), String(14 * 4));
  assert.equal(right(L19, 1), 'They get split among teammates, often unevenly');
  assert.equal(right(L19, 2), 'The line may have moved already');
  assert.match(block, /6 × 4\.2 = 25\.2 → about 25/); assert.match(block, /15 × 4\.2 = 63\.0/); assert.match(block, /110 ÷ 210 = 52\.38% → 52\.4%/);
});

// ---- Lesson 20 numbers ----
test('lesson 20: 2,550 ÷ 10 = 255 vs average 225, home 262 / away 238 → 250, gap 24; quiz 255 not 262.5; answers 1, 2, 0', () => {
  assert.equal(4 * 300, 1200); assert.equal(6 * 225, 1350); assert.equal(4 * 300 + 6 * 225, 2550); assert.equal(2550 / 10, 255);
  assert.equal((300 + 225) / 2, 262.5, 'the mix-up choice');
  assert.equal((262 + 238) / 2, 250); assert.equal(262 - 238, 24);
  assert.equal(70 - 58, 12);
  assert.equal((be(-110) * 100).toFixed(1), '52.4');
  const t = text(L20);
  ['239.5', 'allows 255 passing yards a game over 10 games', 'average defense allows 225', 'allowed 300 a game', 'other 6: 225',
    '262 at home and 238 away, 4 games each', '24-yard gap', '−110 needs 52.4%', '2,550 ÷ 10 = 255', '262.5', '12-yard gap']
    .forEach((s) => assert.ok(t.includes(s), 'lesson 20 says ' + s));
  // 250 (F's two-venue average) is in the math comment only; the spec's lesson text never states it.
  assert.match(block, /\(262 \+ 238\) ÷ 2 = 250; gap 262 − 238 = 24/);
  assert.match(block, /2,550 ÷ 10 = 255/); assert.match(block, /\(300 \+ 225\) ÷ 2 = 262\.5/);
  assert.deepEqual(L20.quiz.map((q) => q.answer), [1, 2, 0]);
  assert.equal(right(L20, 0), String(2550 / 10));
  assert.deepEqual(L20.quiz[0].choices, [String((300 + 225) / 2), '255', '300']);
  assert.equal(right(L20, 1), 'Very little: 3 games each is a tiny sample');
  assert.equal(right(L20, 2), 'Almost surely: matchups are public, so the line likely includes it');
  NEW.forEach((l) => l.quiz.forEach((q) => assert.equal(new Set(q.choices.map((c) => c.toLowerCase())).size, 3, l.id)));
});

// ---- Wording ----
test('E14b wording: no promise words (incl. block/clock/unlock/locked), no real teams or players, no sportsbook, no HTML', () => {
  const full = Object.values(teams.TEAMS).map((t) => t[0]);
  const nick = full.map((n) => n.split(' ').pop());
  const csv = zlib.gunzipSync(fs.readFileSync(path.join(__dirname, '../../data/nflverse/stats_player_week_2026.csv.gz'))).toString('utf8');
  const lines = csv.split('\n');
  const cols = ['player_display_name', 'player_name'].map((c) => lines[0].split(',').indexOf(c)).filter((i) => i >= 0);
  assert.ok(cols.length >= 1);
  const players = new Set();
  lines.slice(1).forEach((r) => { const f = r.split(','); cols.forEach((i) => { const n = (f[i] || '').trim(); if (n.length > 3 && /[ .]/.test(n)) players.add(n); }); });
  assert.ok(players.size > 500, 'loaded the real player list: ' + players.size);
  NEW.forEach((l) => {
    const json = JSON.stringify(l);
    assert.doesNotMatch(json, PROMISE, l.id);
    assert.equal(plain.bannedIn(json), null, l.id);
    assert.doesNotMatch(json, BOOKS, l.id + ': no named sportsbook');
    assert.doesNotMatch(json, /<[a-z/]/i, l.id + ': no HTML');
    full.concat(nick).forEach((n) => assert.ok(!new RegExp('\\b' + n + '\\b').test(json), l.id + ' mentions ' + n));
    players.forEach((n) => { assert.ok(!json.includes(n), l.id + ' mentions real player ' + n); assert.ok(!block.includes(n), 'math comment mentions real player ' + n); });
    // Players by role + letter only; teams are Team A / Team B.
    (json.match(/\b(Receiver|Running back|running back|Quarterback|Tight end|Backup) [A-Z]\b/g) || []).forEach((x) => assert.match(x, /^(running back D|Backup E|Quarterback F)$/, l.id + ': ' + x));
    (json.match(/\bTeam [A-Z]\b/g) || []).forEach((x) => assert.match(x, /^Team [AB]$/, l.id));
    assert.match(l.example.title, /^Made-up/); assert.match(l.example.title, /\(every number invented\)$/);
    l.quiz.forEach((q, i) => assert.match(q.q, /^Made-up:/, l.id + ' quiz ' + (i + 1)));
  });
  assert.doesNotMatch(block, PROMISE, 'math comments: no promise words');
  assert.doesNotMatch(block, BOOKS, 'math comments: no sportsbook');
  assert.match(block, /Lesson 19 \(E14b\)\. Every number invented\./); assert.match(block, /Lesson 20 \(E14b\)\. Every number invented\./);
});

test('E14b honesty: no hit rate or record is called a chance or probability of winning', () => {
  NEW.forEach((l) => {
    const pieces = [l.title, l.rule].concat(l.explain, l.example.title, l.example.lines, l.quiz.flatMap((q) => [q.q, q.why].concat(q.choices)));
    pieces.forEach((p) => p.split(/(?<=[.;?])\s+/).forEach((s) => {
      assert.doesNotMatch(s, /chance it hits is|probability|win chance is/i, l.id + ': ' + s);
    }));
  });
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

test('browser: 22 rows; 19–20 read "Injuries and workload · 3 min" and "Matchup and home/away · 3 min", no chip or heading', { skip }, async () => {
  const browser = await playwright.chromium.launch();
  try {
    const { page, errors, outside } = await open(browser, FILE_URL);
    const rows = page.locator('.lesson-row[data-lesson-open]');
    assert.equal(await rows.count(), 22);
    assert.deepEqual(await rows.evaluateAll((els) => els.map((e) => e.getAttribute('data-lesson-open'))), LESSONS.map((l) => l.id));
    assert.match(await page.locator('[data-lesson-open="injuries-workload"]').innerText(), /Injuries and workload[\s\S]*3\s*min[\s\S]*Not started$/);
    assert.match(await page.locator('[data-lesson-open="matchup-home-away"]').innerText(), /Matchup and home\/away[\s\S]*3\s*min[\s\S]*Not started$/);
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

test('browser: Next lesson goes 18 → 19 → 20; lesson 20 leads on to 21 (E17a); numbers shown; sheets open; fits 390', { skip }, async () => {
  const browser = await playwright.chromium.launch();
  try {
    const { page, errors, outside } = await open(browser, FILE_URL);
    await page.click('[data-lesson-open="usage-role"]');
    await page.click('[data-lesson-next="injuries-workload"]');
    assert.match(await page.textContent('.lesson-progress'), /Lesson 19 of 22/);
    const m19 = await page.textContent('#main');
    ['6 × 4.2 = 25', '15 × 4.2 = 63', '24.5', '54.5', '52.4%'].forEach((s) => assert.ok(m19.includes(s), 'lesson 19 shows ' + s));
    const terms = { 'injuries-workload': ['line'], 'matchup-home-away': ['line', 'variance'] };
    for (const k of terms['injuries-workload']) {
      await page.click('.lesson-explain .term[data-term="' + k + '"]');
      assert.match(await page.locator('#sheet').innerText(), new RegExp(glossary.TERMS[k].term), k);
      await page.keyboard.press('Escape');
      await hideTip(page);
    }
    assert.equal(await page.locator('.lesson-video').count(), 0, 'no video');
    assert.equal(await page.locator('.ev-tool').count(), 0, 'no tool');
    assert.ok(await fits(page), 'lesson 19 fits 390 wide');
    await page.click('[data-lesson-next="matchup-home-away"]');
    assert.match(await page.textContent('.lesson-progress'), /Lesson 20 of 22/);
    const m20 = await page.textContent('#main');
    ['255', '225', '262', '238', '24-yard gap', '52.4%'].forEach((s) => assert.ok(m20.includes(s), 'lesson 20 shows ' + s));
    for (const k of terms['matchup-home-away']) {
      await page.click('.lesson-explain .term[data-term="' + k + '"]');
      assert.match(await page.locator('#sheet').innerText(), new RegExp(glossary.TERMS[k].term), k);
      await page.keyboard.press('Escape');
      await hideTip(page);
    }
    assert.equal(await page.locator('[data-lesson-next="testing-rules"]').count(), 1, 'E17a: lesson 20 leads on to lesson 21');
    await page.click('[data-lesson-done]');
    assert.doesNotMatch(await page.textContent('#lesson-end'), /every lesson/, 'E17a: end-of-course note moved to lesson 22');
    assert.ok(await fits(page), 'lesson 20 fits 390 wide');
    assert.match(await page.locator('.rg-footer').innerText(), /1-800-GAMBLER/);
    assert.deepEqual(outside.filter((h) => !ALLOWED_HOSTS.includes(h)), []);
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});

test('browser (served on 127.0.0.1): Done without quiz on 19, quiz 2 of 3 + Done on 20, kept after reload; other lessons and myths untouched', { skip }, async () => {
  const browser = await playwright.chromium.launch();
  try {
    const before = { lessons: { moneyline: { done: true }, 'usage-role': { done: true, quiz: { best: 3, total: 3 } } }, myths: { favorites: 'false' } };
    const { page, errors, outside } = await open(browser, server.urlFor(FILE_URL), (seed) => {
      try {
        localStorage.setItem('bl-age-ok', 'yes');
        if (!sessionStorage.getItem('seeded')) { localStorage.setItem('bl.learn.v1', seed); sessionStorage.setItem('seeded', '1'); } // first load only
      } catch (e) { /* none */ }
    }, JSON.stringify(before));
    await page.click('[data-lesson-open="injuries-workload"]');
    await page.click('[data-lesson-done]');
    await page.click('#lesson-end [data-lesson-back]');
    await page.click('[data-lesson-open="matchup-home-away"]');
    const picks = L20.quiz.map((q, i) => (i === 0 ? (q.answer + 1) % 3 : q.answer));
    for (const p of picks) { await page.click('[data-quiz-pick="' + p + '"]'); await page.click('[data-quiz-next]'); }
    assert.match(await page.textContent('#quiz-score'), /You got 2 of 3\./);
    await page.click('[data-lesson-done]');
    await page.click('#lesson-end [data-lesson-back]');
    await page.reload();
    await page.click('.seg[data-tab="start"]');
    const saved = JSON.parse(await page.evaluate((k) => localStorage.getItem(k), KEY));
    assert.equal(saved.lessons['injuries-workload'].done, true);
    assert.deepEqual(saved.lessons['matchup-home-away'], { done: true, quiz: { best: 2, total: 3 } });
    assert.deepEqual(saved.lessons.moneyline, before.lessons.moneyline);
    assert.deepEqual(saved.lessons['usage-role'], before.lessons['usage-role']);
    assert.deepEqual(saved.myths, before.myths);
    assert.equal(await page.locator('[data-lesson-open="injuries-workload"] .lesson-status').innerText(), 'Done');
    assert.equal(await page.locator('[data-lesson-open="matchup-home-away"] .lesson-status').innerText(), 'Done · quiz 2/3');
    assert.match(await page.textContent('.course-head'), /Done so far: 4 of 22/);
    assert.deepEqual(outside.filter((h) => !ALLOWED_HOSTS.includes(h)), []);
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});

test('browser: storage blocked: Done on 19 and quiz + Done on 20 still work for the visit', { skip }, async () => {
  const browser = await playwright.chromium.launch();
  try {
    const { page, errors } = await open(browser, FILE_URL, () => {
      const deny = () => { throw new Error('blocked'); };
      try { Object.defineProperty(window, 'localStorage', { get: deny }); } catch (e) { /* none */ }
    });
    await page.click('[data-lesson-open="injuries-workload"]');
    await page.click('[data-lesson-done]');
    assert.match(await page.textContent('#lesson-end'), /^Done\./);
    await page.click('#lesson-end [data-lesson-back]');
    assert.equal(await page.locator('[data-lesson-open="injuries-workload"] .lesson-status').innerText(), 'Done');
    await page.click('[data-lesson-open="matchup-home-away"]');
    for (const q of L20.quiz) { await page.click('[data-quiz-pick="' + q.answer + '"]'); await page.click('[data-quiz-next]'); }
    assert.match(await page.textContent('#quiz-score'), /You got 3 of 3\./);
    await page.click('[data-lesson-done]');
    await page.click('#lesson-end [data-lesson-back]');
    assert.equal(await page.locator('[data-lesson-open="matchup-home-away"] .lesson-status').innerText(), 'Done · quiz 3/3');
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});

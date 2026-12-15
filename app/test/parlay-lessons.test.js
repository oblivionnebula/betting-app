// E15a acceptance checks: Betting 101 lessons 15 (Why parlays are hard) and 16 (Same-game and correlated legs).
// Spec: docs/specs/e15-parlay-classroom.md. Every number in the two lessons is recomputed here from scratch
// (independent math, then cross-checked against app/src/parlay.js), every quiz answer points at the starred choice,
// lessons 1–14 are pinned to the copy taken before E15, and the text is clean (no promise words even as substrings,
// no real teams, no sportsbook names, nothing from data/slips/). Browser: rows, Next chain 14 → 15 → 16, end note
// on 16, quiz 2 of 3 + Done saved in bl.learn.v1 (other keys kept), 390 px fit, footer, no outside requests.
// Run: node --test
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { LESSONS, COMING_SOON } = require('../src/lessons.js');
const glossary = require('../src/glossary.js');
const plain = require('../src/plain.js');
const teams = require('../src/teams.js');
const parlay = require('../src/parlay.js');
const V = require('../src/lesson-view.js');
const BEFORE = require('./fixtures/lessons-before-e15.json'); // lessons 1–14 exactly as they were before E15
const { FILE_URL } = require('./fixture-app.js');
const { startServer } = require('./serve.js');

let playwright = null;
try { playwright = require('playwright'); } catch (e) { playwright = null; }
const skip = playwright ? false : 'playwright not available';
const KEY = 'bl.learn.v1';
const ALLOWED_HOSTS = ['api.open-meteo.com', 'site.api.espn.com']; // the existing allow-list (browser.test.js, T24)
const L15 = LESSONS.find((l) => l.id === 'parlay-chances');
const L16 = LESSONS.find((l) => l.id === 'correlated-legs');
const NEW = [L15, L16];
const PROMISE = /lock|guarantee|free money|sure thing|can't lose/i; // substring match: also catches block, clock, unlock, locked
const BOOKS = /betmgm|draftkings|fanduel|caesars|bet365|pointsbet|espn bet|fanatics/i;

// Independent odds math (decimal: minus = 1 + 100 ÷ |odds|, plus = 1 + odds ÷ 100).
const dec = (o) => (o < 0 ? 1 + 100 / -o : 1 + o / 100);
const amer = (d) => (d >= 2 ? (d - 1) * 100 : -100 / (d - 1));
const prod = (xs) => xs.reduce((a, b) => a * b, 1);
const close = (a, b, eps, msg) => assert.ok(Math.abs(a - b) < (eps || 1e-9), (msg || '') + ': ' + a + ' vs ' + b);
const text = (l) => [l.title, l.rule].concat(l.explain, l.example.title, l.example.lines, l.quiz.flatMap((q) => [q.q, q.why].concat(q.choices))).join('\n');
const right = (l, n) => l.quiz[n].choices[l.quiz[n].answer];

// ---- Data ----
test('E15: lessons 1–14 unchanged; 15–16 appended last with the same shape, no group, label, video or exercise (tool only on 15: E15b)', () => {
  assert.equal(LESSONS.length, 22); // E14a added 17–18, E14b 19–20 (prop-lessons.test.js), E17a 21–22 (research-lessons.test.js)
  assert.deepEqual(JSON.parse(JSON.stringify(LESSONS.slice(0, 14))), BEFORE);
  assert.deepEqual(LESSONS.slice(13, 16).map((l) => l.id), ['reading-line-moves', 'parlay-chances', 'correlated-legs']);
  assert.deepEqual(NEW.map((l) => [l.title, l.minutes]), [['Why parlays are hard', 3], ['Same-game and correlated legs', 3]]);
  assert.deepEqual(NEW.map((l) => l.rule), [
    'Multiply the chances. If that\'s under the break-even, the payout is too small.',
    'Same-game legs aren\'t separate coin flips. Don\'t just multiply.'
  ]);
  const terms = { 'parlay-chances': ['break-even', 'combined-odds', 'juice'], 'correlated-legs': ['correlation', 'parlay'] };
  NEW.forEach((l) => {
    assert.deepEqual(V.checkLesson(l), [], l.id);
    // E15b: lesson 15 also has the "Add a leg" card (tool: 'parlay-ladder'); otherwise the same shape as lessons 13–14.
    const tool = l.id === 'parlay-chances' ? 'parlay-ladder' : undefined;
    assert.deepEqual(Object.keys(l).filter((k) => k !== 'tool').sort(), Object.keys(LESSONS[13]).sort(), l.id + ': same shape as lessons 13–14');
    assert.equal(l.video, null); assert.equal(l.tool, tool); assert.equal(l.exercise, undefined); assert.equal(l.group, undefined);
    assert.equal(l.explain.length, 5, l.id); assert.equal(l.example.lines.length, 4, l.id); assert.equal(l.quiz.length, 3, l.id);
    assert.deepEqual(V.termsIn(l).sort(), terms[l.id], l.id + ': underlined words');
    V.termsIn(l).forEach((k) => assert.ok(glossary.TERMS[k], l.id + ': glossary word exists: ' + k));
    assert.doesNotMatch(JSON.stringify(l), /advanced/i, l.id + ': no Advanced label');
  });
  assert.deepEqual(COMING_SOON, []);
  assert.match(fs.readFileSync(path.join(__dirname, '../src/lessons.js'), 'utf8'), /E10[\s\S]*var COMING_SOON = \[\];/, 'COMING_SOON keeps its E10 comment');
});

// ---- Lesson 15 numbers ----
test('lesson 15: 22.25%, 4.00909 / +300.91, 24.9% break-even, 2.7 points short, −$10.80, cut about 10.8%', () => {
  const legs = [-1000, -110, -110];
  const chances = [0.89, 0.5, 0.5];
  const d = legs.map(dec);
  close(d[0], 1.10); close(d[1], 21 / 11); close(d[2], 21 / 11);
  // Break-even of each leg.
  assert.equal((1000 / 1100 * 100).toFixed(1), '90.9'); assert.equal((110 / 210 * 100).toFixed(1), '52.4');
  // Chance all 3 hit.
  const p = prod(chances);
  close(p, 0.2225);
  assert.equal((p * 100).toFixed(2), '22.25'); assert.equal(Math.round(p * 100), 22); assert.equal((p * 100).toFixed(1), '22.3');
  assert.equal((p * 9).toFixed(1), '2.0', 'about 2 tickets in 9');
  // Payout.
  const D = prod(d);
  close(D, 441 / 110);
  assert.equal(D.toFixed(5), '4.00909'); assert.equal(D.toFixed(3), '4.009');
  assert.equal(amer(D).toFixed(2), '300.91'); assert.equal(Math.round(amer(D)), 301);
  assert.equal(d[1].toFixed(3), '1.909');
  // Break-even, two ways.
  const be = 1 / D;
  assert.equal((be * 100).toFixed(2), '24.94'); assert.equal((be * 100).toFixed(1), '24.9');
  close(be, prod(legs.map((o) => -o / (-o + 100))), 1e-12, 'same as multiplying the break-evens');
  assert.equal(prod(legs.map((o) => -o / (-o + 100))).toFixed(5), '0.24943');
  // Gap.
  assert.equal((be * 100 - p * 100).toFixed(2), '2.69'); assert.equal((be * 100 - p * 100).toFixed(1), '2.7');
  // Average per $100, two ways.
  const avg = (p * D - 1) * 100;
  assert.equal(avg.toFixed(2), '-10.80');
  assert.equal((p * D).toFixed(5), '0.89202');
  close(avg, p * amer(D) - (1 - p) * 100, 1e-9, 'win side minus lose side');
  assert.equal((p * amer(D)).toFixed(2), '66.95'); assert.equal(((1 - p) * 100).toFixed(2), '77.75');
  // Each leg keeps fair chance ÷ break-even; the cuts multiply.
  const keep = chances.map((c, i) => c * d[i]);
  assert.equal(keep[0].toFixed(4), '0.9790'); assert.equal(keep[1].toFixed(5), '0.95455');
  assert.equal(((1 - keep[0]) * 100).toFixed(1), '2.1'); assert.equal(((1 - keep[1]) * 100).toFixed(1), '4.5');
  assert.equal(prod(keep).toFixed(4), '0.8920'); assert.equal(((1 - prod(keep)) * 100).toFixed(1), '10.8');
  close(prod(keep) - 1, avg / 100, 1e-12, 'stacked cut matches the average');
  // Cross-check against the app's own parlay math (unchanged by E15).
  const r = parlay.calculateParlay(legs.map((o) => ({ odds: o })), '100');
  assert.equal(r.ok, true);
  close(r.decimal, D, 1e-9, 'calculateParlay decimal');
  close(parlay.toAmerican(D), amer(D), 1e-9, 'toAmerican');
  // Every figure appears in the lesson as written.
  const t = text(L15);
  ['89% × 50% × 50% = 22.25%, about 22%', '2 tickets in 9', '1.10 × 1.909 × 1.909 = 4.009', 'about +301', '$100 wins $300.91',
    '1 ÷ 4.009 = 24.9%', 'Needs 24.9%, has about 22.3%: 2.7 points short', 'about −$10.80 per $100',
    'cuts (2.1%, 4.5%, 4.5%) stacked to about 10.8%', '−1000', '−110'].forEach((s) => assert.ok(t.includes(s), 'lesson 15 says ' + s));
});

test('lesson 15: the "safe" 89% leg: without it 25% / +264.46 / 27.44% / −$8.88; adding it shrinks the chance and makes the average worse', () => {
  const D2 = dec(-110) ** 2;
  close(prod([0.5, 0.5]), 0.25);
  assert.equal(amer(D2).toFixed(2), '264.46'); assert.equal(Math.round(amer(D2)), 264);
  assert.equal((100 / D2).toFixed(2), '27.44');
  assert.equal(((0.25 * D2 - 1) * 100).toFixed(2), '-8.88');
  // Adding the 89% leg: chance × 0.89, payout × only 1.10.
  assert.equal((0.89 * 1.10).toFixed(3), '0.979'); assert.ok(0.89 * 1.10 < 1);
  const D3 = D2 * dec(-1000);
  assert.equal((100 * D2).toFixed(2), '364.46'); assert.equal((100 * D3).toFixed(2), '400.91');
  assert.equal(Math.round((D3 / D2 - 1) * 100), 10, 'what you get back rises only 10%');
  assert.ok((0.2225 * D3 - 1) < (0.25 * D2 - 1), 'average −$8.88 → −$10.80: worse');
  // A 2-leg version of the same ticket (no 89% leg) has a higher chance: 25% > 22.25%.
  assert.ok(0.25 > 0.2225);
  const t = text(L15);
  ['the two −110 legs alone were 25% at +264', 'cut the chance to 22.3%', 'only 10% ($364.46 → $400.91)', 'Even a big favorite']
    .forEach((s) => assert.ok(t.includes(s), 'lesson 15 says ' + s));
});

test('lesson 15 quiz: 40%, 22.5%, 22% under 25%; answers 1, 0, 2', () => {
  assert.deepEqual(L15.quiz.map((q) => q.answer), [1, 0, 2]);
  assert.equal(Math.round(0.80 * 0.50 * 100) + '%', right(L15, 0));
  assert.equal((0.25 * 0.90 * 100).toFixed(1) + '%', right(L15, 1));
  assert.ok(0.22 < 0.25);
  assert.equal(right(L15, 2), 'The payout is too small for the chance; on average you lose');
  // The wrong choices are the add (80 + 50 = 130), the average ((80 + 50) ÷ 2 = 65) and the add again (25 + 90 = 115).
  assert.ok(L15.quiz[0].choices.includes((80 + 50) + '%') && L15.quiz[0].choices.includes((80 + 50) / 2 + '%'));
  assert.ok(L15.quiz[1].choices.includes((25 + 90) + '%'));
  assert.equal(L15.quiz[0].why, '80% × 50% = 40%. Multiply; don\'t add or average.');
  assert.equal(L15.quiz[1].why, '25% × 90% = 22.5%. Every leg under 100% shrinks the chance.');
});

// ---- Lesson 16 numbers ----
test('lesson 16: pull together 24% vs real 40%; pull apart 16% vs real 0%; answers 1, 2, 0', () => {
  const aWins = 0.60, aBy7 = 0.40, bWins = 1 - aWins; // ties ignored
  close(bWins, 0.40);
  // "A by 7+" and "A wins": every 7+ win is a win, so both hit exactly when the 7+ leg hits.
  assert.equal(Math.round(aBy7 * aWins * 100), 24);
  const together = Math.min(aBy7, aWins); // P(A by 7+ AND A wins) = P(A by 7+), since one is inside the other
  assert.equal(Math.round(together * 100), 40);
  // "A by 7+" and "B wins": can't both happen.
  assert.equal(Math.round(aBy7 * bWins * 100), 16);
  const apart = 0;
  assert.ok(together > aBy7 * aWins && apart < aBy7 * bWins, 'one pulls the real chance up, the other down');
  const t = text(L16);
  ['40% × 60% = 24%', 'the real chance is 40%, not 24%', '"Team B wins" (40%)', '40% × 40% = 16%', 'Real chance: 0%', 'wins 60% of the time', 'by 7+ points 40% of the time']
    .forEach((s) => assert.ok(t.includes(s), 'lesson 16 says ' + s));
  // Quiz.
  assert.deepEqual(L16.quiz.map((q) => q.answer), [1, 2, 0]);
  assert.match(right(L16, 0), /^40%/); assert.ok(L16.quiz[0].choices.includes('24%'), 'the multiply trap is offered');
  assert.match(right(L16, 1), /^0%/);
  assert.match(right(L16, 2), /^The simple math is off, and the book prices the combo itself/);
  // No other percentages than the made-up 60 / 40 / 24 / 16 / 0 (plus quiz distractors 25, 50, 100).
  const pcts = new Set((t.match(/\d+%/g) || []));
  pcts.forEach((x) => assert.ok(['60%', '40%', '24%', '16%', '0%', '25%', '50%', '100%'].includes(x), 'unexpected number ' + x));
});

// ---- Wording ----
test('E15 wording: no promise words (incl. block/clock/unlock/locked), no real teams, no sportsbook, nothing from data/slips, made-up labels', () => {
  // The substring check itself catches the near-misses the spec names.
  ['block', 'clock', 'unlock', 'locked', 'Lock'].forEach((w) => assert.match(w, PROMISE, w));
  const full = Object.values(teams.TEAMS).map((t) => t[0]);
  const nick = full.map((n) => n.split(' ').pop());
  const slip = JSON.parse(fs.readFileSync(path.join(__dirname, '../../data/slips/team-2026-w13.json'), 'utf8'));
  NEW.forEach((l) => {
    const json = JSON.stringify(l);
    assert.doesNotMatch(json, PROMISE, l.id);
    assert.equal(plain.bannedIn(json), null, l.id);
    assert.doesNotMatch(json, BOOKS, l.id + ': no named sportsbook');
    assert.doesNotMatch(json, /<[a-z/]/i, l.id + ': no HTML');
    full.concat(nick).forEach((n) => assert.ok(!new RegExp('\\b' + n + '\\b').test(json), l.id + ' mentions ' + n));
    // Q3 default: nothing from the real practice parlay.
    slip.legs.forEach((g) => {
      assert.ok(!json.includes(String(g.price).replace('-', '−')) && !json.includes(String(g.price)), l.id + ': slip price ' + g.price);
      assert.ok(!json.includes(g.label), l.id + ': slip label');
    });
    assert.doesNotMatch(json, /week[- ]13|296\.53|25\.2%|22\.57|22\.6%|Our Slip/i, l.id + ': no real practice-parlay numbers');
    // Every chance is labeled made-up or "say".
    assert.match(l.example.title, /^Made-up/); assert.match(l.example.title, /\bSay\b/);
    l.quiz.forEach((q, i) => { if (/\d/.test(q.q)) assert.match(q.q, /made-up/i, l.id + ' quiz ' + (i + 1) + ': numbers labeled made-up'); });
    // Teams are Team A … Team F only.
    (json.match(/Team [A-Z]\b/g) || []).forEach((x) => assert.match(x, /^Team [A-F]$/, l.id));
  });
  assert.match(L15.explain[4], /made up; real ones are estimates that can be wrong/);
  assert.match(L16.explain[4], /isn't a loophole/);
  assert.match(L16.example.lines[3], /can't tell by how much, or whether the book's price is fair/);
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
const fits = (page) => page.evaluate(() => document.documentElement.scrollWidth <= 390);

test('browser: 18 rows; 15–16 read "Why parlays are hard · 3 min" and "Same-game and correlated legs · 3 min", no chip or heading', { skip }, async () => {
  const browser = await playwright.chromium.launch();
  try {
    const { page, errors, outside } = await open(browser, FILE_URL);
    const rows = page.locator('.lesson-row[data-lesson-open]');
    assert.equal(await rows.count(), 22);
    assert.deepEqual(await rows.evaluateAll((els) => els.map((e) => e.getAttribute('data-lesson-open'))), LESSONS.map((l) => l.id));
    assert.match(await page.locator('[data-lesson-open="parlay-chances"]').innerText(), /Why parlays are hard[\s\S]*3\s*min[\s\S]*Not started$/);
    assert.match(await page.locator('[data-lesson-open="correlated-legs"]').innerText(), /Same-game and correlated legs[\s\S]*3\s*min[\s\S]*Not started$/);
    assert.equal(await page.locator('.lesson-row .chip-video').count(), 9, 'still 9 video chips');
    for (const l of NEW) assert.equal(await page.locator('[data-lesson-open="' + l.id + '"] .chip-video').count(), 0, l.id);
    assert.doesNotMatch(await page.textContent('#main'), /Advanced/);
    assert.equal(await rows.evaluateAll((els) => new Set(els.map((e) => e.closest('ul, ol'))).size), 1, 'all rows in one list');
    assert.ok(await fits(page));
    assert.match(await page.locator('.rg-footer').innerText(), /1-800-GAMBLER/);
    assert.deepEqual(outside.filter((h) => !ALLOWED_HOSTS.includes(h)), []);
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});

test('browser: Next lesson goes 14 → 15 → 16 → 17 (E14a); numbers shown; fits 390', { skip }, async () => {
  const browser = await playwright.chromium.launch();
  try {
    const { page, errors, outside } = await open(browser, FILE_URL);
    await page.click('[data-lesson-open="reading-line-moves"]');
    await page.click('[data-lesson-next="parlay-chances"]');
    assert.match(await page.textContent('.lesson-progress'), /Lesson 15 of 22/);
    const m15 = await page.textContent('#main');
    ['22.25%', '$300.91', '24.9%', '2.7 points short', '$10.80'].forEach((s) => assert.ok(m15.includes(s), 'lesson 15 shows ' + s));
    assert.equal(await page.locator('.lesson-video').count(), 0, 'no video');
    assert.equal(await page.locator('#ev-tool').count(), 0, 'no EV calculator');
    assert.equal(await page.locator('#ladder-tool').count(), 1, 'the E15b "Add a leg" card');
    assert.ok(await fits(page), 'lesson 15 fits 390 wide');
    await page.click('[data-lesson-next="correlated-legs"]');
    assert.match(await page.textContent('.lesson-progress'), /Lesson 16 of 22/);
    assert.match(await page.textContent('#main'), /Same-game and correlated legs/);
    assert.equal(await page.locator('[data-lesson-next="prop-averages"]').count(), 1, 'E14a: lesson 16 leads on to lesson 17');
    await page.click('[data-lesson-done]');
    assert.doesNotMatch(await page.textContent('#lesson-end'), /every lesson/, 'E14a/E14b: end-of-course note moved to the last lesson');
    assert.ok(await fits(page), 'lesson 16 fits 390 wide');
    assert.match(await page.locator('.rg-footer').innerText(), /1-800-GAMBLER/);
    assert.deepEqual(outside.filter((h) => !ALLOWED_HOSTS.includes(h)), []);
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});

test('browser (served on 127.0.0.1): quiz 2 of 3 + Done saved for 15 and 16 and kept after reload; other lessons and myths untouched', { skip }, async () => {
  const browser = await playwright.chromium.launch();
  try {
    const before = { lessons: { moneyline: { done: true }, 'reading-line-moves': { done: true, quiz: { best: 3, total: 3 } } }, myths: { favorites: 'false' } };
    const { page, errors, outside } = await open(browser, server.urlFor(FILE_URL), (seed) => {
      try {
        localStorage.setItem('bl-age-ok', 'yes');
        if (!sessionStorage.getItem('seeded')) { localStorage.setItem('bl.learn.v1', seed); sessionStorage.setItem('seeded', '1'); } // first load only
      } catch (e) { /* none */ }
    }, JSON.stringify(before));
    for (const l of NEW.slice().reverse()) { // lesson 16 first, as in acceptance check 4
      await page.click('[data-lesson-open="' + l.id + '"]');
      const picks = l.quiz.map((q, i) => (i === 0 ? (q.answer + 1) % 3 : q.answer));
      for (const p of picks) { await page.click('[data-quiz-pick="' + p + '"]'); await page.click('[data-quiz-next]'); }
      assert.match(await page.textContent('#quiz-score'), /You got 2 of 3\./, l.id);
      await page.click('[data-lesson-done]');
      await page.click('#lesson-end [data-lesson-back]');
    }
    await page.reload();
    await page.click('.seg[data-tab="start"]');
    const saved = JSON.parse(await page.evaluate((k) => localStorage.getItem(k), KEY));
    NEW.forEach((l) => assert.deepEqual(saved.lessons[l.id], { done: true, quiz: { best: 2, total: 3 } }, l.id));
    assert.deepEqual(saved.lessons.moneyline, before.lessons.moneyline);
    assert.deepEqual(saved.lessons['reading-line-moves'], before.lessons['reading-line-moves']);
    assert.deepEqual(saved.myths, before.myths);
    for (const l of NEW) assert.equal(await page.locator('[data-lesson-open="' + l.id + '"] .lesson-status').innerText(), 'Done · quiz 2/3', l.id);
    assert.match(await page.textContent('.course-head'), /Done so far: 4 of 22/);
    assert.deepEqual(outside.filter((h) => !ALLOWED_HOSTS.includes(h)), []);
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});

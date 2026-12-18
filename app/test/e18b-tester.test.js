// E18b tester checks (Tess, 2026-12-18): lessons 25 "What would change your mind?" and 26 "A range, not one number".
// Adds to handicapping-lessons.test.js: hand math without odds.js, rendered text, double taps, a brand-new user,
// broken saved data, keyboard glossary taps, quiz feedback fitting at 320px, blocked-storage wording.
// Spec: docs/specs/e18-handicapping-classroom.md (E18b). Made-up data only; no network.
// Run: node --test
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { LESSONS } = require('../src/lessons.js');
const glossary = require('../src/glossary.js');
const V = require('../src/lesson-view.js');
const { FILE_URL } = require('./fixture-app.js');
const { startServer } = require('./serve.js');

let playwright = null;
try { playwright = require('playwright'); } catch (e) { playwright = null; }
const skip = playwright ? false : 'playwright not available';
const KEY = 'bl.learn.v1';
const L25 = LESSONS[24];
const L26 = LESSONS[25];
const text = (l) => [l.title, l.rule].concat(l.explain, l.example.title, l.example.lines, l.quiz.flatMap((q) => [q.q].concat(q.choices, q.why))).join(' ');
const r1 = (x) => (Math.round(x * 10) / 10).toFixed(1);
const plusBE = (p) => 100 / (p + 100) * 100; // plain hand formulas, not odds.js
const minusBE = (p) => p / (p + 100) * 100;
const avg = (pct, plus) => pct / 100 * plus - (1 - pct / 100) * 100;
const money = (x) => (x < 0 ? '−' : '+') + '$' + Math.abs(x).toFixed(2);

// ---- Data / math ----
test('E18b positions: 25 and 26 are the last two lessons, in order', () => {
  assert.equal(LESSONS.length, 26);
  assert.equal(L25.id, 'change-your-mind'); assert.equal(L26.id, 'estimate-range');
  assert.equal(L25.minutes, 3); assert.equal(L26.minutes, 3);
});

test('acceptance 3 by hand: 58/42, 41.7%, gaps 1.5 and 0.3, −$11.20/+$0.80/+$12.80, 53–63 and 63.6%, all shown in the text', () => {
  const t25 = text(L25), t26 = text(L26);
  // Lesson 25
  assert.equal(r1(plusBE(130)), '43.5'); assert.ok(t25.includes('needs 43.5%'));
  assert.equal(r1(45 - plusBE(130)), '1.5');
  assert.equal(55 + 3, 58); assert.equal(100 - 58, 42); assert.ok(t25.includes('55 + 3 = 58%, so Team B is 42%'));
  assert.equal(r1(plusBE(140)), '41.7'); assert.ok(t25.includes('100 ÷ 240 = 41.7%'));
  assert.equal(r1(42 - plusBE(140)), '0.3'); assert.ok(t25.includes('gap of 1.5 points is now 0.3'));
  assert.ok(t25.includes('12 points less') && L25.quiz[1].choices[L25.quiz[1].answer] === String(55 - 12) + '%');
  assert.ok(L25.quiz[1].choices.includes((55 + 12) + '%'), 'mix-up 67 offered as wrong answer');
  // Lesson 26
  const be = plusBE(140);
  assert.ok(be > 37 && be < 47, 'break-even inside 37–47');
  const want = [[37, '−$11.20'], [42, '+$0.80'], [47, '+$12.80']];
  want.forEach(([p, s]) => { assert.equal(money(avg(p, 140)), s); assert.ok(t26.includes(s + ' at ' + p + '%'), s); });
  assert.equal(100 - 47, 53); assert.equal(100 - 37, 63); assert.ok(t26.includes('53–63%'));
  assert.equal(r1(minusBE(175)), '63.6'); assert.ok(minusBE(175) > 63, 'Team A break-even above the whole range');
  assert.ok(t26.includes('175 ÷ 275 = 63.6%'));
  // Quiz numbers in lesson 26
  assert.equal(r1(minusBE(110)), '52.4'); assert.ok(52.4 > 48 && 52.4 < 56);
  assert.equal(r1(plusBE(120)), '45.5'); assert.ok(45.5 < 50);
  // Team A side of the range is consistent with Team B side (100 − x)
  assert.equal(100 - 42, 58);
});

test('acceptance 4: lesson 26 says the range is your own guess and neither answer says who wins; no tip to bet', () => {
  const t = text(L26);
  assert.match(t, /This range is your own guess/);
  assert.match(t, /Neither answer says who wins/);
  [L25, L26].forEach((l) => {
    const wrong = l.quiz.flatMap((q) => q.choices.filter((c, i) => i !== q.answer));
    const said = text(l).split(/(?<=[.?!])\s+/).filter((s) => !wrong.some((w) => s.includes(w)));
    said.forEach((s) => assert.doesNotMatch(s, /\b(bet (on )?team|take team|you should bet|will win|proven edge|lock|guarantee)/i, l.id + ': ' + s));
  });
});

test('rendered HTML: quotes, ÷, −, ? and & survive escaping; lesson numbers and Next/end note right', () => {
  const h25 = V.lessonHtml(L25, { done: false }), h26 = V.lessonHtml(L26, { done: false });
  assert.ok(h26.includes('&quot;<span class="num">55%</span>&quot; really means'), 'quoted 55% shown, escaped');
  assert.doesNotMatch(h25 + h26, /\[\[|\]\]/, 'no raw glossary brackets');
  assert.match(h25, /data-lesson-next="estimate-range"/);
  assert.doesNotMatch(h26, /data-lesson-next/);
  assert.match(h26, /That's every lesson/);
  assert.doesNotMatch(h25, /That's every lesson/);
  const h24 = V.lessonHtml(LESSONS[23], { done: false });
  assert.match(h24, /data-lesson-next="change-your-mind"/); assert.doesNotMatch(h24, /That's every lesson/);
  // Done state, saving and not saving
  assert.match(V.lessonHtml(L26, { done: true }), /Saved on this device/);
  assert.match(V.lessonHtml(L26, { done: true, saved: false }), /isn't saving/);
  ['odds', 'break-even'].forEach((k) => assert.ok(glossary.TERMS[k], k));
});

// ---- Browser ----
let server;
test.before(async () => { server = await startServer(); });
test.after(async () => { if (server) await server.close(); });
async function open(browser, width, init, arg, url) {
  const context = await browser.newContext({ viewport: { width, height: 800 } });
  const outside = [];
  await context.route('**/*', (r) => { const u = r.request().url(); if (u.startsWith('file:') || server.isOwn(u)) return r.continue(); outside.push(u); return r.abort(); });
  if (init) await context.addInitScript(init, arg);
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(url || FILE_URL);
  if (await page.locator('#age-yes').isVisible().catch(() => false)) await page.click('#age-yes');
  await page.click('.seg[data-tab="start"]');
  return { page, errors, outside, context };
}
const fits = (page) => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);

test('browser 320px, brand-new user: age gate, 24 → 25 → 26 by Next, double-tap Next does not skip, Back to list, quiz feedback fits', { skip }, async () => {
  const browser = await playwright.chromium.launch();
  try {
    const { page, errors } = await open(browser, 320, null);
    assert.match(await page.textContent('.course-head'), /Done so far: 0 of 26/);
    await page.click('[data-lesson-open="estimate-vs-price"]');
    await page.dblclick('[data-lesson-next="change-your-mind"]');
    assert.match(await page.textContent('.lesson-progress'), /Lesson 25 of 26/, 'double tap on Next lands on 25, not 26');
    assert.ok(await fits(page));
    await page.click('[data-lesson-next="estimate-range"]');
    assert.match(await page.textContent('.lesson-progress'), /Lesson 26 of 26/);
    assert.equal(await page.locator('[data-lesson-next]').count(), 0);
    assert.match(await page.textContent('#lesson-end'), /That's every lesson\. Nice work\./);
    // Wrong answer on every question: longest feedback text, still fits.
    for (const q of L26.quiz) {
      await page.click('[data-quiz-pick="' + ((q.answer + 1) % 3) + '"]');
      assert.match(await page.textContent('#quiz-feedback'), /Not quite\./);
      assert.ok(await fits(page), '320 with feedback');
      await page.click('[data-quiz-next]');
    }
    assert.match(await page.textContent('#quiz-score'), /You got 0 of 3\./);
    assert.ok(await fits(page));
    assert.match(await page.locator('.rg-footer').innerText(), /1-800-GAMBLER/);
    await page.click('#lesson-end [data-lesson-back]');
    assert.equal(await page.locator('.lesson-row').count(), 26);
    assert.equal(await page.locator('[data-lesson-open="estimate-range"] .lesson-status').innerText(), 'Quiz 0/3', 'quiz alone does not mark Done');
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});

test('browser 390px: double-tap Mark as done on 25 saves once; quiz retake keeps best score; reload keeps it', { skip }, async () => {
  const browser = await playwright.chromium.launch();
  try {
    const { page, errors } = await open(browser, 390, () => { try { localStorage.setItem('bl-age-ok', 'yes'); } catch (e) { /* none */ } }, null, server.urlFor(FILE_URL));
    await page.click('[data-lesson-open="change-your-mind"]');
    await page.dblclick('[data-lesson-done]');
    assert.match(await page.textContent('#lesson-end'), /Done\. Saved on this device/);
    await page.click('[data-lesson-next="estimate-range"]');
    for (const q of L26.quiz) { await page.click('[data-quiz-pick="' + q.answer + '"]'); await page.click('[data-quiz-next]'); }
    assert.match(await page.textContent('#quiz-score'), /You got 3 of 3\./);
    await page.click('[data-quiz-again]');
    for (const q of L26.quiz) { await page.click('[data-quiz-pick="' + ((q.answer + 1) % 3) + '"]'); await page.click('[data-quiz-next]'); }
    await page.click('[data-lesson-done]');
    await page.reload();
    await page.click('.seg[data-tab="start"]');
    const saved = JSON.parse(await page.evaluate((k) => localStorage.getItem(k), KEY));
    assert.deepEqual(saved.lessons['change-your-mind'], { done: true });
    assert.equal(saved.lessons['estimate-range'].done, true);
    assert.equal(saved.lessons['estimate-range'].quiz.best, 3, 'best score kept after a worse retake');
    assert.equal(Object.keys(saved.lessons).length, 2);
    assert.match(await page.locator('[data-lesson-open="estimate-range"] .lesson-status').innerText(), /^Done · quiz 3\/3$/);
    assert.match(await page.textContent('.course-head'), /Done so far: 2 of 26/);
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});

test('browser: broken saved data (not JSON) does not stop 25 and 26 from opening and saving', { skip }, async () => {
  const browser = await playwright.chromium.launch();
  try {
    const { page, errors } = await open(browser, 390, () => {
      try { localStorage.setItem('bl-age-ok', 'yes'); if (!sessionStorage.getItem('s')) { localStorage.setItem('bl.learn.v1', '{not json'); sessionStorage.setItem('s', '1'); } } catch (e) { /* none */ }
    }, null, server.urlFor(FILE_URL));
    assert.equal(await page.locator('.lesson-row').count(), 26);
    await page.click('[data-lesson-open="estimate-range"]');
    await page.click('[data-lesson-done]');
    await page.reload();
    await page.click('.seg[data-tab="start"]');
    assert.equal(await page.locator('[data-lesson-open="estimate-range"] .lesson-status').innerText(), 'Done');
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});

test('browser: storage blocked shows the "isn\'t saving" note on 25 and 26; nothing thrown', { skip }, async () => {
  const browser = await playwright.chromium.launch();
  try {
    const { page, errors } = await open(browser, 320, () => {
      try { Object.defineProperty(window, 'localStorage', { get: () => { throw new Error('blocked'); } }); } catch (e) { /* none */ }
    });
    for (const id of ['change-your-mind', 'estimate-range']) {
      await page.click('[data-lesson-open="' + id + '"]');
      await page.click('[data-lesson-done]');
      assert.match(await page.textContent('#lesson-end'), /isn't saving/);
      assert.ok(await fits(page));
      await page.click('#lesson-end [data-lesson-back]');
    }
    assert.match(await page.textContent('.course-head'), /Done so far: 2 of 26/);
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});

test('browser: glossary words by keyboard (Enter) open Odds and Break-even sheets at 320px; no outside requests', { skip }, async () => {
  const browser = await playwright.chromium.launch();
  try {
    const { page, errors, outside } = await open(browser, 320, () => { try { localStorage.setItem('bl-age-ok', 'yes'); } catch (e) { /* none */ } });
    for (const [id, keys] of [['change-your-mind', ['odds', 'break-even']], ['estimate-range', ['break-even']]]) {
      await page.click('[data-lesson-open="' + id + '"]');
      for (const k of keys) {
        const term = page.locator('.lesson-explain .term[data-term="' + k + '"]');
        assert.equal(await term.count(), 1, id + ' ' + k);
        await term.focus();
        await page.keyboard.press('Enter');
        assert.ok((await page.locator('#sheet').innerText()).includes(glossary.TERMS[k].term), k);
        assert.ok(await fits(page), 'sheet fits 320');
        await page.keyboard.press('Escape');
        await page.mouse.move(0, 0);
        if (await page.locator('#tooltip').isVisible()) await page.keyboard.press('Escape');
      }
      await page.click('#lesson-end [data-lesson-back]');
    }
    assert.deepEqual(outside.filter((u) => !/open-meteo|espn/.test(u)), []);
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});

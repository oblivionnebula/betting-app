// E24 Tester checks in a real browser: Quick quiz edge cases (double taps, keyboard only, narrow phones,
// Mark as done without the quiz, lesson 10's EV tool, best-score rules, old saves, other keys in bl.learn.v1,
// storage that throws on save). Reload checks use the shared local test server (serve.js, 127.0.0.1) instead of
// file://, because file:// reloads are flaky in headless Chromium (BOARD T18).
// Run: node --test
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { LESSONS } = require('../src/lessons.js');
const { FILE_URL } = require('./fixture-app.js');
const { startServer } = require('./serve.js');

let playwright = null;
try { playwright = require('playwright'); } catch (e) { playwright = null; }
const skip = playwright ? false : 'playwright not available';
const L1 = LESSONS[0];
const KEY = 'bl.learn.v1';

async function open(browser, url, opts) {
  opts = opts || {};
  const context = await browser.newContext({ viewport: { width: opts.width || 390, height: 844 } });
  await context.route('**/*', (r) => { const u = r.request().url(); return (u.startsWith('file:') || server.isOwn(u)) ? r.continue() : r.abort(); });
  await context.addInitScript(opts.init || (() => { try { localStorage.setItem('bl-age-ok', 'yes'); } catch (e) { /* none */ } }));
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(url);
  if (await page.locator('#age-yes').isVisible().catch(() => false)) await page.click('#age-yes');
  await page.click('.seg[data-tab="start"]');
  return { context, page, errors };
}
const saved = (page) => page.evaluate((k) => JSON.parse(localStorage.getItem(k)), KEY);
async function finishQuiz(page, lesson, picks) {
  for (let i = 0; i < lesson.quiz.length; i++) { await page.click('[data-quiz-pick="' + picks[i] + '"]'); await page.click('[data-quiz-next]'); }
}
const rights = (l) => l.quiz.map((q) => q.answer);
const wrongs = (l) => l.quiz.map((q) => (q.answer + 1) % 3);

let server;
test.before(async () => { server = await startServer(); });
test.after(async () => { if (server) await server.close(); });

test('browser: double-clicking a choice records one answer; keyboard-only quiz works; no sideways scroll at 390 and 320', { skip }, async () => {
  const browser = await playwright.chromium.launch();
  try {
    for (const width of [390, 320]) {
      const { page, errors } = await open(browser, FILE_URL, { width });
      await page.click('[data-lesson-open="expected-value"]');
      await page.dblclick('[data-quiz-pick="0"]');
      assert.equal(await page.locator('.quiz-choice:disabled').count(), 3);
      assert.equal(await page.locator('.quiz-choice.is-wrong').count(), 1, 'one answer recorded');
      const noScroll = () => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);
      assert.ok(await noScroll(), width + ': feedback fits');
      await page.click('[data-quiz-next]');
      // keyboard only: Space/Enter on focused buttons
      assert.equal(await page.evaluate(() => document.activeElement.getAttribute('data-quiz-pick')), '0');
      await page.keyboard.press('Tab'); await page.keyboard.press('Tab');
      await page.keyboard.press('Space'); // choice 3 (index 2) = right for EV q2
      assert.match(await page.textContent('#quiz-feedback'), /^Right\./);
      await page.keyboard.press('Enter');
      await page.keyboard.press('Enter'); // focus is on choice 0 = right for EV q3
      await page.keyboard.press('Enter'); // See my score
      assert.match(await page.textContent('#quiz-score'), /You got 2 of 3\./);
      assert.ok(await noScroll(), width + ': score fits');
      // EV tool on the same lesson still works after the quiz
      await page.fill('#ev-odds', '-110'); await page.fill('#ev-pct', '55');
      assert.match(await page.textContent('#ev-out'), /\+\$5\.00/);
      await page.click('#lesson-end [data-lesson-back]');
      assert.ok(await noScroll(), width + ': list fits');
      assert.match(await page.locator('[data-lesson-open="expected-value"] .lesson-status').innerText(), /^Quiz 2\/3$/);
      assert.deepEqual(errors, []);
      await page.context().close();
    }
  } finally { await browser.close(); }
});

test('browser: Mark as done without the quiz, quiz after Done keeps Done; video lesson unaffected', { skip }, async () => {
  const browser = await playwright.chromium.launch();
  try {
    const { page, errors } = await open(browser, FILE_URL);
    const l5 = LESSONS[4];
    await page.click('[data-lesson-open="parlays"]');
    assert.equal(await page.locator('.lesson-video video').count(), 1);
    await page.click('[data-lesson-done]');
    assert.deepEqual((await saved(page)).lessons.parlays, { done: true });
    await finishQuiz(page, l5, wrongs(l5));
    assert.deepEqual((await saved(page)).lessons.parlays, { done: true, quiz: { best: 0, total: 3 } });
    assert.match(await page.textContent('#lesson-end'), /^Done\./, 'still Done after a 0/3 quiz');
    await page.click('#lesson-end [data-lesson-back]');
    assert.equal(await page.locator('[data-lesson-open="parlays"] .lesson-status').innerText(), 'Done · quiz 0/3');
    assert.match(await page.textContent('.course-head'), /Done so far: 1 of 12/);
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});

test('browser: best score only goes up (a lower score keeps it); Try again resets the questions', { skip }, async () => {
  const browser = await playwright.chromium.launch();
  try {
    const { page, errors } = await open(browser, FILE_URL);
    await page.click('[data-lesson-open="american-odds"]');
    const mix = rights(L1).map((r, i) => (i === 0 ? (r + 1) % 3 : r)); // 2 of 3
    await finishQuiz(page, L1, mix);
    assert.deepEqual((await saved(page)).lessons['american-odds'].quiz, { best: 2, total: 3 });
    await page.click('[data-quiz-again]');
    assert.match(await page.textContent('#lesson-quiz'), /Question 1 of 3/);
    assert.equal(await page.locator('.quiz-choice:disabled').count(), 0);
    await finishQuiz(page, L1, wrongs(L1));
    assert.match(await page.textContent('#quiz-score'), /You got 0 of 3/);
    assert.deepEqual((await saved(page)).lessons['american-odds'].quiz, { best: 2, total: 3 }, 'lower kept best');
    await page.click('[data-quiz-again]');
    await finishQuiz(page, L1, rights(L1));
    assert.deepEqual((await saved(page)).lessons['american-odds'].quiz, { best: 3, total: 3 });
    assert.match(await page.textContent('.quiz-note'), /Your best: 3 of 3/);
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});

test('browser: old {done,best,total} save shows Done; a "myths" key survives quiz saves; setItem throwing still scores', { skip }, async () => {
  const browser = await playwright.chromium.launch();
  try {
    let { page, errors, context } = await open(browser, FILE_URL, { init: () => {
      localStorage.setItem('bl-age-ok', 'yes');
      if (!localStorage.getItem('bl.learn.v1')) localStorage.setItem('bl.learn.v1', JSON.stringify({ lessons: { moneyline: { done: true, best: 3, total: 4 } }, myths: { favorites: 'false' }, extra: 1 }));
    } });
    assert.equal(await page.locator('[data-lesson-open="moneyline"] .lesson-status').innerText(), 'Done');
    await page.click('[data-lesson-open="props"]');
    await finishQuiz(page, LESSONS[3], rights(LESSONS[3]));
    let s = await saved(page);
    assert.deepEqual(s.myths, { favorites: 'false' });
    assert.equal(s.extra, 1);
    assert.deepEqual(s.lessons, { moneyline: { done: true }, props: { quiz: { best: 3, total: 3 } } });
    assert.deepEqual(errors, []);
    await context.close();

    // getItem works but every save throws (e.g. storage full)
    ({ page, errors, context } = await open(browser, FILE_URL, { init: () => {
      localStorage.setItem('bl-age-ok', 'yes');
      Storage.prototype.setItem = function () { throw new Error('QuotaExceededError'); };
    } }));
    await page.click('[data-lesson-open="american-odds"]');
    await finishQuiz(page, L1, rights(L1));
    assert.match(await page.textContent('#lesson-quiz'), /You got 3 of 3\.[\s\S]*isn't saving/);
    await page.click('[data-lesson-done]');
    assert.match(await page.textContent('#lesson-end'), /isn't saving/);
    await page.click('#lesson-end [data-lesson-back]');
    assert.equal(await page.locator('[data-lesson-open="american-odds"] .lesson-status').innerText(), 'Done · quiz 3/3');
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});

test('browser (served on 127.0.0.1): quiz best and Done survive a real reload', { skip }, async () => {
  const url = server.urlFor(FILE_URL);
  const browser = await playwright.chromium.launch();
  try {
    const { page, errors } = await open(browser, url);
    await page.click('[data-lesson-open="american-odds"]');
    await finishQuiz(page, L1, rights(L1).map((r, i) => (i === 2 ? (r + 1) % 3 : r)));
    await page.click('#lesson-end [data-lesson-back]');
    await page.click('[data-lesson-open="moneyline"]');
    await page.click('[data-lesson-done]');
    for (let i = 0; i < 3; i++) {
      await page.reload();
      await page.click('.seg[data-tab="start"]');
      assert.equal(await page.locator('[data-lesson-open="american-odds"] .lesson-status').innerText(), 'Quiz 2/3', 'reload ' + i);
      assert.equal(await page.locator('[data-lesson-open="moneyline"] .lesson-status').innerText(), 'Done', 'reload ' + i);
    }
    await page.click('[data-lesson-open="american-odds"]');
    assert.match(await page.textContent('.quiz-note'), /Your best: 2 of 3/);
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});

// Bug found 2026-12-03 (E24 test), fixed: a double-click / quick double tap on "Next question" or "Try again" used to land
// its second click on a choice of the freshly drawn question and answer it for the user (and on "See my score" it could hit
// Next lesson). lesson-view.js now ignores the 2nd click (event.detail > 1) on quiz and lesson-end buttons.
test('browser: double-clicking Next question / Try again never answers the next question by itself', { skip }, async () => {
  const browser = await playwright.chromium.launch();
  const problems = [];
  try {
    for (let off = -250; off <= 250; off += 50) {
      const { page, context } = await open(browser, FILE_URL);
      await page.click('[data-lesson-open="american-odds"]');
      await page.click('[data-quiz-pick="' + L1.quiz[0].answer + '"]');
      await page.locator('[data-quiz-next]').evaluate((e) => e.scrollIntoView({ block: 'center' }));
      await page.mouse.wheel(0, off); await page.waitForTimeout(60);
      const r = await page.locator('[data-quiz-next]').boundingBox();
      if (r && r.y > 60 && r.y < 780) {
        await page.mouse.dblclick(r.x + r.width / 2, r.y + r.height / 2);
        if (await page.locator('.quiz-choice:disabled').count()) problems.push('Next question, scroll ' + off);
      }
      // The same double-click on "See my score", "Try again" and "Mark as done", each with the button at this scroll spot.
      async function dbl(sel) {
        await page.locator(sel).evaluate((e) => e.scrollIntoView({ block: 'center' }));
        await page.mouse.wheel(0, off); await page.waitForTimeout(60);
        const b = await page.locator(sel).boundingBox();
        if (!b || b.y < 60 || b.y > 780) return false;
        await page.mouse.dblclick(b.x + b.width / 2, b.y + b.height / 2);
        return true;
      }
      // Walk on (one click at a time) until the last question is answered and "See my score" shows.
      while (!/See my score/.test((await page.locator('[data-quiz-next]').count()) ? await page.textContent('[data-quiz-next]') : '')) {
        if (await page.locator('[data-quiz-next]').count()) { await page.click('[data-quiz-next]'); continue; }
        const n = Number(/Question (\d) of/.exec(await page.textContent('.quiz-count'))[1]);
        await page.click('[data-quiz-pick="' + L1.quiz[n - 1].answer + '"]');
      }
      if (await dbl('[data-quiz-next]')) { // See my score
        if (!/Lesson 1 of/.test(await page.textContent('.lesson-progress'))) problems.push('See my score left the lesson, scroll ' + off);
        if (!(await page.locator('[data-lesson-done]').count())) problems.push('See my score marked Done, scroll ' + off);
      }
      if ((await page.locator('[data-quiz-again]').count()) && (await dbl('[data-quiz-again]')) && await page.locator('.quiz-choice:disabled').count()) problems.push('Try again, scroll ' + off);
      if ((await page.locator('[data-lesson-done]').count()) && (await dbl('[data-lesson-done]')) && !/Lesson 1 of/.test(await page.textContent('.lesson-progress'))) problems.push('Mark as done jumped on, scroll ' + off);
      await context.close();
    }
  } finally { await browser.close(); }
  assert.deepEqual(problems, []);
});

// T23 (Tester 2026-12-03), fixed: a quick double tap on "Back to Betting 101" used to land its 2nd click on a lesson row
// of the list that had just been drawn and open that lesson (or hit "Try the calculator"). Both Back buttons, many scroll spots.
test('browser: double-clicking Back to Betting 101 stays on the list; single click and keyboard still go back', { skip }, async () => {
  const browser = await playwright.chromium.launch();
  const problems = [];
  try {
    const { page, context, errors } = await open(browser, FILE_URL);
    const onList = async () => (await page.locator('.seg[data-tab="start"][aria-current="page"]').count()) === 1 &&
      (await page.locator('.lesson-list').count()) === 1 && (await page.locator('.lesson-progress').count()) === 0;
    async function backToList() {
      await page.click('.tab[data-tab="learn"]'); await page.click('.seg[data-tab="start"]');
      if (await page.locator('.lesson-back').count()) await page.click('.lesson-back');
    }
    for (const sel of ['.lesson-back', '#lesson-end [data-lesson-back]']) {
      for (let off = -250; off <= 250; off += 50) {
        await page.click('[data-lesson-open="moneyline"]');
        await page.locator(sel).evaluate((e) => e.scrollIntoView({ block: 'center' }));
        await page.mouse.wheel(0, off); await page.waitForTimeout(60);
        const b = await page.locator(sel).boundingBox();
        if (!b || b.y < 60 || b.y > 780) { await page.click(sel); continue; }
        await page.mouse.dblclick(b.x + b.width / 2, b.y + b.height / 2);
        if (!(await onList())) { problems.push(sel + ', scroll ' + off); await backToList(); }
      }
    }
    assert.deepEqual((await saved(page)) || {}, {}, 'no progress changed');
    // single click still goes back
    await page.click('[data-lesson-open="moneyline"]');
    await page.click('.lesson-back');
    assert.ok(await onList(), 'single click goes back');
    // keyboard: Enter and Space on the focused Back button
    for (const key of ['Enter', 'Space']) {
      await page.click('[data-lesson-open="moneyline"]');
      await page.focus('#lesson-end [data-lesson-back]');
      await page.keyboard.press(key);
      assert.ok(await onList(), key + ' goes back');
      assert.equal(await page.evaluate(() => document.activeElement.getAttribute('data-lesson-open')), 'moneyline', key + ': focus on the row');
    }
    assert.deepEqual(errors, []);
    await context.close();
  } finally { await browser.close(); }
  assert.deepEqual(problems, []);
});

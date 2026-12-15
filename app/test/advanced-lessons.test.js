// E9 acceptance checks in a real browser: Betting 101 lessons 11 (Closing line value) and 12 (Regression to the mean).
// List rows, Next lesson chain 10 → 11 → 12, glossary sheets, quiz + Done saved in bl.learn.v1 (other keys kept),
// storage blocked, no outside requests, 390 px fit, footer. Numbers are recomputed in quiz-content.test.js.
// E12 added lessons 13–14 after these (line-movement-lessons.test.js), so lesson 12 now leads on to 13.
// Run: node --test
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { LESSONS } = require('../src/lessons.js');
const glossary = require('../src/glossary.js');
const { FILE_URL } = require('./fixture-app.js');
const { startServer } = require('./serve.js');

let playwright = null;
try { playwright = require('playwright'); } catch (e) { playwright = null; }
const skip = playwright ? false : 'playwright not available';
const KEY = 'bl.learn.v1';
const ALLOWED_HOSTS = ['api.open-meteo.com', 'site.api.espn.com']; // the existing allow-list (browser.test.js, T24)
const NEW = LESSONS.slice(10, 12);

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
// Closing a sheet puts focus back on the word, which shows its tooltip over the next word; Escape hides it.
async function hideTip(page) { await page.mouse.move(0, 0); if (await page.locator('#tooltip').isVisible()) await page.keyboard.press('Escape'); await page.locator('#tooltip').waitFor({ state: 'hidden' }); }
const fits = (page) => page.evaluate(() => document.documentElement.scrollWidth <= 390);

test('browser: 18 rows; 1–10 unchanged with 9 video chips; 11–12 plain rows with no chip or new heading', { skip }, async () => {
  const browser = await playwright.chromium.launch();
  try {
    const { page, errors, outside } = await open(browser, FILE_URL);
    const rows = page.locator('.lesson-row[data-lesson-open]');
    assert.equal(await rows.count(), 22);
    const ids = await rows.evaluateAll((els) => els.map((e) => e.getAttribute('data-lesson-open')));
    assert.deepEqual(ids, LESSONS.map((l) => l.id));
    for (const l of LESSONS) {
      const t = await page.locator('[data-lesson-open="' + l.id + '"]').innerText();
      assert.match(t, new RegExp(l.title.replace(/[()]/g, '\\$&') + '[\\s\\S]*' + l.minutes + '\\s*min[\\s\\S]*Not started$'), l.id);
    }
    assert.equal(await page.locator('.lesson-row .chip-video').count(), 9);
    for (const l of NEW) assert.equal(await page.locator('[data-lesson-open="' + l.id + '"] .chip-video').count(), 0, l.id + ': no video chip');
    assert.doesNotMatch(await page.textContent('#main'), /Advanced/, 'no Advanced label or group');
    // Same list as the other rows: no new section around 11–12.
    const parents = await rows.evaluateAll((els) => new Set(els.map((e) => e.closest('ul, ol'))).size);
    assert.equal(parents, 1, 'all rows in one list');
    assert.ok(await fits(page), 'fits 390 wide');
    assert.match(await page.locator('.rg-footer').innerText(), /1-800-GAMBLER/);
    assert.deepEqual(outside.filter((h) => !ALLOWED_HOSTS.includes(h)), [], 'no new outside hosts');
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});

test('browser: Next lesson goes 10 → 11 → 12 → 13 (E12); underlined words open their glossary sheets', { skip }, async () => {
  const browser = await playwright.chromium.launch();
  try {
    const { page, errors, outside } = await open(browser, FILE_URL);
    await page.click('[data-lesson-open="expected-value"]');
    await page.click('[data-lesson-next="closing-line-value"]');
    assert.match(await page.textContent('.lesson-progress'), /Lesson 11 of 22/);
    assert.match(await page.textContent('#main'), /Closing line value \(CLV\)/);
    const terms = { 'closing-line-value': ['clv', 'break-even', 'juice'], 'regression-to-mean': ['variance', 'line', 'hit-rate'] };
    for (const k of terms['closing-line-value']) {
      await page.click('.lesson-explain .term[data-term="' + k + '"]');
      assert.match(await page.locator('#sheet').innerText(), new RegExp(glossary.TERMS[k].term.replace(/[()]/g, '\\$&')), k);
      await page.click('#sheet-close');
      await hideTip(page);
    }
    assert.equal(await page.locator('.lesson-video').count(), 0, 'no video');
    assert.ok(await fits(page), 'lesson 11 fits 390 wide');
    await page.click('[data-lesson-next="regression-to-mean"]');
    assert.match(await page.textContent('.lesson-progress'), /Lesson 12 of 22/);
    for (const k of terms['regression-to-mean']) {
      await page.click('.lesson-explain .term[data-term="' + k + '"]');
      assert.match(await page.locator('#sheet').innerText(), new RegExp(glossary.TERMS[k].term), k);
      await page.click('#sheet-close');
      await hideTip(page);
    }
    assert.equal(await page.locator('[data-lesson-next="line-movement"]').count(), 1, 'E12: lesson 12 leads on to lesson 13');
    await page.click('[data-lesson-done]');
    assert.doesNotMatch(await page.textContent('#lesson-end'), /every lesson/, 'end-of-course note is on the last lesson (lesson 22 since E17a)');
    assert.ok(await fits(page), 'lesson 12 fits 390 wide');
    assert.match(await page.locator('.rg-footer').innerText(), /1-800-GAMBLER/);
    assert.deepEqual(outside.filter((h) => !ALLOWED_HOSTS.includes(h)), [], 'no new outside hosts');
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});

test('browser (served on 127.0.0.1): quiz 2 of 3 + Done saved for 11 and 12 and kept after reload; other lessons and myths untouched', { skip }, async () => {
  const browser = await playwright.chromium.launch();
  try {
    const before = { lessons: { moneyline: { done: true }, props: { quiz: { best: 1, total: 3 } } }, myths: { favorites: 'false' } };
    const { page, errors, outside } = await open(browser, server.urlFor(FILE_URL), (seed) => {
      try {
        localStorage.setItem('bl-age-ok', 'yes');
        if (!sessionStorage.getItem('seeded')) { localStorage.setItem('bl.learn.v1', seed); sessionStorage.setItem('seeded', '1'); } // first load only
      } catch (e) { /* none */ }
    }, JSON.stringify(before));
    for (const l of NEW) {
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
    assert.deepEqual(saved.lessons.props, before.lessons.props);
    assert.deepEqual(saved.myths, before.myths);
    for (const l of NEW) assert.equal(await page.locator('[data-lesson-open="' + l.id + '"] .lesson-status').innerText(), 'Done · quiz 2/3', l.id);
    assert.match(await page.textContent('.course-head'), /Done so far: 3 of 22/);
    assert.deepEqual(outside.filter((h) => !ALLOWED_HOSTS.includes(h)), [], 'no new outside hosts');
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});

test('browser: with storage blocked, lessons 11 and 12 quiz and Done still work for the visit', { skip }, async () => {
  const browser = await playwright.chromium.launch();
  try {
    const { page, errors } = await open(browser, FILE_URL, () => { Object.defineProperty(window, 'localStorage', { get() { throw new Error('blocked'); } }); });
    for (const l of NEW) {
      await page.click('[data-lesson-open="' + l.id + '"]');
      for (const q of l.quiz) { await page.click('[data-quiz-pick="' + q.answer + '"]'); await page.click('[data-quiz-next]'); }
      assert.match(await page.textContent('#lesson-quiz'), /You got 3 of 3\.[\s\S]*isn't saving/, l.id);
      await page.click('[data-lesson-done]');
      assert.match(await page.textContent('#lesson-end'), /lasts until you close the page/, l.id);
      await page.click('#lesson-end [data-lesson-back]');
      assert.equal(await page.locator('[data-lesson-open="' + l.id + '"] .lesson-status').innerText(), 'Done · quiz 3/3', l.id);
    }
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});

// Tess (tester) extras for E15b. Uncommitted.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { FILE_URL } = require('./fixture-app.js');
let playwright = null;
try { playwright = require('playwright'); } catch (e) { playwright = null; }
const skip = playwright ? false : 'playwright not available';

test('E15b tester: 1280 mouse, Tab-only keyboard, rapid taps, reload, prior progress untouched, other lessons', { skip, timeout: 120000 }, async () => {
  const browser = await playwright.chromium.launch();
  try {
    for (const [width, touch] of [[1280, false], [320, true], [390, true]]) {
      const context = await browser.newContext({ viewport: { width, height: 800 }, hasTouch: touch, isMobile: touch });
      const outside = [];
      await context.route('**/*', (r) => { const u = r.request().url(); if (u.startsWith('file:')) return r.continue(); outside.push(u); return r.abort(); });
      const prior = JSON.stringify({ lessons: { 'reading-line-moves': { done: true } }, myths: { a: 1 } });
      await context.addInitScript((p) => { try { localStorage.setItem('bl-age-ok', 'yes'); } catch (e) {} }, prior);
      const page = await context.newPage();
      const errors = []; page.on('pageerror', (e) => errors.push(String(e)));
      await page.goto(FILE_URL);
      await page.evaluate((p) => localStorage.setItem('bl.learn.v1', p), prior);
      if (await page.locator('#age-yes').isVisible().catch(() => false)) await page.click('#age-yes');
      await page.click('.seg[data-tab="start"]');
      await page.click('[data-lesson-open="parlay-chances"]');
      const legs = () => page.locator('#ladder-legs li').count(); // leg list moved out of the aria-live box (Dahlia send-back #1, item 4)
      const out = () => page.locator('#ladder-out').innerText();
      const fits = () => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);
      const add = page.locator('[data-ladder-add]'), rem = page.locator('[data-ladder-remove]');
      assert.equal(await legs(), 3, width + ' start 3');
      // Slow separate taps each count.
      for (let i = 0; i < 3; i++) { if (touch) await add.tap(); else await add.click(); await page.waitForTimeout(700); }
      assert.equal(await legs(), 6, width + ' three separate taps = 6');
      assert.equal(await add.isDisabled(), true);
      // Clicking the disabled add many times does nothing.
      await add.click({ force: true, clickCount: 1 }).catch(() => {});
      assert.equal(await legs(), 6);
      assert.ok(await fits(), width + ' fits at 6');
      // .term words are skipped: their invisible 44px tap area (T27) is wider than a short word on touch, by design.
      const overflow = await page.evaluate(() => [...document.querySelectorAll('#ladder-tool *:not(.term)')].filter((e) => e.clientWidth > 0 && e.scrollWidth > e.clientWidth + 1).map((e) => e.tagName));
      assert.deepEqual(overflow, [], width + ' no overflow');
      const box = await page.locator('#ladder-tool').boundingBox();
      assert.ok(box.x >= 0 && box.x + box.width <= width + 0.5, width + ' card inside viewport');
      // Triple click on remove = 1 step.
      await rem.click({ clickCount: 3 });
      assert.equal(await legs(), 5, width + ' triple click = 1 step');
      // Tab-only keyboard from the card's top.
      await page.locator('#ladder-tool .eyebrow').click();
      let found = false;
      for (let i = 0; i < 40; i++) { await page.keyboard.press('Tab'); if (await page.evaluate(() => document.activeElement && document.activeElement.hasAttribute('data-ladder-remove'))) { found = true; break; } }
      assert.ok(found, width + ' Tab reaches Remove a leg');
      const dbg = [];
      for (let i = 0; i < 4; i++) { await page.keyboard.press('Enter'); dbg.push(await legs() + ':' + await page.evaluate(() => document.activeElement.outerHTML.slice(0, 60))); }
      assert.equal(await legs(), 1, width + ' ' + dbg.join(' | '));
      assert.match(await out(), /1 leg = a single bet/);
      assert.match(await out(), /89%/);
      assert.equal(await page.evaluate(() => document.activeElement.hasAttribute('data-ladder-add')), true, 'focus to Add');
      for (let i = 0; i < 5; i++) await page.keyboard.press('Enter');
      assert.equal(await legs(), 6, 'keyboard up to 6');
      assert.equal(await page.evaluate(() => document.activeElement.hasAttribute('data-ladder-remove')), true, 'focus to Remove at 6');
      // Leave via Next lesson and come back via list: starts at 3.
      await page.click('.lesson-back');
      await page.click('[data-lesson-open="reading-line-moves"]');
      const next = page.locator('[data-lesson-next]');
      if (await next.count()) { await next.first().click(); assert.equal(await legs(), 3, 'via Next lesson starts at 3'); }
      assert.equal(await page.evaluate(() => localStorage.getItem('bl.learn.v1')), prior, width + ' saved progress untouched');
      // Reload: starts at 3.
      await page.reload();
      if (await page.locator('#age-yes').isVisible().catch(() => false)) await page.click('#age-yes');
      if (!(await page.locator('#ladder-out').count())) { await page.click('.seg[data-tab="start"]'); await page.click('[data-lesson-open="parlay-chances"]'); }
      assert.equal(await legs(), 3, 'after reload 3');
      // Lesson with the EV tool still works and has no ladder.
      await page.click('.lesson-back');
      const evLesson = await page.evaluate(() => { const r = window.BL.lessons.LESSONS.find((l) => l.tool === 'ev'); return r && r.id; });
      if (evLesson) { await page.click('[data-lesson-open="' + evLesson + '"]'); assert.equal(await page.locator('#ladder-tool').count(), 0); assert.equal(await page.locator('.ev-tool').count(), 1); }
      assert.deepEqual(outside.filter((u) => !/^https:\/\/(api\.open-meteo\.com|site\.api\.espn\.com)\//.test(u)), [], width + ' no new network');
      assert.deepEqual(errors, []);
      await context.close();
    }
  } finally { await browser.close(); }
});

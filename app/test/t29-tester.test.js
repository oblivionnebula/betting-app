// T29 (Tess, tester): edge cases around the hover box (#tooltip) after the Escape fix.
// Escape with and without a meaning open, real mouse movement, keyboard-only, touch at 320/390,
// hover on every screen with words, and reaching "Tap for more" with a normal mouse movement.
// Fixture data only. Run: node --test
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { buildHtml } = require('../build.js');
const { startServer } = require('./serve.js');

let playwright = null;
try { playwright = require('playwright'); } catch (e) { playwright = null; }
const skip = playwright ? false : 'playwright not available';

let FILE, srv, browser;
async function setup() {
  if (browser) return;
  FILE = path.join(__dirname, '..', '.test-t29t-' + process.pid + '.html');
  fs.writeFileSync(FILE, buildHtml({ dataFile: path.join(__dirname, 'fixtures', 'app-data.json'), ufcDir: path.join(__dirname, 'fixtures', 'ufc') }));
  srv = await startServer();
  browser = await playwright.chromium.launch();
}
test.after(async () => {
  if (browser) await browser.close();
  if (srv) await srv.close();
  if (FILE) { try { fs.unlinkSync(FILE); } catch (e) { /* gone */ } }
});

async function page(opts) {
  await setup();
  const ctx = await browser.newContext(opts);
  await ctx.route('**/*', (r) => (srv.isOwn(r.request().url()) ? r.continue() : r.abort()));
  await ctx.addInitScript(() => { try { localStorage.setItem('bl-age-ok', 'yes'); localStorage.setItem('fts-tip-dismissed', '1'); } catch (e) { /* none */ } });
  const p = await ctx.newPage();
  p.errors = [];
  p.on('pageerror', (e) => p.errors.push(String(e)));
  await p.goto(srv.urlFor(FILE));
  return { ctx, p };
}
const tipShown = (p) => p.evaluate(() => { const b = document.querySelector('#tooltip:not([hidden]) .tip-more'); return b ? b.getAttribute('data-open-term') : null; });
const mid = (loc) => loc.evaluate((e) => { const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, h: r.height }; });
async function openLesson(p) {
  await p.evaluate(() => { window.BL.ui.selectTab('learn'); window.BL.ui.selectTab('start'); });
  await p.click('[data-lesson-open="american-odds"]');
}

test('T29 tester: Escape with only the hover box open, then real mouse movement (1280)', { skip, timeout: 120000 }, async () => {
  const { ctx, p } = await page({ viewport: { width: 1280, height: 800 } });
  await openLesson(p);
  const A = p.locator('.term:visible').first();
  await A.scrollIntoViewIfNeeded();
  const a = await mid(A);
  await p.mouse.move(0, 0);
  await p.mouse.move(a.x, a.y);
  assert.equal(await tipShown(p), await A.getAttribute('data-term'), 'hover shows the box');
  await p.keyboard.press('Escape');
  await p.waitForTimeout(350);
  assert.equal(await tipShown(p), null, 'Escape hides the box and it stays hidden');
  // Moving 1px inside the same word is not a new hover (no mouseover): box stays dismissed (WCAG 1.4.13 "dismissible").
  await p.mouse.move(a.x + 1, a.y);
  assert.equal(await tipShown(p), null, 'wiggle inside the same word keeps it dismissed');
  // Leave the word and come back: the box returns normally.
  await p.mouse.move(a.x, a.y + a.h + 40, { steps: 2 });
  await p.mouse.move(a.x, a.y, { steps: 2 });
  assert.equal(await tipShown(p), await A.getAttribute('data-term'), 'real movement back onto the word shows the box again');
  // Escape twice in a row / with nothing open: no errors.
  await p.keyboard.press('Escape'); await p.keyboard.press('Escape');
  assert.deepEqual(p.errors, []);
  await ctx.close();
});

test('T29 tester: open meaning, Escape, 1px move then another word works on first click (1280)', { skip, timeout: 120000 }, async () => {
  const { ctx, p } = await page({ viewport: { width: 1280, height: 800 } });
  await openLesson(p);
  const terms = p.locator('.term:visible');
  const A = terms.nth(0), B = terms.nth(2);
  await A.scrollIntoViewIfNeeded();
  const a = await mid(A);
  await p.mouse.move(0, 0);
  await p.mouse.move(a.x, a.y);
  await p.mouse.click(a.x, a.y);
  assert.ok(await p.locator('#sheet-backdrop').isVisible());
  await p.keyboard.press('Escape');
  await p.waitForTimeout(350);
  assert.equal(await tipShown(p), null, 'no box after Escape');
  assert.equal(await A.evaluate((e) => document.activeElement === e), true, 'focus back on the word');
  await p.mouse.move(a.x + 1, a.y);
  assert.equal(await tipShown(p), null, '1px wiggle on the same word: still dismissed');
  const b = await mid(B);
  await p.mouse.move(b.x, b.y, { steps: 3 });
  assert.equal(await tipShown(p), await B.getAttribute('data-term'), 'moving to another word shows its box');
  await p.mouse.click(b.x, b.y);
  assert.equal(await p.locator('#sheet-backdrop').isVisible(), true, 'first click on the other word opens it');
  await p.keyboard.press('Escape');
  assert.deepEqual(p.errors, []);
  await ctx.close();
});

test('T29 tester: keyboard only — Tab shows box, Escape hides it, Enter/Escape returns focus without the box', { skip, timeout: 120000 }, async () => {
  const { ctx, p } = await page({ viewport: { width: 1280, height: 800 } });
  await openLesson(p);
  let onTerm = false;
  for (let i = 0; i < 80 && !onTerm; i++) { await p.keyboard.press('Tab'); onTerm = await p.evaluate(() => document.activeElement.matches('.term')); }
  assert.ok(onTerm, 'Tab reaches an underlined word');
  const key = await p.evaluate(() => document.activeElement.getAttribute('data-term'));
  assert.equal(await tipShown(p), key, 'focus shows the box');
  await p.keyboard.press('Escape');
  assert.equal(await tipShown(p), null, 'Escape hides it');
  assert.equal(await p.evaluate(() => document.activeElement.getAttribute('data-term')), key, 'focus stays on the word');
  await p.keyboard.press('Enter');
  assert.equal(await p.locator('#sheet-backdrop').isVisible(), true, 'Enter opens the meaning');
  await p.keyboard.press('Escape');
  await p.waitForTimeout(300);
  assert.equal(await p.locator('#sheet-backdrop').isVisible(), false);
  assert.equal(await p.evaluate(() => document.activeElement.getAttribute('data-term')), key, 'focus returns to the word');
  assert.equal(await tipShown(p), null, 'no box pops back after Escape');
  onTerm = false;
  for (let i = 0; i < 40 && !onTerm; i++) { await p.keyboard.press('Tab'); onTerm = await p.evaluate(() => document.activeElement.matches('.term')); }
  const next = await p.evaluate(() => document.activeElement.getAttribute('data-term'));
  assert.equal(await tipShown(p), next, 'Tab to the next word shows its box again');
  assert.deepEqual(p.errors, []);
  await ctx.close();
});

for (const width of [320, 390]) {
  test('T29 tester: touch at ' + width + 'px — tap opens meaning, no stuck box after close or Escape', { skip, timeout: 120000 }, async () => {
    const { ctx, p } = await page({ viewport: { width, height: 740 }, hasTouch: true, isMobile: true });
    await openLesson(p);
    const T = p.locator('.term:visible').first();
    await T.scrollIntoViewIfNeeded();
    await T.tap();
    assert.equal(await p.locator('#sheet-backdrop').isVisible(), true, 'tap opens the meaning');
    assert.equal(await tipShown(p), null, 'no hover box behind the sheet');
    await p.tap('#sheet-close');
    await p.waitForTimeout(350);
    assert.equal(await tipShown(p), null, 'no box after closing');
    await T.tap();
    await p.keyboard.press('Escape');
    await p.waitForTimeout(350);
    assert.equal(await tipShown(p), null, 'no box after Escape');
    const T2 = p.locator('.term:visible').nth(2);
    await T2.tap();
    assert.equal(await p.locator('#sheet-backdrop').isVisible(), true, 'next word opens on first tap');
    assert.deepEqual(p.errors, []);
    await ctx.close();
  });
}

test('T29 tester: hover still shows the box on every screen with words (1280)', { skip, timeout: 180000 }, async () => {
  const { ctx, p } = await page({ viewport: { width: 1280, height: 800 } });
  for (const tab of ['start', 'calculators', 'ufc', 'ourslip', 'backtest']) {
    await p.evaluate((t) => { window.BL.ui.selectTab(t === 'start' ? 'learn' : t); if (t === 'start') window.BL.ui.selectTab('start'); }, tab);
    if (tab === 'start') await p.click('[data-lesson-open="american-odds"]');
    const L = p.locator('.term:visible');
    const n = Math.min(await L.count(), 3);
    assert.ok(n > 0, tab + ' has underlined words');
    for (let i = 0; i < n; i++) {
      const W = L.nth(i);
      await W.scrollIntoViewIfNeeded();
      await p.mouse.move(0, 0);
      await p.waitForTimeout(300);
      await W.hover();
      assert.equal(await tipShown(p), await W.getAttribute('data-term'), tab + ': hover word ' + i + ' shows its box');
    }
    await p.keyboard.press('Escape');
    await p.mouse.move(0, 0);
    await L.nth(0).hover();
    assert.equal(await tipShown(p), await L.nth(0).getAttribute('data-term'), tab + ': hover works again after Escape');
  }
  assert.deepEqual(p.errors, []);
  await ctx.close();
});

// FAILS on 3396030: with pointer-events:none on the box, the pointer travelling from a word to its own
// "Tap for more" passes "through" the box onto the word underneath, which swaps the box to that word
// (or, if slow, the 250ms hide timer closes it). Before T29 the box itself kept itself open.
// Fixed in the T29 fix (box is hoverable again).
test('T29 tester: a normal mouse move from a word down to its own "Tap for more" keeps that word\'s box', {
  skip, timeout: 120000,
}, async () => {
  const { ctx, p } = await page({ viewport: { width: 1280, height: 800 } });
  await openLesson(p);
  const W = p.locator('.term:visible').nth(2); // "Minus odds" in the fixture lesson; "Plus odds" sits under its box
  await W.scrollIntoViewIfNeeded();
  await p.mouse.move(0, 0);
  const w = await mid(W);
  await p.mouse.move(w.x, w.y);
  const key = await W.getAttribute('data-term');
  assert.equal(await tipShown(p), key);
  const m = await mid(p.locator('#tooltip .tip-more'));
  for (let i = 1; i <= 10; i++) { await p.mouse.move(w.x + (m.x - w.x) * i / 10, w.y + (m.y - w.y) * i / 10); await p.waitForTimeout(20); }
  assert.equal(await tipShown(p), key, 'box still belongs to the word we started on');
  await p.mouse.click(m.x, m.y);
  assert.equal(await p.locator('#sheet-backdrop').isVisible(), true);
  const title = (await p.locator('#sheet-title').innerText()).trim();
  const want = await p.evaluate((k) => window.BL.glossary.TERMS[k].term, key);
  assert.equal(title, want, '"Tap for more" opens the word we started on');
  await ctx.close();
});

// Added after the T29 fix (cbb470f): box is hoverable again, hides on tab change, wheel scroll counts as movement.
test('T29 tester: "Tap for more" reachable at several mouse speeds, and resting on the box keeps it open', { skip, timeout: 120000 }, async () => {
  const { ctx, p } = await page({ viewport: { width: 1280, height: 800 } });
  await openLesson(p);
  const W = p.locator('.term:visible').nth(2); // "Minus odds"; "Plus odds" sits under its box
  await W.evaluate((e) => e.scrollIntoView({ block: 'center' }));
  const key = await W.getAttribute('data-term');
  for (const [steps, pause] of [[2, 30], [10, 20], [10, 50], [25, 30]]) {
    await p.mouse.move(0, 0);
    await p.waitForTimeout(350);
    const w = await mid(W);
    await p.mouse.move(w.x, w.y);
    const m = await mid(p.locator('#tooltip .tip-more'));
    for (let i = 1; i <= steps; i++) { await p.mouse.move(w.x + (m.x - w.x) * i / steps, w.y + (m.y - w.y) * i / steps); await p.waitForTimeout(pause); }
    assert.equal(await tipShown(p), key, steps + ' steps x ' + pause + 'ms: box still belongs to the starting word');
  }
  // Rest on the box text (not the button) well past the 250ms hide delay.
  await p.mouse.move(0, 0);
  await p.waitForTimeout(350);
  await W.hover();
  const tb = await p.locator('#tooltip b').evaluate((e) => { const r = e.getBoundingClientRect(); return { x: r.left + 4, y: r.top + r.height / 2 }; });
  await p.mouse.move(tb.x, tb.y, { steps: 3 });
  await p.waitForTimeout(700);
  assert.equal(await tipShown(p), key, 'resting on the box keeps it open');
  await p.mouse.click((await mid(p.locator('#tooltip .tip-more'))).x, (await mid(p.locator('#tooltip .tip-more'))).y);
  assert.equal((await p.locator('#sheet-title').innerText()).trim(), await p.evaluate((k) => window.BL.glossary.TERMS[k].term, key), '"Tap for more" opens the starting word');
  await p.keyboard.press('Escape');
  assert.deepEqual(p.errors, []);
  await ctx.close();
});

test('T29 tester: switching screens removes the box; hover works right after the switch', { skip, timeout: 180000 }, async () => {
  const { ctx, p } = await page({ viewport: { width: 1280, height: 800 } });
  const go = (t) => p.evaluate((t) => { window.BL.ui.selectTab(t === 'start' ? 'learn' : t); if (t === 'start') window.BL.ui.selectTab('start'); }, t);
  const seq = ['start', 'calculators', 'ufc', 'ourslip', 'backtest', 'start'];
  for (let i = 0; i < seq.length - 1; i++) {
    await go(seq[i]);
    await p.mouse.move(0, 0);
    await p.waitForTimeout(300);
    const W = p.locator('.term:visible').first();
    await W.scrollIntoViewIfNeeded();
    await W.hover();
    assert.equal(await tipShown(p), await W.getAttribute('data-term'), seq[i] + ': box shown before switching');
    await go(seq[i + 1]);
    assert.equal(await tipShown(p), null, seq[i] + ' -> ' + seq[i + 1] + ': box gone on the new screen');
    await p.waitForTimeout(350);
    assert.equal(await tipShown(p), null, 'and it stays gone');
    await p.mouse.move(0, 0);
    await p.waitForTimeout(300);
    const N = p.locator('.term:visible').first();
    await N.scrollIntoViewIfNeeded();
    await N.hover();
    assert.equal(await tipShown(p), await N.getAttribute('data-term'), seq[i + 1] + ': hover works right after the switch');
  }
  // A real mouse click on a tab while a box is up.
  await p.mouse.move(0, 0);
  await p.waitForTimeout(300);
  await p.locator('.term:visible').first().hover();
  await p.click('.tab[data-tab="calculators"]');
  await p.waitForTimeout(350);
  assert.equal(await tipShown(p), null, 'clicking a tab leaves no box behind');
  assert.deepEqual(p.errors, []);
  await ctx.close();
});

test('T29 tester: after Escape, wheel-scrolling a word under a still mouse shows that word\'s box', { skip, timeout: 120000 }, async () => {
  const { ctx, p } = await page({ viewport: { width: 1280, height: 800 } });
  await openLesson(p);
  const A = p.locator('.term:visible').first();
  await A.evaluate((e) => e.scrollIntoView({ block: 'center' }));
  await p.mouse.move(0, 0);
  const a = await mid(A);
  await p.mouse.move(a.x, a.y);
  await p.mouse.click(a.x, a.y);
  await p.keyboard.press('Escape');
  await p.waitForTimeout(300);
  assert.equal(await tipShown(p), null, 'Escape: no box');
  let shown = null;
  for (let i = 0; i < 30 && !shown; i++) { await p.mouse.wheel(0, 20); await p.waitForTimeout(120); shown = await tipShown(p); }
  const under = await p.evaluate(({ x, y }) => { const e = document.elementFromPoint(x, y); const t = e && e.closest('.term'); return t && t.getAttribute('data-term'); }, a);
  assert.ok(shown, 'a box appears once scrolling brings a word under the pointer');
  assert.equal(shown, under, 'the box is for the word now under the pointer');
  assert.deepEqual(p.errors, []);
  await ctx.close();
});

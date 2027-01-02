// T42: on a computer the hover box (#tooltip) opens ABOVE an underlined word when there is room under the sticky
// top bar, so it no longer covers the next line; with no room it opens below as before and never covers the top bar.
// Real mouse moves, keyboard at 390/1280, touch at 390. Served over http by test/serve.js; every outside request is blocked.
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
  FILE = path.join(__dirname, '..', '.test-t42-' + process.pid + '.html');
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
async function openLesson(p) {
  await p.evaluate(() => { window.BL.ui.selectTab('learn'); window.BL.ui.selectTab('start'); });
  await p.click('[data-lesson-open="american-odds"]');
}
const tipShown = (p) => p.evaluate(() => { const b = document.querySelector('#tooltip:not([hidden]) .tip-more'); return b ? b.getAttribute('data-open-term') : null; });
const rect = (loc) => loc.evaluate((e) => { const r = e.getBoundingClientRect(); return { left: r.left, right: r.right, top: r.top, bottom: r.bottom, x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
const boxRect = (p) => rect(p.locator('#tooltip'));
const barBottom = (p) => p.evaluate(() => Math.max(0, document.querySelector('.topbar').getBoundingClientRect().bottom));
const titleIs = async (p) => (await p.locator('#sheet-title').innerText()).trim();
const nameOf = (loc) => loc.evaluate((e) => window.BL.glossary.TERMS[e.getAttribute('data-term')].term);

// Marks a pair of words A (upper line) and B (the line straight below, overlapping horizontally, different meaning).
function markStackedPair() {
  const terms = Array.from(document.querySelectorAll('.term')).filter((e) => e.offsetParent);
  for (const a of terms) {
    const ra = a.getBoundingClientRect();
    for (const b of terms) {
      if (b.getAttribute('data-term') === a.getAttribute('data-term')) continue;
      const rb = b.getBoundingClientRect();
      const below = rb.top >= ra.bottom - 1 && rb.top - ra.bottom < ra.height;
      const midX = rb.left + rb.width / 2;
      if (below && midX >= ra.left && midX <= ra.right) { a.setAttribute('data-t42', 'a'); b.setAttribute('data-t42', 'b'); return true; }
    }
  }
  return false;
}

test('T42: box opens above the word, the word on the next line opens on the first click (1280 mouse)', { skip, timeout: 120000 }, async () => {
  const { ctx, p } = await page({ viewport: { width: 1280, height: 800 } });
  await p.evaluate(() => window.BL.ui.selectTab('calculators')); // its intro has underlined words on two lines in a row
  await p.mouse.move(0, 0);
  assert.ok(await p.evaluate(markStackedPair), 'found two underlined words on lines one under the other');
  const A = p.locator('[data-t42="a"]'), B = p.locator('[data-t42="b"]');
  const wantA = await nameOf(A), wantB = await nameOf(B);
  // Put A in the middle of the screen so there is room above it.
  await A.evaluate((e) => e.scrollIntoView({ block: 'center' }));
  const a = await rect(A);
  await p.mouse.move(a.x, a.y, { steps: 5 });
  assert.equal(await tipShown(p), await A.getAttribute('data-term'), 'hover shows A\'s box');
  const box = await boxRect(p);
  assert.ok(box.bottom <= a.top + 0.5, 'box bottom (' + box.bottom + ') is above the word top (' + a.top + ')');
  assert.ok(Math.abs(a.top - box.bottom - 6) <= 1, 'gap between word and box stays 6px');
  assert.ok(box.top >= (await barBottom(p)) - 0.5, 'box does not cover the top bar');

  // Move straight down to B and click once: B's meaning opens.
  const b = await rect(B);
  await p.mouse.move(a.x, b.y, { steps: 8 });
  await p.mouse.move(b.x, b.y, { steps: 4 });
  await p.mouse.down(); await p.mouse.up();
  assert.equal(await p.locator('#sheet-backdrop').isVisible(), true, 'first click on the next line opens a meaning');
  assert.equal(await titleIs(p), wantB, 'first click opens word B');

  // Escape: the box stays hidden (T29).
  await p.keyboard.press('Escape');
  await p.waitForTimeout(350);
  assert.equal(await tipShown(p), null, 'Escape leaves no hover box');

  // "Tap for more" is reachable from the word with slow and fast real moves.
  for (const steps of [25, 2]) {
    await p.mouse.move(0, 0);
    await p.waitForTimeout(300);
    const a2 = await rect(A);
    await p.mouse.move(a2.x, a2.y, { steps: 3 });
    assert.equal(await tipShown(p), await A.getAttribute('data-term'), 'hover shows A\'s box (' + steps + ' steps)');
    const m = await rect(p.locator('#tooltip .tip-more'));
    await p.mouse.move(m.x, m.y, { steps });
    await p.waitForTimeout(300); // longer than the 250ms hide delay
    assert.equal(await tipShown(p), await A.getAttribute('data-term'), 'box stays open on the way to "Tap for more" (' + steps + ' steps)');
    await p.locator('#tooltip .tip-more').click();
    assert.equal(await titleIs(p), wantA, '"Tap for more" opens word A (' + steps + ' steps)');
    await p.keyboard.press('Escape');
    await p.waitForTimeout(350);
    assert.equal(await tipShown(p), null, 'no box after Escape (' + steps + ' steps)');
  }

  // Switching tabs leaves no box (T29).
  const a3 = await rect(A);
  await p.mouse.move(a3.x, a3.y, { steps: 3 });
  assert.notEqual(await tipShown(p), null, 'box shown before the tab switch');
  await p.evaluate(() => window.BL.ui.selectTab('ufc'));
  assert.equal(await tipShown(p), null, 'tab switch leaves no box');

  assert.deepEqual(p.errors, []);
  await ctx.close();
});

test('T42: word right under the top bar opens its box below and never over the top bar (1280 mouse)', { skip, timeout: 120000 }, async () => {
  const { ctx, p } = await page({ viewport: { width: 1280, height: 800 } });
  await openLesson(p);
  await p.mouse.move(0, 0);
  const W = p.locator('.term:visible').nth(1);
  await W.scrollIntoViewIfNeeded();
  // Scroll so the word sits just under the sticky top bar.
  const bar = await barBottom(p);
  const before = await rect(W);
  await p.evaluate((dy) => window.scrollBy(0, dy), before.top - bar - 4);
  const w = await rect(W);
  assert.ok(w.top >= bar && w.top - bar < 20, 'word sits just under the top bar (word top ' + w.top + ', bar ' + bar + ')');
  await p.mouse.move(w.x, w.y, { steps: 5 });
  assert.equal(await tipShown(p), await W.getAttribute('data-term'), 'hover shows the box');
  const box = await boxRect(p);
  assert.ok(box.top >= w.bottom - 0.5, 'box is below the word');
  assert.ok(Math.abs(box.top - w.bottom - 6) <= 1, 'gap stays 6px');
  assert.ok(box.top >= bar - 0.5, 'box top is not over the top bar');
  assert.deepEqual(p.errors, []);
  await ctx.close();
});

test('T42: on a 1280 desktop page, a touch press on a word opens the box below the word', { skip, timeout: 120000 }, async () => {
  const { ctx, p } = await page({ viewport: { width: 1280, height: 800 } });
  await p.evaluate(() => window.BL.ui.selectTab('calculators'));
  await p.mouse.move(0, 0);
  assert.ok(await p.evaluate(markStackedPair), 'found a word with room above it');
  const A = p.locator('[data-t42="a"]');
  await A.evaluate((e) => e.scrollIntoView({ block: 'center' }));
  // A finger press (pointerType touch), then the mouseover the browser sends after a tap, shows the box.
  await A.evaluate((e) => {
    e.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerType: 'touch' }));
    e.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
  });
  assert.equal(await tipShown(p), await A.getAttribute('data-term'), 'the box shows for the touched word');
  const a = await rect(A), box = await boxRect(p);
  assert.ok(box.top >= a.bottom - 0.5, 'box is below the word after a touch (box top ' + box.top + ', word bottom ' + a.bottom + ')');
  assert.ok(Math.abs(box.top - a.bottom - 6) <= 1, 'gap stays 6px');
  assert.deepEqual(p.errors, []);
  await ctx.close();
});

for (const width of [390, 1280]) {
  test('T42: keyboard focus at ' + width + 'px shows the box fully on screen and never over the top bar', { skip, timeout: 120000 }, async () => {
    const { ctx, p } = await page({ viewport: { width, height: width === 390 ? 740 : 800 } });
    await openLesson(p);
    // Real Tab key onto the first word.
    let onTerm = false;
    for (let i = 0; i < 80 && !onTerm; i++) { await p.keyboard.press('Tab'); onTerm = await p.evaluate(() => document.activeElement.matches('.term')); }
    assert.ok(onTerm, 'Tab reaches an underlined word');
    const bad = await p.evaluate(() => {
      const out = [];
      const vw = document.documentElement.clientWidth, vh = window.innerHeight;
      const bar = () => Math.max(0, document.querySelector('.topbar').getBoundingClientRect().bottom);
      const box = document.getElementById('tooltip');
      const check = (t) => {
        const r = box.getBoundingClientRect();
        if (box.hidden) out.push(t + ': no box');
        else if (r.left < 0 || r.right > vw || r.top < bar() - 0.5 || r.top < 0 || r.bottom > vh + 0.5) out.push(t + ': ' + JSON.stringify([r.left, r.top, r.right, r.bottom]));
      };
      check(document.activeElement.getAttribute('data-term'));
      for (const t of Array.from(document.querySelectorAll('.term')).filter((e) => e.offsetParent)) {
        t.scrollIntoView({ block: 'center' });
        t.focus();
        check(t.getAttribute('data-term'));
      }
      return out;
    });
    assert.deepEqual(bad, [], 'every word\'s box is fully on screen');
    assert.deepEqual(p.errors, []);
    await ctx.close();
  });
}

test('T42: touch at 390px — tap flow unchanged (tap opens meaning, no stuck box)', { skip, timeout: 120000 }, async () => {
  const { ctx, p } = await page({ viewport: { width: 390, height: 740 }, hasTouch: true, isMobile: true });
  await openLesson(p);
  const T = p.locator('.term:visible').first();
  await T.scrollIntoViewIfNeeded();
  const want = await nameOf(T);
  await T.tap();
  assert.equal(await p.locator('#sheet-backdrop').isVisible(), true, 'tap opens the meaning');
  assert.equal(await titleIs(p), want, 'tap opens that word');
  assert.equal(await tipShown(p), null, 'no hover box behind the sheet');
  await p.tap('#sheet-close');
  await p.waitForTimeout(350);
  assert.equal(await tipShown(p), null, 'no box after closing');
  assert.deepEqual(p.errors, []);
  await ctx.close();
});

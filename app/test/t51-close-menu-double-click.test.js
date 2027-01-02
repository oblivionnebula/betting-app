// T51: same fix as T50 for two more places. A fast double-click (or double tap) no longer closes what it just opened:
// - a word whose sheet opens under the pointer: the 2nd click used to land on the sheet's Close button
//   ("betting lines" on the Learn tab and "−105" on Progress at 390px; double tap on "Over" at 1280px);
// - the menu button: the 2nd click used to land on the menu's dimmed area and close the menu at once.
// Single clicks/taps on Close and on the menu's dimmed area, Enter and Space on Close, and Escape still work.
// Browser checks are served over http by test/serve.js; every outside request is blocked. Fixture data only. Run: node --test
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

test('T51: the source ignores the 2nd click of a double click on Close, the menu close button and the menu backdrop', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'src', 'ui.js'), 'utf8');
  assert.match(src, /if \(t\.id === 'sheet-close'\) \{\s*if \(e\.detail > 1\) return;/);
  assert.match(src, /if \(t\.id === 'menu-close'\) \{\s*if \(e\.detail > 1\) return;/);
  assert.match(src, /\$\('#menu-backdrop'\)\.addEventListener\('click', function \(e\) \{ if \(e\.target\.id === 'menu-backdrop' && e\.detail <= 1\) closeMenu\(\); \}\);/);
});

let FILE, srv, browser;
async function setup() {
  if (browser) return;
  FILE = path.join(__dirname, '..', '.test-t51-' + process.pid + '.html');
  fs.writeFileSync(FILE, buildHtml({ dataFile: path.join(__dirname, 'fixtures', 'app-data.json'), ufcDir: path.join(__dirname, 'fixtures', 'ufc') }));
  srv = await startServer();
  browser = await playwright.chromium.launch();
}
test.after(async () => {
  if (browser) await browser.close();
  if (srv) await srv.close();
  if (FILE) { try { fs.unlinkSync(FILE); } catch (e) { /* gone */ } }
});

async function open(width, touch) {
  await setup();
  const ctx = await browser.newContext({ viewport: { width, height: 800 }, hasTouch: !!touch, isMobile: !!touch });
  await ctx.route('**/*', (r) => (srv.isOwn(r.request().url()) ? r.continue() : r.abort()));
  await ctx.addInitScript(() => { try { localStorage.setItem('bl-age-ok', 'yes'); localStorage.setItem('fts-tip-dismissed', '1'); } catch (e) { /* none */ } });
  const p = await ctx.newPage();
  p.errors = [];
  p.on('pageerror', (e) => p.errors.push(String(e)));
  await p.goto(srv.urlFor(FILE));
  return { ctx, p };
}

const sheetOpen = (p) => p.evaluate(() => !document.getElementById('sheet-backdrop').hidden);
const menuOpen = (p) => p.evaluate(() => !document.getElementById('menu-backdrop').hidden);
const fire = (p, id, detail) => p.evaluate(([i, d]) => {
  document.getElementById(i).dispatchEvent(new MouseEvent('click', { bubbles: true, detail: d }));
}, [id, detail]);
const centre = async (loc) => { const b = await loc.boundingBox(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; };
async function doubleTap(p, loc) {
  const c = await centre(loc);
  await p.touchscreen.tap(c.x, c.y);
  await p.waitForTimeout(60);
  await p.touchscreen.tap(c.x, c.y);
  await p.waitForTimeout(30);
}
const word = (p, text) => p.locator('main .term:visible', { hasText: text }).first();

test('T51 browser 390px: double-click on "betting lines" (Learn tab) keeps the sheet open', { skip }, async () => {
  const { ctx, p } = await open(390);
  try {
    await p.evaluate(() => window.BL.ui.selectTab('learn'));
    const w = word(p, 'betting lines');
    await w.scrollIntoViewIfNeeded();
    await w.dblclick();
    assert.ok(await sheetOpen(p), 'sheet still open');
    assert.deepEqual(p.errors, []);
  } finally { await ctx.close(); }
});

test('T51 browser 390px: double-click on "−105" (Progress tab) keeps the sheet open', { skip }, async () => {
  const { ctx, p } = await open(390);
  try {
    await p.evaluate(() => window.BL.ui.selectTab('progress'));
    const w = word(p, '−105');
    await w.scrollIntoViewIfNeeded();
    await w.dblclick();
    assert.ok(await sheetOpen(p), 'sheet still open');
    assert.deepEqual(p.errors, []);
  } finally { await ctx.close(); }
});

// Finds an "Over" on the Progress tab whose opened sheet puts Close under part of the word, then double taps there.
// (T54b, Tess: the Over/Under sheet grew to its max height, so Close now sits near the top of the screen. Instead of
// relying on where the word happens to scroll to, open the sheet once to find Close, then scroll the page so the word's
// middle lines up with Close's middle, and check the word, not a header, is what a tap there hits.)
test('T51 browser 1280px touch: double tap on "Over" where Close appears keeps the sheet open', { skip }, async () => {
  const { ctx, p } = await open(1280, true);
  try {
    await p.evaluate(() => window.BL.ui.selectTab('progress'));
    const words = p.locator('main .term:visible', { hasText: /^Over$/ });
    let spot = null;
    for (let i = 0, n = await words.count(); i < n && !spot; i++) {
      const w = words.nth(i);
      await w.scrollIntoViewIfNeeded();
      await w.evaluate((el) => el.click());
      const b = await p.locator('#sheet-close').boundingBox();
      await p.evaluate(() => window.BL.ui.closeSheet());
      await w.evaluate((el, cy) => { const r = el.getBoundingClientRect(); window.scrollBy(0, r.y + r.height / 2 - cy); }, b.y + b.height / 2);
      const a = await w.boundingBox();
      const x1 = Math.max(a.x, b.x), x2 = Math.min(a.x + a.width, b.x + b.width);
      const y1 = Math.max(a.y, b.y), y2 = Math.min(a.y + a.height, b.y + b.height);
      if (x2 - x1 > 4 && y2 - y1 > 4) {
        const c = { x: (x1 + x2) / 2, y: (y1 + y2) / 2 };
        const hitsWord = await w.evaluate((el, pt) => { const h = document.elementFromPoint(pt.x, pt.y); return !!h && (h === el || el.contains(h)); }, c);
        if (hitsWord) spot = c;
      }
    }
    assert.ok(spot, 'an "Over" sits where the Close button appears');
    assert.equal(await sheetOpen(p), false, 'sheet closed before the double tap');
    await p.waitForTimeout(700);
    await p.touchscreen.tap(spot.x, spot.y);
    await p.waitForTimeout(60);
    assert.ok(await sheetOpen(p), 'first tap opens the sheet');
    await p.touchscreen.tap(spot.x, spot.y);
    await p.waitForTimeout(30);
    assert.ok(await sheetOpen(p), 'sheet still open after the 2nd tap lands on Close');
    assert.deepEqual(p.errors, []);
  } finally { await ctx.close(); }
});

for (const width of [320, 390, 1280]) {
  test('T51 browser ' + width + 'px: double-click on the menu button leaves the menu open', { skip }, async () => {
    const { ctx, p } = await open(width);
    try {
      await p.locator('#menu-btn').dblclick();
      assert.ok(await menuOpen(p), 'menu still open');
      await fire(p, 'menu-backdrop', 2);
      assert.ok(await menuOpen(p), 'click count 2 on the dimmed area is ignored');
      assert.deepEqual(p.errors, []);
    } finally { await ctx.close(); }
  });

  test('T51 browser ' + width + 'px: single clicks on Close and on the menu dimmed area still close; Escape too', { skip }, async () => {
    const { ctx, p } = await open(width);
    try {
      await p.evaluate(() => document.getElementById('fab-help').click());
      assert.ok(await sheetOpen(p));
      await fire(p, 'sheet-close', 2);
      assert.ok(await sheetOpen(p), 'click count 2 on Close is ignored');
      await p.locator('#sheet-close').click();
      assert.equal(await sheetOpen(p), false, 'single click on Close closes');
      await p.evaluate(() => document.getElementById('fab-help').click());
      await p.keyboard.press('Escape');
      assert.equal(await sheetOpen(p), false, 'Escape closes the sheet');

      await p.locator('#menu-btn').click();
      assert.ok(await menuOpen(p));
      await p.mouse.click(2, 2);
      assert.equal(await menuOpen(p), false, 'single real click on the dimmed area closes the menu');
      await p.locator('#menu-btn').click();
      await fire(p, 'menu-backdrop', 1);
      assert.equal(await menuOpen(p), false, 'click count 1 on the dimmed area closes the menu');
      await p.locator('#menu-btn').click();
      assert.ok(await menuOpen(p));
      await p.keyboard.press('Escape');
      assert.equal(await menuOpen(p), false, 'Escape closes the menu');
      assert.deepEqual(p.errors, []);
    } finally { await ctx.close(); }
  });

  test('T51 browser ' + width + 'px: Enter and Space on Close still close the sheet', { skip }, async () => {
    const { ctx, p } = await open(width);
    try {
      await p.evaluate(() => document.getElementById('fab-help').click());
      await p.locator('#sheet-close').focus();
      await p.keyboard.press('Enter');
      assert.equal(await sheetOpen(p), false, 'Enter on Close');
      await p.evaluate(() => document.getElementById('fab-calc').click());
      assert.ok(await sheetOpen(p));
      await p.locator('#sheet-close').focus();
      await p.keyboard.press('Space');
      assert.equal(await sheetOpen(p), false, 'Space on Close');
      assert.deepEqual(p.errors, []);
    } finally { await ctx.close(); }
  });
}

test('T51 browser 1280px touch: double tap on the menu button leaves the menu open; a single tap on the dimmed area closes', { skip }, async () => {
  const { ctx, p } = await open(1280, true);
  try {
    await doubleTap(p, p.locator('#menu-btn'));
    assert.ok(await menuOpen(p), 'menu still open after double tap');
    await p.waitForTimeout(700); // a separate tap, not part of a double tap
    await p.touchscreen.tap(3, 3);
    assert.equal(await menuOpen(p), false, 'single tap on the dimmed area closes');
    assert.deepEqual(p.errors, []);
  } finally { await ctx.close(); }
});

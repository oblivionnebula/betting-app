// T51 (Tess): extra checks on top of t51-close-menu-double-click.test.js.
// - A human-speed double-click (about 250 ms apart) on the menu button at phone widths, and any double-click with
//   "reduce motion" switched on: the menu panel is already in place, so the 2nd click lands on the menu's own Close (✕)
//   button. Fixed in T51 (the ✕ button now ignores the 2nd click of a double-click).
// - Triple clicks, keyboard Enter/Space on the menu button, the menu's ✕ and the sheet's Close, a double-click on the
//   Bet Slip menu item.
// - Two checks first recorded here as "todo" and fixed in T52 (a word now ignores the 2nd click of a double-click):
//   a double-click on the UFC menu item at 390px used to land its 2nd click on a word on the UFC page and open that
//   word's sheet; a double-click on Back from the Odds word in the calculator sheet used to go back and reopen Odds.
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

let FILE, srv, browser;
async function setup() {
  if (browser) return;
  FILE = path.join(__dirname, '..', '.test-t51t-' + process.pid + '.html');
  fs.writeFileSync(FILE, buildHtml({ dataFile: path.join(__dirname, 'fixtures', 'app-data.json'), ufcDir: path.join(__dirname, 'fixtures', 'ufc') }));
  srv = await startServer();
  browser = await playwright.chromium.launch();
}
test.after(async () => {
  if (browser) await browser.close();
  if (srv) await srv.close();
  if (FILE) { try { fs.unlinkSync(FILE); } catch (e) { /* gone */ } }
});

async function open(width, opts) {
  const o = opts || {};
  await setup();
  const ctx = await browser.newContext({ viewport: { width, height: 800 }, hasTouch: !!o.touch, isMobile: !!o.touch,
    reducedMotion: o.reduce ? 'reduce' : 'no-preference' });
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
const title = async (p) => (await p.textContent('#sheet-title')).trim();
const centre = async (loc) => { const b = await loc.boundingBox(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; };
// A real double-click at human speed: 1st click, a pause, then the 2nd click (browser click count 2).
async function slowDblclick(p, x, y, gap) {
  await p.mouse.move(x, y);
  await p.mouse.down(); await p.mouse.up();
  await p.waitForTimeout(gap);
  await p.mouse.down({ clickCount: 2 }); await p.mouse.up({ clickCount: 2 });
  await p.waitForTimeout(50);
}

for (const width of [320, 390]) {
  test('T51 tester ' + width + 'px: a 250 ms double-click on the menu button leaves the menu open', { skip }, async () => {
    const { ctx, p } = await open(width);
    try {
      const c = await centre(p.locator('#menu-btn'));
      await slowDblclick(p, c.x, c.y, 250);
      assert.ok(await menuOpen(p), 'menu still open (2nd click lands on the menu\'s ✕ button)');
      assert.deepEqual(p.errors, []);
    } finally { await ctx.close(); }
  });

  test('T51 tester ' + width + 'px reduce motion: double-click on the menu button leaves the menu open', { skip }, async () => {
    const { ctx, p } = await open(width, { reduce: true });
    try {
      await p.locator('#menu-btn').dblclick();
      assert.ok(await menuOpen(p), 'menu still open (2nd click lands on the menu\'s ✕ button)');
      assert.deepEqual(p.errors, []);
    } finally { await ctx.close(); }
  });

  test('T51 tester ' + width + 'px reduce motion touch: double tap on the menu button leaves the menu open', { skip }, async () => {
    const { ctx, p } = await open(width, { reduce: true, touch: true });
    try {
      const c = await centre(p.locator('#menu-btn'));
      await p.touchscreen.tap(c.x, c.y);
      await p.waitForTimeout(60);
      await p.touchscreen.tap(c.x, c.y);
      await p.waitForTimeout(50);
      assert.ok(await menuOpen(p), 'menu still open');
      assert.deepEqual(p.errors, []);
    } finally { await ctx.close(); }
  });
}

for (const width of [320, 390, 1280]) {
  test('T51 tester ' + width + 'px: keyboard Enter/Space open the menu; Enter on the menu ✕ and single click on it close it', { skip }, async () => {
    const { ctx, p } = await open(width);
    try {
      await p.locator('#menu-btn').focus();
      await p.keyboard.press('Enter');
      assert.ok(await menuOpen(p), 'Enter on the menu button opens');
      await p.locator('#menu-close').focus();
      await p.keyboard.press('Enter');
      assert.equal(await menuOpen(p), false, 'Enter on ✕ closes');
      await p.locator('#menu-btn').focus();
      await p.keyboard.press('Space');
      assert.ok(await menuOpen(p), 'Space on the menu button opens');
      await p.waitForTimeout(400);
      await p.locator('#menu-close').click();
      assert.equal(await menuOpen(p), false, 'single click on ✕ closes');
      assert.deepEqual(p.errors, []);
    } finally { await ctx.close(); }
  });

  test('T51 tester ' + width + 'px: double-click on the Bet Slip menu item leaves the slip sheet open', { skip }, async () => {
    const { ctx, p } = await open(width);
    try {
      await p.locator('#menu-btn').click();
      await p.waitForTimeout(400);
      await p.locator('[data-menu-go="slip"]').dblclick();
      assert.equal(await menuOpen(p), false);
      assert.ok(await sheetOpen(p), 'slip sheet still open');
      assert.equal(await title(p), 'Your practice slip');
      assert.deepEqual(p.errors, []);
    } finally { await ctx.close(); }
  });

  test('T51 tester ' + width + 'px: Space on the sheet Close after Help; repeated single clicks on Close never error', { skip }, async () => {
    const { ctx, p } = await open(width);
    try {
      await p.evaluate(() => document.getElementById('fab-help').click());
      await p.locator('#sheet-close').focus();
      await p.keyboard.press('Space');
      assert.equal(await sheetOpen(p), false, 'Space on Close');
      await p.evaluate(() => document.getElementById('fab-calc').click());
      await p.locator('#sheet-close').click();
      assert.equal(await sheetOpen(p), false, 'single click on Close');
      assert.deepEqual(p.errors, []);
    } finally { await ctx.close(); }
  });
}

test('T51 tester 1280px: triple-click on the menu button leaves the menu open', { skip }, async () => {
  const { ctx, p } = await open(1280);
  try {
    await p.locator('#menu-btn').click({ clickCount: 3 });
    assert.ok(await menuOpen(p), 'menu still open');
    assert.deepEqual(p.errors, []);
  } finally { await ctx.close(); }
});

// Fixed in T52: the 2nd click of a double-click on a menu item lands on the page that opens, e.g. a word on UFC.
test('T51 tester 390px: double-click on the UFC menu item opens no word sheet', { skip }, async () => {
  const { ctx, p } = await open(390);
  try {
    await p.locator('#menu-btn').click();
    await p.waitForTimeout(400);
    await p.locator('[data-menu-go="ufc"]').dblclick();
    await p.waitForTimeout(50);
    assert.equal(await menuOpen(p), false, 'menu closed by the 1st click');
    assert.equal(await sheetOpen(p), false, 'no sheet opened by the 2nd click');
    assert.deepEqual(p.errors, []);
  } finally { await ctx.close(); }
});

// Fixed in T52 (minor issue 3 from T50): double-click Back on the Odds sheet goes back to the calculator, and the
// 2nd click, landing on the calculator's "Odds" word, no longer opens Odds again.
test('T51 tester 390px: double-click Back from Odds (calculator) stays on the calculator', { skip }, async () => {
  const { ctx, p } = await open(390);
  try {
    await p.evaluate(() => document.getElementById('fab-help').click());
    await p.evaluate(() => document.querySelector('#sheet-body [data-open-calc]').click());
    await p.evaluate(() => document.querySelector('#sheet-body .term[data-term="odds"]').click());
    assert.match(await title(p), /^Odds \(/);
    await p.locator('#sheet-back').dblclick();
    assert.equal(await title(p), 'Odds calculator');
    assert.deepEqual(p.errors, []);
  } finally { await ctx.close(); }
});

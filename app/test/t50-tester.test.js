// T50 (Tess): extra checks on top of t50-double-click-backdrop.test.js.
// Real touch double taps, triple clicks, the Help (?) and calculator buttons, single taps still closing / going Back.
// Two "todo" checks record problems found while testing T50 that its fix does not cover (they report, never fail
// the suite): a double-click on some page words lands its 2nd click on the sheet's Close button, and a double-click
// on the menu button lands its 2nd click on the menu's dimmed area.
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
  FILE = path.join(__dirname, '..', '.test-t50t-' + process.pid + '.html');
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
const title = async (p) => (await p.textContent('#sheet-title')).trim();
const centre = async (loc) => { const b = await loc.boundingBox(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; };
async function doubleTap(p, loc) {
  const c = await centre(loc);
  await p.touchscreen.tap(c.x, c.y);
  await p.waitForTimeout(60);
  await p.touchscreen.tap(c.x, c.y);
  await p.waitForTimeout(30);
}
const openHelp = (p) => p.evaluate(() => document.getElementById('fab-help').click());
const toCalc = (p) => p.evaluate(() => document.querySelector('#sheet-body [data-open-calc]').click());
const QB = '#sheet-body .words .word[data-open-term="qb"]';
const ODDS = '#sheet-body .term[data-term="odds"]';
const fire = (p, id, detail) => p.evaluate(([i, d]) => {
  document.getElementById(i).dispatchEvent(new MouseEvent('click', { bubbles: true, detail: d }));
}, [id, detail]);

for (const width of [320, 390]) {
  test('T50 tester ' + width + 'px touch: double tap on QB keeps the sheet open; double tap on Odds does not go Back', { skip }, async () => {
    const { ctx, p } = await open(width, true);
    try {
      await openHelp(p);
      await doubleTap(p, p.locator(QB));
      assert.ok(await sheetOpen(p), 'sheet still open after double tap on QB');
      assert.match(await title(p), /^QB \(/);
      await p.evaluate(() => window.BL.ui.closeSheet());
      await openHelp(p);
      await toCalc(p);
      await doubleTap(p, p.locator(ODDS));
      assert.ok(await sheetOpen(p));
      assert.match(await title(p), /^Odds \(/, 'double tap on Odds stays on Odds');
      assert.deepEqual(p.errors, []);
    } finally { await ctx.close(); }
  });

  test('T50 tester ' + width + 'px touch: single taps on Back go back one step each; a single tap on the dimmed area closes', { skip }, async () => {
    const { ctx, p } = await open(width, true);
    try {
      await openHelp(p);
      await toCalc(p);
      await p.locator(ODDS).tap();
      assert.match(await title(p), /^Odds \(/);
      await p.waitForTimeout(700); // separate taps, not a double tap
      await p.locator('#sheet-back').tap();
      assert.equal(await title(p), 'Odds calculator', 'first tap on Back');
      await p.waitForTimeout(700);
      await p.locator('#sheet-back').tap();
      assert.equal(await title(p), 'Help', 'second tap on Back');
      await p.waitForTimeout(700);
      await p.touchscreen.tap(3, 3);
      assert.equal(await sheetOpen(p), false, 'single tap on the dimmed area closes');
      assert.deepEqual(p.errors, []);
    } finally { await ctx.close(); }
  });
}

for (const width of [320, 390, 1280]) {
  test('T50 tester ' + width + 'px: triple-click on QB keeps the sheet open; click count 3 on the dimmed area or Back is ignored', { skip }, async () => {
    const { ctx, p } = await open(width);
    try {
      await openHelp(p);
      const c = await centre(p.locator(QB));
      await p.mouse.click(c.x, c.y, { clickCount: 3 });
      assert.ok(await sheetOpen(p), 'sheet still open after triple-click on QB');
      assert.match(await title(p), /^QB \(/);
      await fire(p, 'sheet-back', 3);
      assert.match(await title(p), /^QB \(/, 'click count 3 on Back is ignored');
      await fire(p, 'sheet-backdrop', 3);
      assert.ok(await sheetOpen(p), 'click count 3 on the dimmed area is ignored');
      // Keyboard Enter on Back (click count 0) still works afterwards.
      await p.locator('#sheet-back').focus();
      await p.keyboard.press('Enter');
      assert.equal(await title(p), 'Help');
      assert.deepEqual(p.errors, []);
    } finally { await ctx.close(); }
  });

  test('T50 tester ' + width + 'px: double-click on the Help (?) and calculator buttons keeps the sheet open', { skip }, async () => {
    const { ctx, p } = await open(width);
    try {
      await p.locator('#fab-help').dblclick();
      assert.ok(await sheetOpen(p), 'Help sheet open');
      assert.equal(await title(p), 'Help');
      await p.keyboard.press('Escape');
      assert.equal(await sheetOpen(p), false);
      await p.locator('#fab-calc').dblclick();
      assert.ok(await sheetOpen(p), 'calculator sheet open');
      assert.equal(await title(p), 'Odds calculator');
      assert.deepEqual(p.errors, []);
    } finally { await ctx.close(); }
  });
}

// Found while testing T50, not covered by its fix: the 2nd click lands on the sheet's Close button (not the dimmed
// area), e.g. "betting lines" on the Learn tab at 390px.
test('T50 tester 390px: double-click on "betting lines" (Learn tab) keeps the sheet open', { skip, todo: 'Close button has no e.detail > 1 guard' }, async () => {
  const { ctx, p } = await open(390);
  try {
    await p.evaluate(() => window.BL.ui.selectTab('learn'));
    const w = p.locator('main .term:visible', { hasText: 'betting lines' }).first();
    await w.scrollIntoViewIfNeeded();
    await w.dblclick();
    assert.ok(await sheetOpen(p), 'sheet still open after double-click on "betting lines"');
  } finally { await ctx.close(); }
});

// Found while testing T50, out of its scope: #menu-backdrop has no guard, so a double-click on the menu button opens
// the menu and the 2nd click closes it again (mouse at 320/390/1280).
test('T50 tester 390px: double-click on the menu button leaves the menu open', { skip, todo: '#menu-backdrop has no e.detail > 1 guard' }, async () => {
  const { ctx, p } = await open(390);
  try {
    await p.locator('#menu-btn').dblclick();
    assert.ok(await menuOpen(p), 'menu still open after double-click on the menu button');
  } finally { await ctx.close(); }
});

// T53: "Open the % odds calculator" in the Help sheet gets the same guard as T50/T51: the 2nd click of a double-click
// (e.detail > 1) is ignored. Repro at 390px: Help, tap "Over/Under", double-click Back. The 1st click goes back to Help,
// the 2nd landed on "Open the % odds calculator" and opened the calculator. Now it stays on Help.
// A single click, a single tap, Enter and Space on the button still open the calculator.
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

test('T53: the source ignores the 2nd click of a double click on "Open the % odds calculator"', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'src', 'ui.js'), 'utf8');
  assert.match(src, /if \(t\.matches\('\[data-open-calc\]'\)\) \{\s*if \(e\.detail > 1\) return;/);
});

let FILE, srv, browser;
async function setup() {
  if (browser) return;
  FILE = path.join(__dirname, '..', '.test-t53-' + process.pid + '.html');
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

const title = async (p) => (await p.textContent('#sheet-title')).trim();
const calcShown = (p) => p.evaluate(() => !!document.querySelector('#sheet-body #calc-odds') && document.getElementById('sheet-title').textContent.trim() === 'Odds calculator');
const openHelp = (p) => p.evaluate(() => document.getElementById('fab-help').click());
const calcBtn = (p) => p.locator('#sheet-body [data-open-calc]');
const fireCalc = (p, detail) => p.evaluate((d) => {
  document.querySelector('#sheet-body [data-open-calc]').dispatchEvent(new MouseEvent('click', { bubbles: true, detail: d }));
}, detail);

for (const width of [320, 390, 1280]) {
  test('T53 browser ' + width + 'px: double-click Back from "Over/Under" opened in Help stays on Help', { skip }, async () => {
    const { ctx, p } = await open(width);
    try {
      await openHelp(p);
      assert.equal(await title(p), 'Help');
      await p.locator('#sheet-body [data-open-term="over-under"]').click();
      assert.equal(await title(p), 'Over/Under');
      await p.waitForTimeout(800); // separate the word click from the double-click
      await p.locator('#sheet-back').dblclick();
      assert.equal(await title(p), 'Help', 'stays on Help');
      assert.equal(await calcShown(p), false, 'calculator not opened');
      assert.deepEqual(p.errors, []);
    } finally { await ctx.close(); }
  });

  test('T53 browser ' + width + 'px: a click with click count 2 on the calculator button is ignored; count 1 opens it', { skip }, async () => {
    const { ctx, p } = await open(width);
    try {
      await openHelp(p);
      await fireCalc(p, 2);
      assert.equal(await title(p), 'Help', 'click count 2 ignored');
      await fireCalc(p, 1);
      assert.ok(await calcShown(p), 'click count 1 opens the calculator');
      assert.deepEqual(p.errors, []);
    } finally { await ctx.close(); }
  });

  test('T53 browser ' + width + 'px: single click, Enter and Space on the calculator button still open it', { skip }, async () => {
    const { ctx, p } = await open(width);
    try {
      await openHelp(p);
      await calcBtn(p).click();
      assert.ok(await calcShown(p), 'single click opens');
      await p.locator('#sheet-back').click();
      assert.equal(await title(p), 'Help', 'Back returns to Help');

      await p.waitForTimeout(800);
      await calcBtn(p).focus();
      await p.keyboard.press('Enter');
      assert.ok(await calcShown(p), 'Enter opens');
      await p.locator('#sheet-back').focus();
      await p.keyboard.press('Enter');
      assert.equal(await title(p), 'Help');

      await calcBtn(p).focus();
      await p.keyboard.press('Space');
      assert.ok(await calcShown(p), 'Space opens');
      assert.deepEqual(p.errors, []);
    } finally { await ctx.close(); }
  });
}

test('T53 browser 390px touch: a single tap on the calculator button opens it', { skip }, async () => {
  const { ctx, p } = await open(390, true);
  try {
    await openHelp(p);
    const b = await calcBtn(p).boundingBox();
    await p.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2);
    await p.waitForTimeout(60);
    assert.ok(await calcShown(p), 'single tap opens');
    assert.deepEqual(p.errors, []);
  } finally { await ctx.close(); }
});

// T50: a fast double-click (or double tap) that opens a word in the sheet no longer closes the sheet or goes Back.
// Before the fix, the 2nd click could land on the dimmed area round the new, shorter sheet (Help (?) -> "QB";
// "Tap for more" on the Learn tab's "Line") and close it, or on the Back button (double-click "Odds" in the
// calculator) and go straight back. Single clicks on the dimmed area and on Back, Enter, Space and Escape still work.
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

test('T50: the source ignores the 2nd click of a double click on the sheet backdrop and on Back', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'src', 'ui.js'), 'utf8');
  assert.match(src, /\$\('#sheet-backdrop'\)\.addEventListener\('click', function \(e\) \{ if \(e\.target\.id === 'sheet-backdrop' && e\.detail <= 1\) closeSheet\(\); \}\);/);
  assert.match(src, /if \(t\.id === 'sheet-back'\) \{\s*if \(e\.detail > 1\) return;/);
});

let FILE, srv, browser;
async function setup() {
  if (browser) return;
  FILE = path.join(__dirname, '..', '.test-t50-' + process.pid + '.html');
  fs.writeFileSync(FILE, buildHtml({ dataFile: path.join(__dirname, 'fixtures', 'app-data.json'), ufcDir: path.join(__dirname, 'fixtures', 'ufc') }));
  srv = await startServer();
  browser = await playwright.chromium.launch();
}
test.after(async () => {
  if (browser) await browser.close();
  if (srv) await srv.close();
  if (FILE) { try { fs.unlinkSync(FILE); } catch (e) { /* gone */ } }
});

async function open(width, height) {
  await setup();
  const ctx = await browser.newContext({ viewport: { width, height: height || 800 } });
  await ctx.route('**/*', (r) => (srv.isOwn(r.request().url()) ? r.continue() : r.abort()));
  await ctx.addInitScript(() => { try { localStorage.setItem('bl-age-ok', 'yes'); localStorage.setItem('fts-tip-dismissed', '1'); } catch (e) { /* none */ } });
  const p = await ctx.newPage();
  p.errors = [];
  p.on('pageerror', (e) => p.errors.push(String(e)));
  await p.goto(srv.urlFor(FILE));
  return { ctx, p };
}

const sheetOpen = (p) => p.evaluate(() => !document.getElementById('sheet-backdrop').hidden);
const title = async (p) => (await p.textContent('#sheet-title')).trim();
// A click straight on the dimmed area (top-left corner, never under the sheet), with a chosen click count.
const backdropClick = (p, detail) => p.evaluate((d) => {
  document.getElementById('sheet-backdrop').dispatchEvent(new MouseEvent('click', { bubbles: true, detail: d }));
}, detail);
const backClick = (p, detail) => p.evaluate((d) => {
  document.getElementById('sheet-back').dispatchEvent(new MouseEvent('click', { bubbles: true, detail: d }));
}, detail);
const openHelp = (p) => p.evaluate(() => document.getElementById('fab-help').click());
const openCalc = (p) => p.evaluate(() => document.getElementById('fab-calc').click());

for (const width of [320, 390, 1280]) {
  test('T50 browser ' + width + 'px: double-click on a Help word keeps the sheet open on that word', { skip }, async () => {
    const { ctx, p } = await open(width);
    try {
      await openHelp(p);
      assert.equal(await title(p), 'Help');
      await p.locator('#sheet-body .words .word[data-open-term="qb"]').dblclick();
      assert.ok(await sheetOpen(p), 'sheet still open after double-click on QB');
      assert.match(await title(p), /^QB \(/);
      // The 2nd click of a double-click is ignored on the dimmed area, whatever the layout.
      await backdropClick(p, 2);
      assert.ok(await sheetOpen(p), 'click with detail 2 on the dimmed area does not close');
      assert.deepEqual(p.errors, []);
    } finally { await ctx.close(); }
  });

  test('T50 browser ' + width + 'px: double-click on Odds in the calculator does not go Back', { skip }, async () => {
    const { ctx, p } = await open(width);
    try {
      await openHelp(p);
      await p.locator('#sheet-body [data-open-calc]').click();
      assert.equal(await title(p), 'Odds calculator');
      await p.locator('#sheet-body .term[data-term="odds"]').dblclick();
      assert.ok(await sheetOpen(p), 'sheet still open');
      assert.match(await title(p), /^Odds/, 'stays on the Odds word');
      assert.notEqual(await title(p), 'Odds calculator');
      await backClick(p, 2);
      assert.match(await title(p), /^Odds \(/, 'click with detail 2 on Back is ignored');
      assert.deepEqual(p.errors, []);
    } finally { await ctx.close(); }
  });

  test('T50 browser ' + width + 'px: single clicks on the dimmed area and on Back still work', { skip }, async () => {
    const { ctx, p } = await open(width);
    try {
      // Single click on Back: Help -> calculator -> Back -> Help.
      await openHelp(p);
      await p.locator('#sheet-body [data-open-calc]').click();
      await p.locator('#sheet-back').click();
      assert.equal(await title(p), 'Help', 'single click on Back');
      // Two separate single clicks on Back each go back one step.
      await p.locator('#sheet-body [data-open-calc]').click();
      await p.locator('#sheet-body .term[data-term="odds"]').click();
      assert.match(await title(p), /^Odds \(/);
      await p.locator('#sheet-back').click();
      assert.equal(await title(p), 'Odds calculator', 'first single click on Back');
      await p.locator('#sheet-back').click();
      assert.equal(await title(p), 'Help', 'second single click on Back');
      // Single click on the dimmed area (real mouse, top-left corner above the sheet) closes.
      await p.mouse.click(2, 2);
      assert.equal(await sheetOpen(p), false, 'single real click on the dimmed area closes');
      // Synthetic single click (detail 1) closes too.
      await openCalc(p);
      await backdropClick(p, 1);
      assert.equal(await sheetOpen(p), false, 'detail 1 on the dimmed area closes');
      assert.deepEqual(p.errors, []);
    } finally { await ctx.close(); }
  });

  test('T50 browser ' + width + 'px: Enter, Space and Escape still work', { skip }, async () => {
    const { ctx, p } = await open(width);
    try {
      await openHelp(p);
      await p.locator('#sheet-body [data-open-calc]').click();
      await p.locator('#sheet-body .term[data-term="odds"]').click();
      await p.locator('#sheet-back').focus();
      await p.keyboard.press('Enter');
      assert.equal(await title(p), 'Odds calculator', 'Enter on Back');
      await p.locator('#sheet-back').focus();
      await p.keyboard.press('Space');
      assert.equal(await title(p), 'Help', 'Space on Back');
      await p.locator('#sheet-body .words .word[data-open-term="qb"]').focus();
      await p.keyboard.press('Enter');
      assert.match(await title(p), /^QB \(/, 'Enter on a Help word');
      await p.keyboard.press('Escape');
      assert.equal(await sheetOpen(p), false, 'Escape closes');
      assert.deepEqual(p.errors, []);
    } finally { await ctx.close(); }
  });
}

for (const width of [390, 1280]) {
  test('T50 browser ' + width + 'px: double-click on "Tap for more" for Line on the Learn tab keeps the sheet open', { skip }, async () => {
    const { ctx, p } = await open(width);
    try {
      await p.evaluate(() => window.BL.ui.selectTab('learn'));
      const W = p.locator('.term[data-term="line"]:visible').first();
      await W.scrollIntoViewIfNeeded();
      await W.hover();
      const more = p.locator('#tooltip:not([hidden]) .tip-more[data-open-term="line"]');
      await more.waitFor();
      await more.dblclick();
      assert.ok(await sheetOpen(p), 'sheet still open after double-click on Tap for more');
      assert.equal(await title(p), 'Line');
      assert.deepEqual(p.errors, []);
    } finally { await ctx.close(); }
  });
}

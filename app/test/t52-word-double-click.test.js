// T52: a word (underlined term) now ignores the 2nd click of a double-click, like Close, Back and Related words do.
// The 2nd click of a double-click on a menu item or on Back used to land on a word on the new screen and open its sheet.
// Single clicks, keyboard Enter/Space (click detail 0) and single touch taps on a word still open its sheet, and so does
// a quick 2nd tap on a word right after a word tap (the browser counts it as a double tap; earlier T27 checks rely on it).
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

test('T52: the source ignores the 2nd click of a double click on a word', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'src', 'ui.js'), 'utf8');
  assert.match(src, /var afterWord = wordClicked;\s*wordClicked = false;/);
  assert.match(src, /if \(t\.matches\('\.term, \.q'\)\) \{[^}]*if \(e\.detail > 1 && !afterWord\) return;\s*wordClicked = true;/);
});

let FILE, srv, browser;
async function setup() {
  if (browser) return;
  FILE = path.join(__dirname, '..', '.test-t52-' + process.pid + '.html');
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
const title = async (p) => (await p.textContent('#sheet-title')).trim();
// Click the first visible word on the page with a given click count (detail).
const fireWord = (p, detail) => p.evaluate((d) => {
  const w = Array.from(document.querySelectorAll('.term')).find((el) => el.offsetParent !== null);
  w.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: d }));
}, detail);

for (const width of [390, 1280]) {
  test('T52 ' + width + 'px: a click with detail 2 on a word opens nothing; detail 1 and detail 0 open the sheet', { skip }, async () => {
    const { ctx, p } = await open(width);
    try {
      await fireWord(p, 2);
      assert.equal(await sheetOpen(p), false, 'detail 2 ignored');
      await fireWord(p, 1);
      assert.ok(await sheetOpen(p), 'detail 1 opens');
      await p.keyboard.press('Escape');
      assert.equal(await sheetOpen(p), false);
      await fireWord(p, 0);
      assert.ok(await sheetOpen(p), 'detail 0 (keyboard) opens');
      await p.keyboard.press('Escape');
      await fireWord(p, 2);
      assert.ok(await sheetOpen(p), 'detail 2 right after a word click (quick word-to-word tap) still opens');
      assert.deepEqual(p.errors, []);
    } finally { await ctx.close(); }
  });

  test('T52 ' + width + 'px: Enter and Space on a word open its sheet; a real single click does too', { skip }, async () => {
    const { ctx, p } = await open(width);
    try {
      const w = p.locator('.term:visible').first();
      await w.focus();
      await p.keyboard.press('Enter');
      assert.ok(await sheetOpen(p), 'Enter opens');
      await p.keyboard.press('Escape');
      await w.focus();
      await p.keyboard.press('Space');
      assert.ok(await sheetOpen(p), 'Space opens');
      await p.keyboard.press('Escape');
      await p.waitForTimeout(300);
      await w.click();
      assert.ok(await sheetOpen(p), 'single click opens');
      assert.deepEqual(p.errors, []);
    } finally { await ctx.close(); }
  });

  test('T52 ' + width + 'px: in the calculator, clicking the Odds word once still opens Odds and Back returns', { skip }, async () => {
    const { ctx, p } = await open(width);
    try {
      await p.evaluate(() => document.getElementById('fab-calc').click());
      assert.equal(await title(p), 'Odds calculator');
      await p.locator('#sheet-body .term[data-term="odds"]').first().click();
      assert.match(await title(p), /^Odds \(/);
      await p.locator('#sheet-back').click();
      assert.equal(await title(p), 'Odds calculator');
      assert.deepEqual(p.errors, []);
    } finally { await ctx.close(); }
  });
}

test('T52 390px touch: a single tap on a word opens its sheet', { skip }, async () => {
  const { ctx, p } = await open(390, true);
  try {
    const b = await p.locator('.term:visible').first().boundingBox();
    await p.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2);
    await p.waitForTimeout(50);
    assert.ok(await sheetOpen(p), 'tap opens');
    assert.deepEqual(p.errors, []);
  } finally { await ctx.close(); }
});

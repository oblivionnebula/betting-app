// T52 (Tess): extra checks on top of t52-word-double-click.test.js.
// - Real double-clicks (mouse) and double taps (touch) on every menu item at 320/390/1280: the 2nd click never opens a
//   word's sheet on the screen that opens.
// - Real double-clicks / double taps / triple-clicks on page words: exactly one sheet opens and Back is not shown
//   (the 2nd click never stacks a 2nd word).
// - The new "last click was a word" flag can't get stuck: a word click, Enter on a word, or an ignored 2nd click,
//   followed by a real double-click on Back or a menu item, still behaves; single clicks on words keep working.
// - A menu-item click followed by word clicks with click count 2 and 3 (a triple-click) opens nothing.
// - Word-to-word quick taps still stack (Odds, then Stake); a count-2 word click right after Back is ignored.
// - One "todo" records a problem outside T52 (reports, never fails the suite): at 390px a double-click on Back from a
//   word opened from the Help sheet goes back to Help, then the 2nd click lands on "Open the % odds calculator" (that
//   button has no e.detail > 1 guard) and opens the calculator.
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
  FILE = path.join(__dirname, '..', '.test-t52t-' + process.pid + '.html');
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
const backShown = (p) => p.evaluate(() => !document.getElementById('sheet-back').hidden);
const title = async (p) => (await p.textContent('#sheet-title')).trim();
// Close everything and wait out the browser's double-click / double-tap window.
async function clear(p) { for (let i = 0; i < 3; i++) await p.keyboard.press('Escape'); await p.waitForTimeout(800); }
// Real double-click (mouse) or double tap (two taps 120 ms apart, touch) at a point.
async function dbl(p, touch, x, y) {
  if (touch) { await p.touchscreen.tap(x, y); await p.waitForTimeout(120); await p.touchscreen.tap(x, y); } else await p.mouse.dblclick(x, y);
  await p.waitForTimeout(80);
}
const centre = (p, sel, i) => p.evaluate(([s, k]) => {
  const e = Array.from(document.querySelectorAll(s)).filter((x) => x.offsetParent)[k];
  if (!e) return null;
  e.scrollIntoView({ block: 'center' });
  const r = e.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2, name: e.getAttribute('data-menu-go') || e.getAttribute('data-term') || e.textContent.trim() };
}, [sel, i]);
// Dispatch a click with a given click count (detail) on the first visible element matching sel.
const fire = (p, sel, detail) => p.evaluate(([s, d]) => {
  const e = Array.from(document.querySelectorAll(s)).find((x) => x.offsetParent !== null);
  e.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: d }));
}, [sel, detail]);

const SETUPS = [[320, true], [390, true], [320, false], [390, false], [1280, false]];

for (const [width, touch] of SETUPS) {
  const at = ' ' + width + 'px ' + (touch ? 'touch' : 'mouse');
  test('T52 tester' + at + ': double-click on every menu item opens no word sheet', { skip, timeout: 120000 }, async () => {
    const { ctx, p } = await open(width, touch);
    try {
      let n = 0;
      for (let i = 0; i < 30; i++) {
        await clear(p);
        await p.evaluate(() => window.BL.ui.selectTab('learn'));
        await p.locator('#menu-btn').click();
        await p.waitForTimeout(500);
        const c = await centre(p, '#menu-panel [data-menu-go]', i);
        if (!c) break;
        await dbl(p, touch, c.x, c.y);
        n++;
        if (await sheetOpen(p)) {
          const t = await title(p);
          // Menu items that open their own sheet (Bet Slip, Help, calculator, disclaimer) are fine; a word's sheet is not.
          assert.match(t, /slip|help|calculator|disclaimer|about/i, 'menu ' + c.name + ' 2nd click opened the word sheet "' + t + '"' + at);
          assert.equal(await backShown(p), false, 'menu ' + c.name + ' 2nd click stacked a word' + at);
        }
      }
      assert.ok(n >= 3, 'menu items found: ' + n + at);
      assert.deepEqual(p.errors, []);
    } finally { await ctx.close(); }
  });

  test('T52 tester' + at + ': double-click on page words opens exactly one sheet, no Back', { skip, timeout: 120000 }, async () => {
    const { ctx, p } = await open(width, touch);
    try {
      let n = 0;
      for (const tab of ['learn', 'calculators', 'ufc']) {
        await p.evaluate((t) => window.BL.ui.selectTab(t), tab);
        for (let i = 0; i < 4; i++) {
          await clear(p);
          const c = await centre(p, '.term', i);
          if (!c) break;
          await dbl(p, touch, c.x, c.y);
          n++;
          assert.ok(await sheetOpen(p), tab + ' word ' + c.name + ' opens' + at);
          assert.equal(await backShown(p), false, tab + ' word ' + c.name + ': 2nd click stacked another sheet' + at);
        }
      }
      assert.ok(n >= 4, 'words found: ' + n + at);
      assert.deepEqual(p.errors, []);
    } finally { await ctx.close(); }
  });

  test('T52 tester' + at + ': the flag never gets stuck (word click / Enter, then a real double-click on Back and on UFC)', { skip, timeout: 60000 }, async () => {
    const { ctx, p } = await open(width, touch);
    try {
      // A single word click, then Escape: the flag is still set. A double-click on Back in the calculator must not reopen Odds.
      await p.locator('.term:visible').first().click();
      assert.ok(await sheetOpen(p));
      await p.keyboard.press('Escape');
      await p.evaluate(() => document.getElementById('fab-calc').click());
      assert.equal(await title(p), 'Odds calculator');
      await p.locator('#sheet-body .term[data-term="odds"]').first().click();
      assert.match(await title(p), /^Odds \(/);
      await p.waitForTimeout(800);
      const b = await centre(p, '#sheet-back', 0);
      await dbl(p, touch, b.x, b.y);
      assert.equal(await title(p), 'Odds calculator', 'Back double-click stays on the calculator' + at);
      // Enter on a word (click count 0) sets the flag too; a following ignored 2nd click must still be ignored.
      await clear(p);
      await p.locator('.term:visible').first().focus();
      await p.keyboard.press('Enter');
      assert.ok(await sheetOpen(p), 'Enter opens' + at);
      await clear(p);
      if (width < 900) {
        await p.locator('#menu-btn').click();
        await p.waitForTimeout(500);
        const u = await centre(p, '[data-menu-go="ufc"]', 0);
        await dbl(p, touch, u.x, u.y);
        assert.equal(await sheetOpen(p), false, 'UFC menu double-click after Enter on a word opens no word sheet' + at);
      }
      // After all that, a plain single click on a word still opens it.
      await clear(p);
      await p.locator('.term:visible').first().click();
      assert.ok(await sheetOpen(p), 'single click on a word still opens' + at);
      assert.deepEqual(p.errors, []);
    } finally { await ctx.close(); }
  });
}

for (const width of [390, 1280]) {
  test('T52 tester ' + width + 'px: triple-click on a page word opens one sheet, no Back', { skip }, async () => {
    const { ctx, p } = await open(width);
    try {
      const c = await centre(p, '.term', 0);
      await p.mouse.click(c.x, c.y, { clickCount: 3 });
      await p.waitForTimeout(80);
      assert.ok(await sheetOpen(p));
      assert.equal(await backShown(p), false);
      assert.deepEqual(p.errors, []);
    } finally { await ctx.close(); }
  });

  test('T52 tester ' + width + 'px: a non-word click then word clicks with count 2 and 3 open nothing; next count-1 click opens', { skip }, async () => {
    const { ctx, p } = await open(width);
    try {
      await fire(p, '.tab[data-tab="learn"]', 1);
      await fire(p, '.term', 2);
      assert.equal(await sheetOpen(p), false, 'count 2 after a tab click ignored');
      await fire(p, '.term', 3);
      assert.equal(await sheetOpen(p), false, 'count 3 after an ignored count 2 ignored');
      await fire(p, '.term', 1);
      assert.ok(await sheetOpen(p), 'next single click opens');
      assert.deepEqual(p.errors, []);
    } finally { await ctx.close(); }
  });

  test('T52 tester ' + width + 'px: quick word-to-word taps still stack (Odds, then Stake); a word right after Back does not', { skip }, async () => {
    const { ctx, p } = await open(width);
    try {
      await p.evaluate(() => document.getElementById('fab-calc').click());
      await fire(p, '#sheet-body .term[data-term="odds"]', 1);
      assert.match(await title(p), /^Odds \(/);
      await p.evaluate(() => document.getElementById('sheet-back').click());
      assert.equal(await title(p), 'Odds calculator');
      // Back was a click (count 1, not a word), so a count-2 word click right after it is the 2nd click of a double-click.
      await fire(p, '#sheet-body .term[data-term="stake"]', 2);
      assert.equal(await title(p), 'Odds calculator', 'count 2 right after Back ignored');
      // Word, then a different word with click count 2 (a quick word-to-word tap): the 2nd word opens on top.
      await fire(p, '#sheet-body .term[data-term="odds"]', 1);
      assert.match(await title(p), /^Odds \(/);
      await p.evaluate(() => { const s = document.querySelector('.term[data-term="stake"]'); s.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 2 })); });
      assert.match(await title(p), /^Stake/, 'quick word-to-word tap opens the 2nd word');
      assert.equal(await backShown(p), true);
      assert.deepEqual(p.errors, []);
    } finally { await ctx.close(); }
  });
}

// Outside T52 (found while testing it): "Open the % odds calculator" in the Help sheet has no e.detail > 1 guard.
test('T52 tester 390px: double-click Back from a word opened in Help stays on Help', { skip, todo: '[data-open-calc] has no e.detail > 1 guard' }, async () => {
  const { ctx, p } = await open(390);
  try {
    await p.evaluate(() => document.getElementById('fab-help').click());
    const helpTitle = await title(p);
    await p.locator('#sheet-body [data-open-term="over-under"]').click();
    assert.equal(await title(p), 'Over/Under');
    await p.waitForTimeout(800);
    await p.locator('#sheet-back').dblclick();
    assert.equal(await title(p), helpTitle, 'stays on Help (2nd click lands on "Open the % odds calculator")');
  } finally { await ctx.close(); }
});

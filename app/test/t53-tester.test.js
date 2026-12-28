// T53 tester (Tess): try to break the e.detail > 1 guard on "Open the % odds calculator" in the Help sheet.
// - Committed index.html matches a fresh build and carries the guard.
// - Real double-click / triple-click (mouse) and double tap (touch) on Back from "Over/Under" opened in Help, at
//   320/390/1280: ends on Help, calculator not opened.
// - A real double-click / triple-click / double tap on the corner "?" button never ends on the calculator.
// - Other ways in are unchanged: the corner "%" button (click, double-click, double tap) and Menu > Odds Calculator
//   (Calculators tab) still open the calculator; a triple-click on "Open the % odds calculator" still opens it.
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

test('T53 tester: committed index.html matches a fresh build and has the guard', () => {
  const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  assert.equal(html, buildHtml(), 'run node app/build.js and commit app/index.html');
  assert.match(html, /if \(t\.matches\('\[data-open-calc\]'\)\) \{\s*if \(e\.detail > 1\) return;/);
});

let FILE, srv, browser;
async function setup() {
  if (browser) return;
  FILE = path.join(__dirname, '..', '.test-t53t-' + process.pid + '.html');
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
  const blocked = [];
  await ctx.route('**/*', (r) => { if (srv.isOwn(r.request().url())) return r.continue(); blocked.push(r.request().url()); return r.abort(); });
  await ctx.addInitScript(() => { try { localStorage.setItem('bl-age-ok', 'yes'); localStorage.setItem('fts-tip-dismissed', '1'); } catch (e) { /* none */ } });
  const p = await ctx.newPage();
  p.errors = [];
  p.blocked = blocked;
  p.on('pageerror', (e) => p.errors.push(String(e)));
  await p.goto(srv.urlFor(FILE));
  return { ctx, p };
}

const title = async (p) => p.evaluate(() => { const h = document.getElementById('sheet-title'); return h && !document.getElementById('sheet-backdrop').hidden ? h.textContent.trim() : null; });
const calcShown = (p) => p.evaluate(() => !document.getElementById('sheet-backdrop').hidden && !!document.querySelector('#sheet-body #calc-odds'));
const center = async (loc) => { const b = await loc.boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
async function multi(p, touch, x, y, n) {
  if (touch) { for (let i = 0; i < n; i++) { if (i) await p.waitForTimeout(120); await p.touchscreen.tap(x, y); } }
  else await p.mouse.click(x, y, { clickCount: n });
  await p.waitForTimeout(80);
}
// Help sheet, then "Over/Under", then wait out the double-click window.
async function toOverUnder(p, touch) {
  await p.evaluate(() => document.getElementById('fab-help').click());
  const w = p.locator('#sheet-body [data-open-term="over-under"]');
  await w.scrollIntoViewIfNeeded();
  const [x, y] = await center(w);
  if (touch) await p.touchscreen.tap(x, y); else await p.mouse.click(x, y);
  assert.equal(await title(p), 'Over/Under');
  await p.waitForTimeout(800);
}

for (const width of [320, 390, 1280]) {
  for (const touch of [false, true]) {
    const how = touch ? 'touch' : 'mouse';
    for (const n of touch ? [2] : [2, 3]) {
      test(`T53 tester ${width}px ${how}: ${n}x on Back from Over/Under (via Help) stays on Help`, { skip }, async () => {
        const { ctx, p } = await open(width, touch);
        try {
          await toOverUnder(p, touch);
          const [x, y] = await center(p.locator('#sheet-back'));
          await multi(p, touch, x, y, n);
          assert.equal(await title(p), 'Help');
          assert.equal(await calcShown(p), false, 'calculator not opened');
          assert.deepEqual(p.errors, []);
        } finally { await ctx.close(); }
      });
    }

    for (const n of touch ? [2] : [2, 3]) {
      test(`T53 tester ${width}px ${how}: ${n}x on the corner ? button never ends on the calculator`, { skip }, async () => {
        const { ctx, p } = await open(width, touch);
        try {
          const [x, y] = await center(p.locator('#fab-help'));
          await multi(p, touch, x, y, n);
          assert.equal(await calcShown(p), false, 'calculator not opened');
          assert.equal(await title(p), 'Help');
          assert.deepEqual(p.errors, []);
        } finally { await ctx.close(); }
      });
    }

    for (const n of [1, 2]) {
      test(`T53 tester ${width}px ${how}: ${n}x on the corner % button opens the calculator (unchanged)`, { skip }, async () => {
        const { ctx, p } = await open(width, touch);
        try {
          const [x, y] = await center(p.locator('#fab-calc'));
          await multi(p, touch, x, y, n);
          assert.ok(await calcShown(p), 'calculator open');
          assert.equal(await title(p), 'Odds calculator');
          assert.deepEqual(p.errors, []);
        } finally { await ctx.close(); }
      });
    }
  }

  test(`T53 tester ${width}px: triple-click on "Open the % odds calculator" still opens it`, { skip }, async () => {
    const { ctx, p } = await open(width);
    try {
      await p.evaluate(() => document.getElementById('fab-help').click());
      const [x, y] = await center(p.locator('#sheet-body [data-open-calc]'));
      await multi(p, false, x, y, 3);
      assert.ok(await calcShown(p), 'calculator open');
      assert.deepEqual(p.errors, []);
    } finally { await ctx.close(); }
  });

  test(`T53 tester ${width}px: Menu > Odds Calculator opens the Calculators tab (unchanged)`, { skip }, async () => {
    const { ctx, p } = await open(width);
    try {
      await p.locator('#menu-btn').click();
      await p.locator('[data-menu-go="calc"]').click();
      await p.waitForTimeout(100);
      assert.equal(await p.locator('#screen-calc').isVisible(), true, 'Calculators screen shown');
      assert.equal(await calcShown(p), false, 'no sheet');
      assert.deepEqual(p.errors, []);
    } finally { await ctx.close(); }
  });
}

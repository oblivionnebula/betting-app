// T45: while the meaning box (#tooltip, role="tooltip") is open, the word it belongs to carries aria-describedby
// "tooltip" so screen readers read the short meaning. Only one word carries it; it goes away on hide, Escape and tab
// switch; any other ids already in aria-describedby are kept. No visual change.
// Served over http by test/serve.js; every outside request is blocked. Fixture data only. Run: node --test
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
  FILE = path.join(__dirname, '..', '.test-t45-' + process.pid + '.html');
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
  await p.evaluate(() => { window.BL.ui.selectTab('learn'); window.BL.ui.selectTab('start'); });
  await p.click('[data-lesson-open="american-odds"]');
  await p.evaluate(() => window.scrollTo(0, 0));
  // Mark two visible words with different meanings as A and B.
  const ok = await p.evaluate(() => {
    const seen = {}, picked = [];
    for (const e of document.querySelectorAll('.term')) {
      const r = e.getBoundingClientRect(), k = e.getAttribute('data-term');
      if (r.height > 0 && !seen[k]) { seen[k] = 1; picked.push(e); }
      if (picked.length === 2) break;
    }
    if (picked.length < 2) return false;
    picked[0].setAttribute('data-t45', 'a'); picked[1].setAttribute('data-t45', 'b');
    return true;
  });
  assert.ok(ok, 'found two different underlined words on screen');
  return { ctx, p };
}

// Which words carry the "tooltip" id, the box state, and the shown word.
const carriers = (p) => p.evaluate(() => Array.from(document.querySelectorAll('[aria-describedby]'))
  .filter((e) => e.getAttribute('aria-describedby').split(/\s+/).indexOf('tooltip') >= 0)
  .map((e) => e.getAttribute('data-t45') || e.outerHTML.slice(0, 60)));
const boxOpen = (p) => p.evaluate(() => !document.getElementById('tooltip').hidden);
const describedby = (p, w) => p.locator('[data-t45="' + w + '"]').getAttribute('aria-describedby');

async function hover(p, w) {
  await p.locator('[data-t45="' + w + '"]').scrollIntoViewIfNeeded();
  const r = await p.locator('[data-t45="' + w + '"]').evaluate((e) => { const b = e.getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2 }; });
  await p.mouse.move(r.x, r.y, { steps: 4 });
}
const focus = (p, w) => p.locator('[data-t45="' + w + '"]').evaluate((e) => e.focus({ preventScroll: true }));

test('T45: the box itself is #tooltip with role="tooltip"', { skip, timeout: 120000 }, async () => {
  const { ctx, p } = await page({ viewport: { width: 1280, height: 800 } });
  assert.equal(await p.evaluate(() => document.querySelectorAll('#tooltip').length), 1, 'one element with id tooltip');
  assert.equal(await p.locator('#tooltip').getAttribute('role'), 'tooltip');
  assert.deepEqual(await carriers(p), [], 'no word carries it before any box opens');
  assert.deepEqual(p.errors, []);
  await ctx.close();
});

test('T45: 1280 mouse: hover sets it, moving to another word moves it, moving away removes it', { skip, timeout: 120000 }, async () => {
  const { ctx, p } = await page({ viewport: { width: 1280, height: 800 } });
  await p.mouse.move(2, 2);
  await hover(p, 'a');
  assert.equal(await boxOpen(p), true, 'box open for A');
  assert.equal(await describedby(p, 'a'), 'tooltip');
  assert.deepEqual(await carriers(p), ['a'], 'only A carries it');

  await p.mouse.move(2, 2); await p.waitForTimeout(350); // box hides after 250ms
  assert.equal(await boxOpen(p), false, 'box hidden after mouse leaves');
  assert.equal(await describedby(p, 'a'), null, 'A no longer carries it');
  assert.deepEqual(await carriers(p), []);

  // Straight from A to B (B's box replaces A's before the hide timer runs).
  await hover(p, 'a');
  await hover(p, 'b');
  assert.equal(await boxOpen(p), true);
  assert.equal(await describedby(p, 'a'), null, 'A lost it');
  assert.equal(await describedby(p, 'b'), 'tooltip', 'B has it');
  assert.deepEqual(await carriers(p), ['b'], 'only B carries it');
  assert.deepEqual(p.errors, []);
  await ctx.close();
});

test('T45: 1280 Escape removes it (box and meaning sheet)', { skip, timeout: 120000 }, async () => {
  const { ctx, p } = await page({ viewport: { width: 1280, height: 800 } });
  await hover(p, 'a');
  assert.deepEqual(await carriers(p), ['a']);
  await p.keyboard.press('Escape');
  assert.equal(await boxOpen(p), false);
  assert.deepEqual(await carriers(p), [], 'Escape on the box clears it');

  // Click opens the sheet; Escape closes it and focus returns to the word, but the box stays shut (T29), so no carrier.
  await p.mouse.move(2, 2); await p.waitForTimeout(350);
  await p.locator('[data-t45="a"]').click();
  assert.equal(await p.locator('#sheet-backdrop').isVisible(), true);
  assert.deepEqual(await carriers(p), [], 'no carrier while the sheet is open');
  await p.keyboard.press('Escape');
  assert.equal(await boxOpen(p), false);
  assert.deepEqual(await carriers(p), [], 'none after Escape closes the sheet');
  assert.deepEqual(p.errors, []);
  await ctx.close();
});

test('T45: 390 phone: keyboard focus sets it, moves with focus, cleared by Escape, tab switch and a tap', { skip, timeout: 120000 }, async () => {
  const { ctx, p } = await page({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  await focus(p, 'a');
  assert.equal(await boxOpen(p), true, 'focus opens the box');
  assert.deepEqual(await carriers(p), ['a']);
  await focus(p, 'b');
  assert.deepEqual(await carriers(p), ['b'], 'focus on B moves it');
  await p.keyboard.press('Escape');
  assert.equal(await boxOpen(p), false);
  assert.deepEqual(await carriers(p), [], 'Escape clears it');

  // Focus moving to something that is not a word hides the box and clears it too.
  await focus(p, 'a');
  assert.deepEqual(await carriers(p), ['a']);
  await p.evaluate(() => document.getElementById('menu-btn').focus());
  assert.equal(await boxOpen(p), false);
  assert.deepEqual(await carriers(p), [], 'focus leaving the word clears it');

  await focus(p, 'a');
  assert.deepEqual(await carriers(p), ['a']);
  await p.evaluate(() => window.BL.ui.selectTab('glossary'));
  assert.equal(await boxOpen(p), false, 'tab switch hides the box');
  assert.deepEqual(await carriers(p), [], 'tab switch clears it');

  // A real tap on a word opens the meaning sheet (no box); no word is left carrying it.
  await p.evaluate(() => { window.BL.ui.selectTab('learn'); window.BL.ui.selectTab('start'); });
  await p.locator('.term:visible').first().tap();
  assert.equal(await p.locator('#sheet-backdrop').isVisible(), true, 'tap opens the sheet');
  assert.deepEqual(await carriers(p), [], 'no carrier after a tap');
  assert.deepEqual(p.errors, []);
  await ctx.close();
});

test('T45: a word\'s own aria-describedby ids are kept; only "tooltip" is added and removed', { skip, timeout: 120000 }, async () => {
  const { ctx, p } = await page({ viewport: { width: 1280, height: 800 } });
  await p.locator('[data-t45="a"]').evaluate((e) => e.setAttribute('aria-describedby', 'note-x'));
  await hover(p, 'a');
  assert.equal(await describedby(p, 'a'), 'note-x tooltip', 'own id kept, tooltip appended');
  await hover(p, 'a'); // opening again never doubles it
  assert.equal(await describedby(p, 'a'), 'note-x tooltip');
  await hover(p, 'b');
  assert.equal(await describedby(p, 'a'), 'note-x', 'moving to B leaves A with only its own id');
  assert.equal(await describedby(p, 'b'), 'tooltip');
  await p.keyboard.press('Escape');
  assert.equal(await describedby(p, 'a'), 'note-x');
  assert.equal(await describedby(p, 'b'), null);
  assert.deepEqual(p.errors, []);
  await ctx.close();
});

test('T45: no visual change: box position and word look are the same with and without the attribute', { skip, timeout: 120000 }, async () => {
  const { ctx, p } = await page({ viewport: { width: 1280, height: 800 } });
  await hover(p, 'a');
  // Both looks are measured in one step, so a running hover colour transition can't make them differ.
  const [withAttr, without] = await p.evaluate(() => {
    const w = document.querySelector('[data-t45="a"]'), b = document.getElementById('tooltip');
    const look = () => {
      const wr = w.getBoundingClientRect(), br = b.getBoundingClientRect(), cs = getComputedStyle(w);
      return JSON.stringify([wr.left, wr.top, wr.width, wr.height, br.left, br.top, br.width, br.height, cs.color, cs.textDecorationLine, cs.outlineStyle]);
    };
    const one = look();
    w.removeAttribute('aria-describedby');
    const two = look();
    w.setAttribute('aria-describedby', 'tooltip');
    return [one, two];
  });
  assert.equal(await describedby(p, 'a'), 'tooltip', 'attribute was set while open');
  assert.equal(without, withAttr, 'same layout and style without the attribute');
  assert.deepEqual(p.errors, []);
  await ctx.close();
});

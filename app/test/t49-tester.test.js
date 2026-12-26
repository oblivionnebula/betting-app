// T49 (Tess): extra checks that a double-click / double tap on a [data-open-term] button never skips ahead.
// Every Related word (first and last of every word) at 320/390/1280 by mouse and by touch; every Glossary list word;
// the tooltip's "Tap for more"; triple-click; Back after a swallowed 2nd click; two slow separate taps still both work.
// Served over http by test/serve.js, outside requests blocked. Fixture data only. Run: node --test
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const glossary = require('../src/glossary.js');
const { buildHtml } = require('../build.js');
const { startServer } = require('./serve.js');

let playwright = null;
try { playwright = require('playwright'); } catch (e) { playwright = null; }
const skip = playwright ? false : 'playwright not available';

const T = glossary.TERMS;
const KEYS = Object.keys(T);

test('T49 Tess: the double-click guard runs before anything else in the [data-open-term] branch', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'src', 'ui.js'), 'utf8');
  const i = src.indexOf("if (t.matches('[data-open-term]')) {");
  assert.ok(i > 0);
  const body = src.slice(i, src.indexOf('return;\n    }', i));
  assert.ok(body.indexOf('e.detail > 1') < body.indexOf('hideTip()'), 'guard before hideTip');
  assert.ok(body.indexOf('e.detail > 1') < body.indexOf('history.push'), 'guard before push');
  // Exactly "> 1": a single click (detail 1) and Enter / Space (detail 0) must still get through.
  assert.match(body, /if \(e\.detail > 1\) return;/);
});

let FILE, srv, browser;
async function setup() {
  if (browser) return;
  FILE = path.join(__dirname, '..', '.test-t49-tess-' + process.pid + '.html');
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
  const opts = { viewport: { width, height: 800 } };
  if (touch) Object.assign(opts, { hasTouch: true, isMobile: true });
  const ctx = await browser.newContext(opts);
  await ctx.route('**/*', (r) => (srv.isOwn(r.request().url()) ? r.continue() : r.abort()));
  await ctx.addInitScript(() => { try { localStorage.setItem('bl-age-ok', 'yes'); localStorage.setItem('fts-tip-dismissed', '1'); } catch (e) { /* none */ } });
  const p = await ctx.newPage();
  p.errors = [];
  p.on('pageerror', (e) => p.errors.push(String(e)));
  await p.goto(srv.urlFor(FILE));
  await p.evaluate(() => window.BL.ui.selectTab('glossary'));
  return { ctx, p };
}

const state = (p) => p.evaluate(() => ({
  open: !document.getElementById('sheet-backdrop').hidden,
  title: document.getElementById('sheet-title').textContent.trim(),
  back: !document.getElementById('sheet-back').hidden,
}));
const reset = (p) => p.evaluate(() => {
  if (!document.getElementById('sheet-backdrop').hidden) document.getElementById('sheet-close').click();
  window.BL.ui.selectTab('glossary');
});

// Double-click (mouse) or two fast taps (touch) on the middle of an element, scrolled to the middle of the screen
// (so it is never under the fixed tab bar). Touch waits first so taps from the previous step don't chain on.
async function dbl(p, loc, touch, times) {
  await loc.evaluate((e) => e.scrollIntoView({ block: 'center' }));
  const b = await loc.boundingBox();
  const x = b.x + b.width / 2, y = b.y + b.height / 2;
  if (touch) { await p.waitForTimeout(600); for (let i = 0; i < (times || 2); i++) await p.touchscreen.tap(x, y); }
  else await p.mouse.click(x, y, { clickCount: times || 2 });
  await p.waitForTimeout(40);
}

async function openFromList(p, k) {
  await reset(p);
  await p.fill('#gloss-search', '');
  await p.locator('.gloss-item[data-open-term="' + k + '"]').click();
  assert.equal((await state(p)).title, T[k].term);
}

for (const [width, touch] of [[320, false], [320, true], [390, true], [1280, false]]) {
  const how = width + 'px ' + (touch ? 'double tap' : 'double-click');

  test('T49 Tess ' + how + ': first and last Related word of every word opens only that word', { skip }, async () => {
    const { ctx, p } = await open(width, touch);
    try {
      const bad = [];
      for (const k of KEYS) {
        const rel = (T[k].related || []).filter((r) => T[r]);
        for (const r of new Set([rel[0], rel[rel.length - 1]].filter(Boolean))) {
          await openFromList(p, k);
          await dbl(p, p.locator('#sheet-body .gloss-related .word[data-open-term="' + r + '"]'), touch);
          const s = await state(p);
          if (!s.open || s.title !== T[r].term) bad.push(k + ' -> ' + r + ': got ' + JSON.stringify(s));
        }
      }
      assert.deepEqual(bad, []);
      assert.deepEqual(p.errors, []);
    } finally { await ctx.close(); }
  });

  test('T49 Tess ' + how + ': a Glossary list word never skips ahead to another word', { skip }, async () => {
    const { ctx, p } = await open(width, touch);
    try {
      const bad = [];
      for (const k of KEYS) {
        await reset(p);
        await p.fill('#gloss-search', '');
        const loc = p.locator('.gloss-item[data-open-term="' + k + '"]');
        if (!(await loc.count())) continue;
        await dbl(p, loc, touch);
        const s = await state(p);
        if (!s.open || s.title !== T[k].term || s.back) bad.push(k + ': ' + JSON.stringify(s));
      }
      assert.deepEqual(bad, []);
      assert.deepEqual(p.errors, []);
    } finally { await ctx.close(); }
  });

  test('T49 Tess ' + how + ': triple tap lands on the tapped word, Back returns, slow taps both navigate', { skip }, async () => {
    const { ctx, p } = await open(width, touch);
    try {
      await openFromList(p, 'receiving-yards');
      await dbl(p, p.locator('#sheet-body .gloss-related .word[data-open-term="receptions"]'), touch, 3);
      assert.deepEqual(await state(p), { open: true, title: T.receptions.term, back: true }, 'triple');
      await p.locator('#sheet-back').click();
      assert.deepEqual(await state(p), { open: true, title: T['receiving-yards'].term, back: false }, 'Back');

      // Two separate taps on the same spot, well apart in time, are two real navigations.
      await openFromList(p, 'juice');
      const first = p.locator('#sheet-body .gloss-related .word').first();
      await first.evaluate((e) => e.scrollIntoView({ block: 'center' }));
      const b = await first.boundingBox();
      const x = b.x + b.width / 2, y = b.y + b.height / 2;
      const k1 = await first.getAttribute('data-open-term');
      if (touch) await p.touchscreen.tap(x, y); else await p.mouse.click(x, y);
      assert.equal((await state(p)).title, T[k1].term, 'first slow tap');
      await p.waitForTimeout(900);
      const k2 = await p.evaluate(([x, y]) => { const e = document.elementFromPoint(x, y); const w = e && e.closest('[data-open-term]'); return w ? w.getAttribute('data-open-term') : null; }, [x, y]);
      if (touch) await p.touchscreen.tap(x, y); else await p.mouse.click(x, y);
      if (k2) assert.equal((await state(p)).title, T[k2].term, 'second slow tap navigates');
      assert.deepEqual(p.errors, []);
    } finally { await ctx.close(); }
  });
}

for (const width of [320, 390, 1280]) {
  test('T49 Tess ' + width + 'px: "Tap for more" double-click never skips ahead; Enter and Space open the word', { skip }, async () => {
    const { ctx, p } = await open(width, false);
    try {
      await p.evaluate(() => window.BL.ui.selectTab('learn'));
      const terms = p.locator('main .term:visible');
      const n = Math.min(await terms.count(), 15);
      assert.ok(n >= 5, 'enough underlined words on the Learn screen');
      const bad = [];
      for (let i = 0; i < n; i++) {
        await p.evaluate(() => { if (!document.getElementById('sheet-backdrop').hidden) document.getElementById('sheet-close').click(); });
        const t = terms.nth(i);
        const k = await t.getAttribute('data-term');
        await t.evaluate((e) => e.scrollIntoView({ block: 'center' }));
        await t.hover();
        const more = p.locator('#tooltip .tip-more');
        await more.waitFor({ state: 'visible' });
        await dbl(p, more, false);
        const s = await state(p);
        // Never another word and never a 2nd sheet. (Closed = the 2nd click hit the dimmed backdrop; reported separately.)
        if (s.back || (s.open && s.title !== T[k].term)) bad.push(k + ': ' + JSON.stringify(s));
      }
      assert.deepEqual(bad, []);

      for (const key of ['Enter', 'Space']) {
        await p.evaluate(() => { if (!document.getElementById('sheet-backdrop').hidden) document.getElementById('sheet-close').click(); });
        const t = terms.first();
        const k = await t.getAttribute('data-term');
        await t.hover();
        await p.locator('#tooltip .tip-more').waitFor({ state: 'visible' });
        await p.locator('#tooltip .tip-more').focus();
        await p.keyboard.press(key);
        assert.deepEqual(await state(p), { open: true, title: T[k].term, back: false }, key);
      }
      assert.deepEqual(p.errors, []);
    } finally { await ctx.close(); }
  });
}

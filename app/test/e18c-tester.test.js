// Tess E18c: independent checks of the lesson 24 "Try it: estimate first" card (spec docs/specs/e18-handicapping-classroom.md, E18c).
// Math redone with plain formulas (not ev.js), awkward input, 1280px, paste, long text, double Enter, live region,
// a saved bl.learn.v1 left byte-for-byte alone, and the built page's markup outside <script> carrying no Team C / D price.
// Run: node --test
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const ev = require('../src/ev.js');
const V = require('../src/lesson-view.js');
const { buildHtml } = require('../build.js');
const { DATA_FILE } = require('./fixture-app.js');

let playwright = null;
try { playwright = require('playwright'); } catch (e) { playwright = null; }
const skip = playwright ? false : 'playwright not available';
const ERROR = 'Type a whole number from 1 to 99, like 50.';
const text = (h) => h.replace(/<[^>]+>/g, '').replace(/&#39;/g, '\'').replace(/&amp;/g, '&');

// Plain formulas, written out by hand: break-even and average per $100 for −130 and +110.
const BE_C = 130 / (130 + 100), BE_D = 100 / (110 + 100);
const WIN_C = 100 * 100 / 130, WIN_D = 110;
const avg = (p, win) => p * win - (1 - p) * 100;
const money = (v) => (v < 0 ? '−' : '+') + '$' + Math.abs(v).toFixed(2);
const pts = (g) => (g < 0 ? '−' : '+') + Math.abs(Math.round(g * 10) / 10).toFixed(1);

// The spec table, copied as text.
const SPEC = [
  ['50', '−6.5 · −$11.54', '50%: +2.4 · +$5.00', 'Team D above'],
  ['52', '−4.5 · −$8.00', '48%: +0.4 · +$0.80', 'Team D above'],
  ['53', '−3.5 · −$6.23', '47%: −0.6 · −$1.30', 'Neither'],
  ['55', '−1.5 · −$2.69', '45%: −2.6 · −$5.50', 'Neither'],
  ['56', '−0.5 · −$0.92', '44%: −3.6 · −$7.60', 'Neither'],
  ['57', '+0.5 · +$0.85', '43%: −4.6 · −$9.70', 'Team C above'],
  ['60', '+3.5 · +$6.15', '40%: −7.6 · −$16.00', 'Team C above']
];

test('Tess E18c: the spec table in the spec file is what this test copies', () => {
  const spec = fs.readFileSync(path.join(__dirname, '..', '..', 'docs', 'specs', 'e18-handicapping-classroom.md'), 'utf8');
  SPEC.forEach((r) => assert.ok(spec.includes('| ' + r.join(' | ') + ' |'), r[0]));
});

test('Tess E18c: all 7 rows recomputed by hand agree with the spec and with the card', () => {
  assert.equal((BE_C * 100).toFixed(2), '56.52'); assert.equal((BE_D * 100).toFixed(2), '47.62');
  assert.equal(WIN_C.toFixed(2), '76.92');
  assert.equal(((BE_C + BE_D) * 100).toFixed(2), '104.14');
  assert.equal((BE_C / (BE_C + BE_D) * 100).toFixed(2), '54.27'); assert.equal((BE_D / (BE_C + BE_D) * 100).toFixed(2), '45.73');
  SPEC.forEach(([x, cCell, dCell, sentence]) => {
    const c = Number(x) / 100, d = 1 - c;
    const mineC = pts((c - BE_C) * 100) + ' · ' + money(avg(c, WIN_C));
    const mineD = Math.round(d * 100) + '%: ' + pts((d - BE_D) * 100) + ' · ' + money(avg(d, WIN_D));
    const mineS = c > BE_C ? 'Team C above' : d > BE_D ? 'Team D above' : 'Neither';
    assert.deepEqual([mineC, mineD, mineS], [cCell, dCell, sentence], 'hand math vs spec at ' + x);
    // The card's step 2 text for the same number.
    const t = text(V.estimateResultHtml(ev.estimateFirst(x)));
    // Gap shown in words (Designer fix): −6.5 → "6.5 under break-even", +2.4 → "2.4 over break-even".
    const words = (g) => g.slice(1) + (g[0] === '−' ? ' under' : ' over') + ' break-even';
    const [cg, ca] = cCell.split(' · '), [, dp, dg, da] = /^(\d+)%: (\S+) · (\S+)$/.exec(dCell);
    assert.ok(t.includes('Team C −130 needs 56.5% · your ' + x + '% · ' + words(cg) + ' · average ' + ca + ' per $100'), x + ' C: ' + t);
    assert.ok(t.includes('Team D +110 needs 47.6% · your ' + dp + '% · ' + words(dg) + ' · average ' + da + ' per $100'), x + ' D: ' + t);
    assert.doesNotMatch(t, /points/);
    assert.ok(t.includes(mineS === 'Neither' ? 'neither side clears' : 'above ' + mineS.replace(' above', '') + '\'s break-even'), x + ' sentence');
    assert.ok(t.includes('With the vig out, the prices say about Team C 54%, Team D 46%. If you\'re far from that, ask what you missed.'));
  });
});

test('Tess E18c: awkward typing', () => {
  const ok = { ' 55 ': 55, '\t55\n': 55, '55%': 55, ' 55% ': 55, '07': 7, '1': 1, '99': 99 };
  Object.entries(ok).forEach(([t, n]) => assert.equal(ev.estimateFirst(t).pct, n, JSON.stringify(t)));
  ['055', '-5', '−5', '1e1', '5 5', '55 %', '%55', '0x1', '1_0', '５５', '٥٥', '0', '00', '100', '55.0', '55,', '½',
    '5'.repeat(10000), ' '.repeat(5000), '55\u200b', 'Infinity', 'NaN', '[]', '{}', true, 55.5, -1]
    .forEach((b) => assert.deepEqual(ev.estimateFirst(b), { ok: false, error: ERROR }, JSON.stringify(String(b)).slice(0, 30)));
  // A real number (not text) in range is fine too.
  assert.equal(ev.estimateFirst(55).pct, 55);
});

test('Tess E18c check 1: the built page, outside <script>, has no Team C / D price before step 2', () => {
  const html = buildHtml({ dataFile: DATA_FILE });
  const noScript = html.replace(/<script[\s\S]*?<\/script>/g, '');
  assert.doesNotMatch(noScript, /Team [CD]/, 'Team C / D appear only in script code');
  assert.doesNotMatch(noScript, /est-result|est-rows|vig out/);
  // Recorded, not a failure: View Source does show the prices inside the app's script (constants and math comment).
  assert.match(html, /Team C −130: 130 ÷ 230/);
  // app/index.html is a fresh build.
  assert.equal(fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8'), buildHtml());
});

// ---- Browser ----
// Served over http (not file://): Chromium sometimes drops file:// localStorage across a reload, which would make the
// "bl.learn.v1 unchanged after reload" check flaky for reasons that have nothing to do with the app.
const http = require('http');
let server = null, HTTP_URL = null;
async function serve() {
  if (server) return HTTP_URL;
  const html = buildHtml({ dataFile: DATA_FILE });
  server = http.createServer((q, r) => { r.writeHead(q.url === '/' ? 200 : 404, { 'content-type': 'text/html; charset=utf-8' }); r.end(q.url === '/' ? html : ''); });
  await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
  HTTP_URL = 'http://127.0.0.1:' + server.address().port + '/';
  return HTTP_URL;
}
test.after(() => { if (server) server.close(); });
const PRICE_DOM = /−130|\+110|56\.5%|47\.6%|Team C 54%|Team D 46%/;
async function setup(browser, width, init) {
  const url = await serve();
  const context = await browser.newContext({ viewport: { width, height: 800 } });
  await context.route('**/*', (r) => (r.request().url().startsWith(url) ? r.continue() : r.abort()));
  await context.addInitScript(init || (() => {}));
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  const go = async () => {
    await page.goto(url);
    if (await page.locator('#age-yes').isVisible().catch(() => false)) await page.click('#age-yes');
    await page.click('.seg[data-tab="start"]');
    await page.click('[data-lesson-open="estimate-vs-price"]');
  };
  await go();
  return { context, page, errors, go };
}
const active = (page) => page.evaluate(() => { const a = document.activeElement; return a.id || a.getAttribute('data-est-again') !== null && 'again' || a.tagName; });
const fits = (page) => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);
const startText = (page) => page.evaluate(() => document.getElementById('start-body').innerText);

const SAVED = JSON.stringify({ lessons: { 'what-odds-mean': { done: true, quizBest: 2 } }, other: { keep: 1 } });
for (const width of [320, 390, 1280]) {
  test('Tess E18c browser ' + width + 'px: paste, long text, weird input, double Enter, live region, Start over focus, reload, bl.learn.v1 untouched', { skip }, async () => {
    const browser = await playwright.chromium.launch();
    try {
      const { context, page, errors, go } = await setup(browser, width, () => { try { localStorage.setItem('bl-age-ok', 'yes'); } catch (e) { /* none */ } });
      // A brand-new visitor has no saved lessons; give this one some, then reload.
      await page.evaluate((s) => localStorage.setItem('bl.learn.v1', s), SAVED);
      await go();
      const before = await page.evaluate(() => JSON.stringify(Object.entries(localStorage).sort()));
      const field = page.locator('#est-pct'), save = page.locator('[data-est-save]'), out = page.locator('#est-out');
      assert.equal(await field.inputValue(), '');
      assert.doesNotMatch(await startText(page), PRICE_DOM);
      assert.equal(await page.getAttribute('#est-out', 'aria-live'), 'polite');

      // Weird input in the real field: all show the error and no price.
      for (const bad of ['055', '-5', '1e1', '5 5', '5'.repeat(3000), '55.5']) {
        await field.fill(bad);
        await save.click();
        assert.equal((await out.innerText()).trim(), ERROR, width + ' ' + bad.slice(0, 10));
        assert.doesNotMatch(await startText(page), PRICE_DOM);
        assert.ok(await fits(page), width + ': long text does not push the page sideways');
      }
      // Spaces around the number are fine.
      await field.fill(' 55 ');
      await save.click();
      assert.match(await out.innerText(), /You wrote: Team C 55%, Team D 45%\./);
      assert.equal(await active(page), 'est-result', 'focus on the result, inside the live region');
      assert.equal(await page.evaluate(() => document.getElementById('est-out').contains(document.getElementById('est-result'))), true);
      assert.ok(await fits(page));

      // Start over: focus in the empty field.
      await page.click('[data-est-again]');
      assert.equal(await active(page), 'est-pct');
      assert.equal(await field.inputValue(), '');
      assert.doesNotMatch(await startText(page), PRICE_DOM);

      // Paste "60" (insertText is what a paste puts in the field), then a fast double Enter = one step.
      await page.keyboard.insertText('60');
      await page.keyboard.press('Enter');
      await page.keyboard.press('Enter');
      assert.match(await out.innerText(), /above Team C's break-even/);
      assert.equal(await field.count(), 0, 'still step 2 after two Enters');
      assert.equal(await active(page), 'est-result');

      // Keyboard only back to step 1: Tab to Start over, Space.
      for (let i = 0; i < 12 && (await active(page)) !== 'again'; i++) await page.keyboard.press('Tab');
      assert.equal(await active(page), 'again');
      await page.keyboard.press('Space');
      assert.equal(await active(page), 'est-pct');

      // Double tap on Save with a good number, then on Start over: one step each.
      await field.fill('50');
      await save.dblclick();
      assert.match(await out.innerText(), /above Team D's break-even/);
      await page.locator('[data-est-again]').dblclick();
      assert.equal(await field.count(), 1); assert.equal((await out.innerText()).trim(), '');

      // Buttons 44px+.
      assert.ok((await save.boundingBox()).height >= 44);
      await field.fill('53'); await save.click();
      assert.ok((await page.locator('[data-est-again]').boundingBox()).height >= 44);

      // Nothing saved: storage byte-for-byte the same, also after reload; field empty after reload.
      assert.equal(await page.evaluate(() => JSON.stringify(Object.entries(localStorage).sort())), before);
      await go();
      assert.equal(await field.inputValue(), '');
      assert.equal(await page.evaluate(() => localStorage.getItem('bl.learn.v1')), SAVED);
      assert.equal(await page.evaluate(() => JSON.stringify(Object.entries(localStorage).sort())), before);
      assert.deepEqual(errors, []);
      await context.close();
    } finally { await browser.close(); }
  });
}

test('Tess E18c browser: storage blocked (getItem/setItem throw), card works for the visit and Mark as done still works', { skip }, async () => {
  const browser = await playwright.chromium.launch();
  try {
    const { page, errors } = await setup(browser, 390, () => {
      Storage.prototype.getItem = function () { throw new Error('blocked'); };
      Storage.prototype.setItem = function () { throw new Error('blocked'); };
    });
    await page.fill('#est-pct', '57');
    await page.click('[data-est-save]');
    assert.match(await page.locator('#est-out').innerText(), /above Team C's break-even/);
    await page.click('[data-est-again]');
    assert.equal(await page.locator('#est-pct').inputValue(), '');
    await page.click('[data-lesson-done]');
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});

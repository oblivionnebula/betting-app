// T46 (Tess): edge cases for odds.formatMoney commas, every caller, and the 320px Payout tile before vs after.
// Updated for T47: the 320px Payout tile check now asserts the number fits (T47 fixed the overflow).
// Served over http by test/serve.js; every outside request is blocked. Fixture data only. Run: node --test test/t46-tester.test.js
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const odds = require('../src/odds.js');
const parlay = require('../src/parlay.js');
const compare = require('../src/compare.js');
const { buildHtml } = require('../build.js');
const { startServer } = require('./serve.js');

let playwright = null;
try { playwright = require('playwright'); } catch (e) { playwright = null; }
const skip = playwright ? false : 'playwright not available';

const old = (n) => '$' + n.toFixed(2); // formatMoney before T46

// ---- Unit ----
test('under $1,000 the output is byte-identical to before (sweep of 0.00 .. 999.99)', () => {
  for (let c = 0; c < 100000; c += 7) { const n = c / 100; assert.equal(odds.formatMoney(n), old(n), 'value ' + n); }
  for (const n of [0, -0, 0.004, 0.005, 0.01, 1.005, 0.1 + 0.2, 90.9090909, 190.9090909, 999.99, 999.994999, 1e-7]) {
    assert.equal(odds.formatMoney(n), old(n), 'value ' + n);
  }
});

test('-0 shows $0.00, as before', () => {
  assert.equal(odds.formatMoney(-0), '$0.00');
});

test('rounding up across a comma boundary: 999.995 -> $1,000.00, 9999.995 -> $10,000.00', () => {
  assert.equal((999.995).toFixed(2), '1000.00'); // today's rounding
  assert.equal(odds.formatMoney(999.995), '$1,000.00');
  assert.equal(odds.formatMoney(9999.995), '$10,000.00');
});

test('removing the commas gives back exactly the old toFixed(2) text (1,000 .. 1e20)', () => {
  const vals = [1000, 1000.004, 1234.5, 9999.99, 10000, 99999.99, 100000, 999999.99, 1e6, 1500000, 2200000, 123456789.12, 1e9, 1e15, 1e20];
  for (let i = 0; i < 2000; i++) vals.push(Math.round(Math.random() * 1e12) / 100);
  for (const n of vals) {
    const s = odds.formatMoney(n);
    assert.match(s, /^\$\d{1,3}(,\d{3})*\.\d{2}$/, 'shape ' + n);
    assert.equal(s.replace(/,/g, ''), old(n), 'value ' + n);
  }
});

test('negatives: commas added, same "$-1,234.50" shape as parlay.formatMoney (no caller passes negatives today)', () => {
  assert.equal(odds.formatMoney(-1234.5), '$-1,234.50');
  assert.equal(odds.formatMoney(-1234.5), parlay.formatMoney(-1234.5));
  assert.equal(odds.formatMoney(-999.99), old(-999.99));
  assert.equal(odds.formatMoney(-1000000), '$-1,000,000.00');
});

test('NaN / Infinity / 1e21+ keep their old text (never "undefined")', () => {
  for (const n of [NaN, Infinity, -Infinity, 1e21, 1e22, 1e300]) {
    assert.doesNotMatch(odds.formatMoney(n), /undefined/, 'value ' + n);
    assert.equal(odds.formatMoney(n), old(n), 'value ' + n);
  }
});

test('% calculator with a giant (but accepted) price never says "undefined"', () => {
  const r = odds.calculate('+1000000000000000000000', '1000');
  assert.ok(r.ok, 'odds parser accepts the 22-digit price');
  assert.doesNotMatch(r.sentence, /undefined/);
  const big = odds.calculate('+1' + '0'.repeat(307), '1000000'); // profit overflows to Infinity
  assert.ok(big.ok);
  assert.doesNotMatch(big.sentence, /undefined/);
});

test('calculate: max stake sentence and totals at the allowed limit', () => {
  const r = odds.calculate('+120', '1000000');
  assert.match(r.sentence, /you risk \$1,000,000\.00 to win \$1,200,000\.00\./);
  assert.equal(odds.formatMoney(r.total), '$2,200,000.00');
  // the stake parser still reads a comma'd amount (copy-paste of our own output)
  assert.equal(odds.parseStake('$1,000.00'), 1000);
});

test('Compare two prices and Same bet, two lines: "Profit on $100" cells get commas; −110 unchanged', () => {
  const r = compare.compare('Moneyline', '-110', '+150000', '50');
  assert.ok(r.ok);
  const h = compare.resultHtml(r);
  assert.match(h, /<td class="num">\$90\.91<\/td><td class="num">\$150,000\.00<\/td>/);
  const l = compare.compareLines('spread', '-2.5', '-110', '-3', '+150000');
  if (l && l.ok) assert.match(compare.linesResultHtml(l), /\$150,000\.00/);
});

// ---- Browser ----
let srv, browser;
const files = [];
async function setup() {
  if (browser) return;
  srv = await startServer();
  browser = await playwright.chromium.launch();
}
function writeBuild(tag) {
  const html = buildHtml({ dataFile: path.join(__dirname, 'fixtures', 'app-data.json'), ufcDir: path.join(__dirname, 'fixtures', 'ufc') });
  const f = path.join(__dirname, '..', '.test-t46t-' + tag + '-' + process.pid + '.html');
  fs.writeFileSync(f, html);
  files.push(f);
  return f;
}
// "Before T46" rendering: swap in the old formatter at runtime (ui.js looks up BL.odds.formatMoney on every update).
function useOldFormatter(p) {
  return p.evaluate(() => { window.BL.odds.formatMoney = (n) => '$' + n.toFixed(2); });
}
test.after(async () => {
  if (browser) await browser.close();
  if (srv) await srv.close();
  for (const f of files) { try { fs.unlinkSync(f); } catch (e) { /* gone */ } }
});

async function open(file, width) {
  await setup();
  const ctx = await browser.newContext({ viewport: { width, height: 800 } });
  await ctx.route('**/*', (r) => (srv.isOwn(r.request().url()) ? r.continue() : r.abort()));
  await ctx.addInitScript(() => { try { localStorage.setItem('bl-age-ok', 'yes'); localStorage.setItem('fts-tip-dismissed', '1'); } catch (e) { /* none */ } });
  const p = await ctx.newPage();
  p.errors = [];
  p.on('pageerror', (e) => p.errors.push(String(e)));
  await p.goto(srv.urlFor(file));
  await p.evaluate(() => window.BL.ui.selectTab('calculators'));
  return { ctx, p };
}
function setSliders(p, oddsText, stake) {
  return p.evaluate(([want, st]) => {
    const oi = document.querySelector('#sl-odds'), si = document.querySelector('#sl-stake');
    si.value = st; si.dispatchEvent(new Event('input', { bubbles: true }));
    for (let i = +oi.min; i <= +oi.max; i++) {
      oi.value = i; oi.dispatchEvent(new Event('input', { bubbles: true }));
      if (document.querySelector('#ro-odds').textContent === want) return true;
    }
    return false;
  }, [oddsText, stake]);
}
function measure(p) {
  return p.evaluate(() => {
    const dd = document.querySelector('#ro-pay'), tile = dd.parentElement;
    const t = tile.getBoundingClientRect();
    const cs = getComputedStyle(tile);
    const contentRight = t.right - parseFloat(cs.paddingRight);
    // Text width from a Range, not the dd box: since T47 the dd can be much wider than its text.
    const range = document.createRange(); range.selectNodeContents(dd);
    const tr = range.getBoundingClientRect();
    return {
      text: dd.textContent, font: getComputedStyle(dd).fontSize,
      textW: Math.round(tr.width * 10) / 10,
      pastPadding: Math.round((tr.right - contentRight) * 10) / 10,
      pastTile: Math.round((tr.right - t.right) * 10) / 10,
      pageScrollW: document.documentElement.scrollWidth,
    };
  });
}

test('browser: 320px Payout tile, before vs after the comma: both fit inside the tile since T47; page must not scroll sideways', { skip }, async (t) => {
  const res = {};
  for (const [tag, oldF] of [['before', true], ['after', false]]) {
    const { ctx, p } = await open(writeBuild(tag), 320);
    try {
      if (oldF) await useOldFormatter(p);
      assert.ok(await setSliders(p, '+300', 500));
      res[tag] = await measure(p);
      assert.deepEqual(p.errors, []);
    } finally { await ctx.close(); }
  }
  t.diagnostic('before ' + JSON.stringify(res.before));
  t.diagnostic('after  ' + JSON.stringify(res.after));
  assert.equal(res.before.text, '$2000.00');
  assert.equal(res.after.text, '$2,000.00');
  assert.ok(res.after.pageScrollW <= 320, 'no sideways scroll at 320px');
  // Before T47 "$2000.00" spilled ~20px past the tile padding here (the follow-up this test first documented).
  // T47 gives Payout its own row on phones, so now both texts must sit inside the tile padding.
  assert.ok(res.before.pastPadding <= 0.5, 'old "$2000.00" fits inside the tile padding after T47 (' + res.before.pastPadding + 'px past)');
  assert.ok(res.after.pastPadding <= 0.5, '"$2,000.00" fits inside the tile padding after T47 (' + res.after.pastPadding + 'px past)');
});

test('browser: % calculator with a giant price shows no "undefined" on screen', { skip }, async () => {
  const { ctx, p } = await open(writeBuild('giant'), 390);
  try {
    await p.click('#fab-calc');
    await p.fill('#calc-odds', '+1000000000000000000000');
    await p.fill('#calc-stake', '1000');
    const txt = await p.textContent('#calc-out');
    assert.doesNotMatch(txt, /undefined/);
  } finally { await ctx.close(); }
});

test('browser: Calculators cheat table "Profit on $100" unchanged (all under $1,000)', { skip }, async () => {
  const { ctx, p } = await open(writeBuild('cheat'), 390);
  try {
    const cells = await p.$$eval('#be-table tbody tr td:last-child', (els) => els.map((e) => e.textContent));
    assert.deepEqual(cells, ['$50.00', '$66.67', '$83.33', '$86.96', '$90.91', '$100.00', '$120.00', '$150.00', '$200.00']);
    assert.deepEqual(p.errors, []);
  } finally { await ctx.close(); }
});

test('browser: the shipped app/index.html (as Nebula opens it) formats money with commas and keeps old text for NaN/Infinity/1e21+', { skip }, async () => {
  await setup();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 800 } });
  await ctx.route('**/*', (r) => (srv.isOwn(r.request().url()) ? r.continue() : r.abort()));
  await ctx.addInitScript(() => { try { localStorage.setItem('bl-age-ok', 'yes'); } catch (e) { /* none */ } });
  const p = await ctx.newPage();
  try {
    await p.goto(srv.urlFor(path.join(__dirname, '..', 'index.html')));
    const out = await p.evaluate(() => [2000, 999.995, 1234.5, 190.9090909, NaN, Infinity, -Infinity, 1e21, 1e300].map((n) => window.BL.odds.formatMoney(n)));
    assert.deepEqual(out, ['$2,000.00', '$1,000.00', '$1,234.50', '$190.91', '$NaN', '$Infinity', '$-Infinity', '$1e+21', '$1e+300']);
  } finally { await ctx.close(); }
});

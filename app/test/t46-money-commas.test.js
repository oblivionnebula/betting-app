// T46: odds.formatMoney writes thousands commas ($2,000.00), same rounding as toFixed(2), and matches parlay.formatMoney.
// Browser part: Calculators sliders, the % calculator and "Compare two prices" show the commas; no sideways scroll at 320px.
// Served over http by test/serve.js; every outside request is blocked. Fixture data only. Run: node --test
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const odds = require('../src/odds.js');
const parlay = require('../src/parlay.js');
const { buildHtml } = require('../build.js');
const { startServer } = require('./serve.js');

let playwright = null;
try { playwright = require('playwright'); } catch (e) { playwright = null; }
const skip = playwright ? false : 'playwright not available';

// ---- Unit ----
test('formatMoney: commas every three digits, two decimals, same rounding as toFixed(2)', () => {
  assert.equal(odds.formatMoney(0), '$0.00');
  assert.equal(odds.formatMoney(0.01), '$0.01');
  assert.equal(odds.formatMoney(100), '$100.00');
  assert.equal(odds.formatMoney(190.9090909), '$190.91');
  assert.equal(odds.formatMoney(999.99), '$999.99');
  const r = (999.995).toFixed(2); // today's rounding, whatever it is
  assert.equal(odds.formatMoney(999.995), r === '1000.00' ? '$1,000.00' : '$' + r);
  assert.equal(odds.formatMoney(1000), '$1,000.00');
  assert.equal(odds.formatMoney(1234.5), '$1,234.50');
  assert.equal(odds.formatMoney(1000000), '$1,000,000.00');
  assert.equal(odds.formatMoney(2200000), '$2,200,000.00');
});

test('formatMoney: NaN, Infinity and 1e21+ fall back to plain toFixed(2), never ".undefined"', () => {
  assert.equal(odds.formatMoney(NaN), '$NaN');
  assert.equal(odds.formatMoney(Infinity), '$Infinity');
  assert.equal(odds.formatMoney(1e22), '$1e+22');
  assert.equal(odds.formatMoney(-1e21), '$-1e+21');
});

test('calculate: the sentence uses commas for big stakes', () => {
  const r = odds.calculate('-110', '1000');
  assert.ok(r.ok);
  assert.match(r.sentence, /\$1,000\.00/);
  assert.match(r.sentence, /\$909\.09/);
});

test('formatMoney matches parlay.formatMoney so the two cannot drift apart', () => {
  for (const n of [0, 0.5, 0.01, 90.91, 190.91, 999.99, 1000, 1228.33, 150000, 1000000, 2200000]) {
    assert.equal(odds.formatMoney(n), parlay.formatMoney(n), 'value ' + n);
  }
});

// ---- Browser ----
let FILE, srv, browser;
async function setup() {
  if (browser) return;
  FILE = path.join(__dirname, '..', '.test-t46-' + process.pid + '.html');
  fs.writeFileSync(FILE, buildHtml({ dataFile: path.join(__dirname, 'fixtures', 'app-data.json'), ufcDir: path.join(__dirname, 'fixtures', 'ufc') }));
  srv = await startServer();
  browser = await playwright.chromium.launch();
}
test.after(async () => {
  if (browser) await browser.close();
  if (srv) await srv.close();
  if (FILE) { try { fs.unlinkSync(FILE); } catch (e) { /* gone */ } }
});

async function open(width) {
  await setup();
  const ctx = await browser.newContext({ viewport: { width, height: 800 } });
  await ctx.route('**/*', (r) => (srv.isOwn(r.request().url()) ? r.continue() : r.abort()));
  await ctx.addInitScript(() => { try { localStorage.setItem('bl-age-ok', 'yes'); localStorage.setItem('fts-tip-dismissed', '1'); } catch (e) { /* none */ } });
  const p = await ctx.newPage();
  p.errors = [];
  p.on('pageerror', (e) => p.errors.push(String(e)));
  await p.goto(srv.urlFor(FILE));
  await p.evaluate(() => window.BL.ui.selectTab('calculators'));
  return { ctx, p };
}

// Moves the sliders the way a drag does (value + input event) until the odds read e.g. "+300".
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

test('browser: sliders +300 / $500 show Payout $2,000.00; −110 / $100 still $190.91 (check 1)', { skip }, async () => {
  const { ctx, p } = await open(390);
  try {
    assert.ok(await setSliders(p, '+300', 500), 'slider reaches +300');
    assert.equal(await p.textContent('#ro-pay'), '$2,000.00');
    assert.match(await p.textContent('#sl-sentence'), /\$500\.00[\s\S]*\$1,500\.00/);
    assert.ok(await setSliders(p, '−110', 100), 'slider reaches −110');
    assert.equal(await p.textContent('#ro-pay'), '$190.91');
    assert.deepEqual(p.errors, []);
  } finally { await ctx.close(); }
});

test('browser: % calculator shows commas for big stakes (checks 2 and 3)', { skip }, async () => {
  const { ctx, p } = await open(390);
  try {
    await p.click('#fab-calc');
    await p.fill('#calc-odds', '-110');
    await p.fill('#calc-stake', '1000');
    const dds = () => p.$$eval('#calc-out .calc-results dd', (els) => els.map((e) => e.textContent));
    let v = await dds();
    assert.equal(v[1], '$909.09');
    assert.equal(v[2], '$1,909.09');
    assert.match(await p.textContent('#calc-out p'), /you risk \$1,000\.00 to win \$909\.09/);
    await p.fill('#calc-odds', '+120');
    await p.fill('#calc-stake', '1000000');
    v = await dds();
    assert.equal(v[1], '$1,200,000.00');
    assert.equal(v[2], '$2,200,000.00');
    assert.deepEqual(p.errors, []);
  } finally { await ctx.close(); }
});

test('browser: Compare two prices shows $150,000.00 for +150000; −110 still $90.91 (check 4)', { skip }, async () => {
  const { ctx, p } = await open(390);
  try {
    await p.fill('#cmp-a', '-110');
    await p.fill('#cmp-b', '+150000');
    await p.fill('#cmp-pct', '50');
    const row = await p.$$eval('#cmp-out tr', (trs) => {
      const tr = trs.find((t) => /Profit on \$100/.test(t.textContent));
      return tr ? Array.from(tr.querySelectorAll('td')).map((td) => td.textContent) : null;
    });
    assert.ok(row, 'found the "Profit on $100" row');
    assert.deepEqual(row, ['$90.91', '$150,000.00']);
    assert.deepEqual(p.errors, []);
  } finally { await ctx.close(); }
});

test('browser: 320px with Payout $2,000.00 does not scroll sideways (check 5)', { skip }, async () => {
  const { ctx, p } = await open(320);
  try {
    assert.ok(await setSliders(p, '+300', 500));
    assert.equal(await p.textContent('#ro-pay'), '$2,000.00');
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= 320), 'no sideways scroll at 320px');
  } finally { await ctx.close(); }
});

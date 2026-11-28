// Expected value lesson (E3): awkward inputs and extra checks added by the Tester.
// Bad odds / % / stake never crash or show NaN; plus prices and stake changes; streak cross-check;
// browser: storage blocked, blank inputs + Simulate, double-click, huge stake at 390px.
// Run: node --test
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const { pathToFileURL } = require('url');
const odds = require('../src/odds.js');
const ev = require('../src/ev.js');
const V = require('../src/lesson-view.js');

let playwright = null;
try { playwright = require('playwright'); } catch (e) { playwright = null; }
const skip = playwright ? false : 'playwright not available';
const FILE_URL = pathToFileURL(path.join(__dirname, '..', 'index.html')).href;
const near = (a, b, d) => assert.ok(Math.abs(a - b) < (d || 0.005), a + ' ≈ ' + b);
const BAD = /NaN|undefined|Infinity|null/;

test('bad odds always give ODDS_ERROR, never a number', () => {
  ['0', '+50', '-99', '+99', '-0', 'abc', '', '   ', '+', '--110', '-110.5', '1e3', null, undefined].forEach((o) => {
    const r = ev.calculate(o, '100', '55');
    assert.equal(r.ok, false, String(o));
    assert.equal(r.error, odds.ODDS_ERROR, String(o));
    assert.doesNotMatch(V.evResultHtml(r), BAD);
  });
});

test('bad win % (0, 100, >100, negative, text, blank) and bad stake (0, negative, too big, text) get a message', () => {
  ['0', '100', '101', '250', '-5', '-0.5', 'abc', '', 'NaN', 'Infinity', '55..5'].forEach((p) =>
    assert.equal(ev.calculate('-110', '100', p).error, ev.PCT_ERROR, p));
  ['0', '-5', '-100', '1000000.01', '99999999999', 'abc', '', 'Infinity'].forEach((s) =>
    assert.equal(ev.calculate('-110', s, '55').error, odds.STAKE_ERROR, s));
});

test('plus prices and stake changes', () => {
  const plus = ev.calculate('+150', '100', '45'); // 0.45 × 150 − 0.55 × 100 = 12.50
  near(plus.perBet, 12.5);
  near(plus.low, 5); near(plus.high, 20);
  assert.match(plus.verdict, /\+EV: 5\.0 points above its 40\.0% break-even/);
  near(ev.calculate('+120', '50', '50').perBet, 0.5 * 60 - 0.5 * 50);
  // EV scales with the stake.
  const base = ev.calculate('-110', '100', '55').perBet;
  near(ev.calculate('-110', '10', '55').perBet, base / 10);
  near(ev.calculate('-110', '1,000', '55').perBet, base * 10);
  near(ev.calculate('-110', '$1,000,000', '55').perBet, base * 10000, 0.01);
  near(ev.calculate('-110', '0.01', '55').perBet, base / 10000, 1e-6);
  // Even money at 50% = $0.00, and the ±3 range is symmetric.
  const even = ev.calculate('+100', '100', '50');
  assert.equal(ev.signedMoney(even.perBet), '$0.00');
  near(even.low, -6); near(even.high, 6);
  // The high end stops at 100%.
  near(ev.calculate('-110', '100', '99').high, odds.profit(-110, 100));
});

test('valid extremes never show NaN / undefined in the results or simulation html', () => {
  const oddsList = ['-110', '+100', '-100', '+150', '-10000', '+10000', '+1000000'];
  const stakes = ['0.01', '100', '1000000'];
  const pcts = ['0.5', '1', '50', '99', '99.9'];
  oddsList.forEach((o) => stakes.forEach((s) => pcts.forEach((p) => {
    const r = ev.calculate(o, s, p);
    assert.equal(r.ok, true, [o, s, p].join());
    [r.perBet, r.per100, r.low, r.high].forEach((n) => assert.ok(Number.isFinite(n)));
    assert.doesNotMatch(V.evResultHtml(r), BAD, [o, s, p].join());
    const sim = ev.simulate(r.odds, r.stake, r.p, 100, 9);
    assert.doesNotMatch(V.evSimHtml(sim, r), BAD, [o, s, p].join());
  })));
});

test('simulation: worst losing streak matches a brute-force replay of the same seed; 0 bets is safe', () => {
  [1, 2, 99, 123456].forEach((seed) => {
    const sim = ev.simulate(-110, 100, 0.3, 500, seed);
    const next = ev.rng(seed);
    let worst = 0, run = 0, wins = 0;
    for (let i = 0; i < 500; i++) { if (next() < 0.3) { wins++; run = 0; } else { run++; worst = Math.max(worst, run); } }
    assert.equal(sim.worstStreak, worst, 'seed ' + seed);
    assert.equal(sim.wins, wins);
  });
  const none = ev.simulate(-110, 100, 0.55, 0, 1);
  assert.deepEqual([none.bets, none.wins, none.winPct, none.profit, none.worstStreak], [0, 0, 0, 0, 0]);
  assert.deepEqual(ev.simulate(-110, 100, 0.55, 100, 0), ev.simulate(-110, 100, 0.55, 100, 0), 'seed 0 is repeatable too');
});

async function openEv(browser, init) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await context.route('**/*', (r) => (r.request().url().startsWith('file:') ? r.continue() : r.abort()));
  await context.addInitScript(init);
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(FILE_URL);
  await page.click('.seg[data-tab="start"]');
  await page.click('[data-lesson-open="expected-value"]');
  return { page, errors };
}

test('browser: storage blocked — EV lesson, calculator, simulation and Mark as done still work', { skip }, async () => {
  const browser = await playwright.chromium.launch();
  try {
    const { page, errors } = await openEv(browser, () => {
      try { localStorage.setItem('bl-age-ok', 'yes'); } catch (e) { /* none */ }
      const boom = () => { throw new Error('blocked'); };
      Storage.prototype.getItem = function (k) { return k === 'bl-age-ok' ? 'yes' : boom(); };
      Storage.prototype.setItem = boom;
      Storage.prototype.removeItem = boom;
    });
    await page.fill('#ev-odds', '-110');
    await page.fill('#ev-pct', '55');
    assert.match(await page.textContent('#ev-out'), /EV per bet\s*\+\$5\.00/);
    await page.click('[data-ev-sim="500"]');
    assert.match(await page.textContent('#ev-sim-out'), /500 made-up bets/);
    await page.click('[data-lesson-done]');
    assert.match(await page.textContent('#lesson-end'), /lasts until you close the page/);
    await page.click('#lesson-end [data-lesson-back]');
    assert.match(await page.locator('[data-lesson-open="expected-value"]').innerText(), /Done$/);
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});

test('browser: blank inputs + Simulate shows a message; double-click is safe; huge stake fits 390px; touch targets', { skip }, async () => {
  const browser = await playwright.chromium.launch();
  try {
    const { page, errors } = await openEv(browser, () => { try { localStorage.setItem('bl-age-ok', 'yes'); } catch (e) { /* none */ } });
    assert.match(await page.textContent('#ev-out'), /Type the odds and your estimated win %/);
    await page.click('[data-ev-sim="100"]');
    assert.match(await page.textContent('#ev-sim-out'), /Odds need to look like/);
    await page.fill('#ev-odds', '-110');
    await page.fill('#ev-pct', '120');
    assert.match(await page.textContent('#ev-out'), /estimated win % needs to be a number/);
    await page.fill('#ev-pct', '55');
    await page.fill('#ev-stake', '-5');
    assert.match(await page.textContent('#ev-out'), /Stake needs to be/);
    await page.fill('#ev-stake', '1000000');
    assert.match(await page.textContent('#ev-out'), /\+\$50,000\.00/);
    await page.dblclick('[data-ev-sim="1000"]');
    const txt = await page.textContent('#ev-sim-out');
    assert.equal((txt.match(/made-up bets/g) || []).length, 1, 'one result, not two');
    assert.doesNotMatch(await page.textContent('#ev-tool'), /NaN|undefined/);
    for (const sel of ['#ev-odds', '#ev-stake', '#ev-pct', '[data-ev-sim="100"]', '[data-ev-sim="500"]', '[data-ev-sim="1000"]', '[data-ev-again]']) {
      assert.ok((await page.locator(sel).boundingBox()).height >= 44, sel + ' is 44px+');
    }
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= 390), 'fits 390 wide');
    assert.match(await page.locator('.rg-footer').innerText(), /21\+[\s\S]*1-800-GAMBLER/);
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});

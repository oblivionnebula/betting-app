// Calculators > "Compare two prices" (spec E5): math, verdicts, errors, HTML, and acceptance check 5 in the browser.
// Run: node --test
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const { pathToFileURL } = require('url');
const odds = require('../src/odds.js');
const ev = require('../src/ev.js');
const C = require('../src/compare.js');

let playwright = null;
try { playwright = require('playwright'); } catch (e) { playwright = null; }
const skip = playwright ? false : 'playwright not available';
const FILE_URL = pathToFileURL(path.join(__dirname, '..', 'index.html')).href;
const near = (a, b, d) => assert.ok(Math.abs(a - b) < (d || 0.005), a + ' ≈ ' + b);

// ---- Math and verdicts ----
test('compare: −110 vs +105 at 50% = break-evens 52.4% / 48.8%, profits $90.91 / $105, values −$4.55 / +$2.50; +105 better', () => {
  const r = C.compare('Moneyline', '-110', '+105', '50');
  assert.equal(r.ok, true);
  assert.equal(odds.formatPct(r.rows[0].breakEven), '52.4%');
  assert.equal(odds.formatPct(r.rows[1].breakEven), '48.8%');
  near(r.rows[0].profit, 90.91);
  near(r.rows[1].profit, 105);
  // value = p × profit − (1 − p) × 100
  near(r.rows[0].value, 0.5 * (10000 / 110) - 50);
  assert.equal(ev.signedMoney(r.rows[0].value), '−$4.55');
  assert.equal(ev.signedMoney(r.rows[1].value), '+$2.50');
  assert.equal(r.better, 1);
  assert.equal(r.clears, true);
  assert.equal(r.verdict, 'At your 50% guess, +105 is the better price: it needs only 48.8% to break even.');
  assert.equal(r.caveat, 'If your guess is wrong, this answer changes.');
});

test('compare: spec sentence at 55%; order of A and B does not matter', () => {
  assert.equal(C.compare('Spread', '-110', '+105', '55').verdict, 'At your 55% guess, +105 is the better price: it needs only 48.8% to break even.');
  const r = C.compare('Spread', '+105', '−110', '55%');
  assert.equal(r.better, 0);
  assert.equal(r.verdict, 'At your 55% guess, +105 is the better price: it needs only 48.8% to break even.');
  assert.equal(C.compare('Total', '-120', '-110', '60').verdict, 'At your 60% guess, −110 is the better price: it needs only 52.4% to break even.');
});

test('compare: both below break-even -> "neither price clears"; right at break-even does not clear', () => {
  const r = C.compare('Total', '-110', '-120', '50');
  assert.equal(r.verdict, 'At your guess, neither price clears break-even.');
  assert.equal(r.clears, false);
  assert.equal(r.caveat, 'If your guess is wrong, this answer changes.');
  assert.equal(C.compare('Moneyline', '-100', '-110', '50').verdict, 'At your guess, neither price clears break-even.');
});

test('compare: equal prices (same number, or −100 vs +100) say they pay the same', () => {
  const r = C.compare('Moneyline', '-110', '−110', '55');
  assert.equal(r.better, -1);
  assert.equal(r.verdict, 'At your 55% guess, both prices pay the same: each needs 52.4% to break even.');
  assert.equal(C.compare('Moneyline', '-100', '+100', '55').verdict, 'At your 55% guess, both prices pay the same: each needs 50.0% to break even.');
  assert.equal(C.compare('Moneyline', '+150', '+150', '30').verdict, 'At your guess, neither price clears break-even.');
});

test('compare: bad odds use ODDS_ERROR (and say which box); bad % uses the EV message; unknown bet type -> Moneyline', () => {
  for (const bad of ['', '50', '0', 'abc', '-99', '1.5']) {
    assert.deepEqual(C.compare('Moneyline', bad, '+105', '50'), { ok: false, field: 'a', error: odds.ODDS_ERROR });
    assert.deepEqual(C.compare('Moneyline', '-110', bad, '50'), { ok: false, field: 'b', error: odds.ODDS_ERROR });
  }
  for (const bad of ['', '0', '100', 'x']) assert.deepEqual(C.compare('Moneyline', '-110', '+105', bad), { ok: false, field: 'pct', error: ev.PCT_ERROR });
  assert.equal(C.compare('Parlay', '-110', '+105', '50').betType, 'Moneyline');
  assert.deepEqual(C.BET_TYPES, ['Moneyline', 'Spread', 'Total']);
});

test('HTML: form has the four inputs and the guess note; result has the table, verdict and caveat; no real book names', () => {
  const f = C.formHtml();
  for (const id of ['cmp-type', 'cmp-a', 'cmp-b', 'cmp-pct']) assert.match(f, new RegExp('id="' + id + '"'));
  assert.match(f, /Price at Book A/);
  assert.match(f, /Price at Book B/);
  assert.match(f, /Your estimated chance it wins/);
  assert.match(f, /This is your guess, not a fact\./);
  const h = C.resultHtml(C.compare('Moneyline', '-110', '+105', '50'));
  assert.match(h, /Profit on \$100[\s\S]*\$90\.91[\s\S]*\$105\.00/);
  assert.match(h, /52\.4%[\s\S]*48\.8%/);
  assert.match(h, /Estimated value per \$100[\s\S]*−\$4\.55[\s\S]*\+\$2\.50/);
  assert.match(h, /Book B <span class="compare-odds">\+105<\/span><span class="compare-best">Better price/);
  assert.match(h, /If your guess is wrong, this answer changes\./);
  assert.doesNotMatch(C.resultHtml(C.compare('Total', '-110', '-120', '50')), /Better price/, 'no "better" tag when neither clears');
  assert.match(C.resultHtml({ ok: false, error: odds.ODDS_ERROR }), /Odds need to look like/);
  assert.doesNotMatch(f + h, /BetMGM|DraftKings|FanDuel|Caesars|https?:/i);
});

// ---- Browser: acceptance check 5 ----
test('browser: acceptance 5 — −110 vs +105 at 50% shows 52.4% and 48.8%, +105 better, and the caveat; keyboard, 390px, 44px', { skip }, async () => {
  const browser = await playwright.chromium.launch();
  try {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    await context.route('**/*', (r) => (r.request().url().startsWith('file:') ? r.continue() : r.abort()));
    await context.addInitScript(() => { try { localStorage.setItem('bl-age-ok', 'yes'); } catch (e) { /* none */ } });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.goto(FILE_URL);
    // Reached the same way as the odds calculator: ≡ menu > Odds Calculator.
    await page.click('#menu-btn');
    await page.click('[data-menu-go="calc"]');
    assert.equal(await page.textContent('#compare-title'), 'Compare two prices');
    assert.ok(await page.locator('#compare-card').isVisible());
    assert.match(await page.textContent('#cmp-out'), /Type both prices/);

    // Keyboard only: Tab through bet type, Book A, Book B, your %.
    await page.focus('#cmp-type');
    await page.keyboard.press('ArrowDown'); // Spread (label only)
    await page.keyboard.press('Tab');
    assert.equal(await page.evaluate(() => document.activeElement.id), 'cmp-a');
    await page.keyboard.type('−110');
    await page.keyboard.press('Tab');
    assert.equal(await page.evaluate(() => document.activeElement.id), 'cmp-b');
    await page.keyboard.type('+105');
    await page.keyboard.press('Tab');
    assert.equal(await page.evaluate(() => document.activeElement.id), 'cmp-pct');
    await page.keyboard.type('50');
    const out = await page.textContent('#cmp-out');
    assert.match(out, /52\.4%/);
    assert.match(out, /48\.8%/);
    assert.match(out, /At your 50% guess, \+105 is the better price: it needs only 48\.8% to break even\./);
    assert.match(out, /If your guess is wrong, this answer changes\./);
    assert.match(out, /Same (Spread|Moneyline) bet/);
    assert.match(await page.textContent('#compare-card'), /This is your guess, not a fact\./);

    // Invalid odds -> the app's usual odds message, box marked.
    await page.fill('#cmp-b', '50');
    assert.match(await page.textContent('#cmp-out'), /Odds need to look like −110 or \+120/);
    assert.equal(await page.getAttribute('#cmp-b', 'aria-invalid'), 'true');
    await page.fill('#cmp-b', '+105');
    assert.equal(await page.getAttribute('#cmp-b', 'aria-invalid'), null);

    const small = await page.$$eval('#compare-card input, #compare-card select, #compare-card button', (els) =>
      els.map((e) => { const r = e.getBoundingClientRect(); return { id: e.id || e.className, h: r.height, w: r.width }; }).filter((r) => r.h < 44 || r.w < 44));
    assert.deepEqual(small, [], '44px targets');
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= 390), 'fits 390 wide');
    assert.match(await page.locator('.rg-footer').innerText(), /1-800-GAMBLER/, 'footer stays');
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});

// ---- Tester additions (E5 edge cases) ----
test('tester: one price clears and the other does not -> the clearing price is named; exact break-even does not clear', () => {
  const r = C.compare('Moneyline', '-110', '+105', '50');
  assert.ok(r.rows[1].value > 0 && r.rows[0].value < 0);
  assert.equal(r.better, 1);
  // +100 needs exactly 50%: a 50% guess is break-even, value $0.00, not "better".
  const e = C.compare('Moneyline', '+100', '-110', '50');
  assert.equal(e.clears, false);
  assert.equal(ev.signedMoney(e.rows[0].value), '$0.00');
  assert.equal(e.verdict, 'At your guess, neither price clears break-even.');
  // value per $100 = p × profit − (1 − p) × 100 at a non-round guess
  const v = C.compare('Total', '+150', '-200', '42.5');
  near(v.rows[0].value, 0.425 * 150 - 0.575 * 100);
  near(v.rows[1].value, 0.425 * 50 - 0.575 * 100);
});

test('tester: bad % (negative, >100, text, blank) and bad odds (+50, −99, text, blank) never give NaN', () => {
  for (const bad of ['-5', '150', '100.5', 'abc', ' ', '55..5']) assert.equal(C.compare('Moneyline', '-110', '+105', bad).field, 'pct');
  for (const bad of ['+50', '-99', '0', 'ten', ' ', '+']) assert.equal(C.compare('Moneyline', '-110', bad, '50').error, odds.ODDS_ERROR);
  assert.equal(C.compare('Moneyline', undefined, null, undefined).ok, false);
  assert.doesNotMatch(C.resultHtml(C.compare('Moneyline', '+1000000', '-1000000', '50')), /NaN|Infinity|undefined/);
});

test('tester browser: 360px, huge odds, glossary term, no sideways scroll', { skip }, async () => {
  const browser = await playwright.chromium.launch();
  try {
    const context = await browser.newContext({ viewport: { width: 360, height: 780 }, hasTouch: true, isMobile: true });
    await context.route('**/*', (r) => (r.request().url().startsWith('file:') ? r.continue() : r.abort()));
    await context.addInitScript(() => { try { localStorage.setItem('bl-age-ok', 'yes'); } catch (e) { /* none */ } });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.goto(FILE_URL);
    await page.click('#menu-btn');
    await page.click('[data-menu-go="calc"]');
    const cases = [['-110', '+105', '50'], ['+1000000', '-110', '50'], ['+99999999999999999999', '-99999999999999999999', '50']];
    for (const [a, b, pct] of cases) {
      await page.fill('#cmp-a', a); await page.fill('#cmp-b', b); await page.fill('#cmp-pct', pct);
      assert.doesNotMatch(await page.textContent('#cmp-out'), /NaN|Infinity|undefined/);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= 360), 'fits 360 wide with ' + a + ' / ' + b);
    }
    await page.fill('#cmp-a', '-110'); await page.fill('#cmp-b', '+105'); await page.fill('#cmp-pct', '50');
    await page.locator('#cmp-out .term[data-term="break-even"]').focus();
    await page.keyboard.press('Enter');
    assert.equal(await page.locator('#sheet-backdrop').isVisible(), true, 'Break-even opens the glossary');
    assert.match(await page.locator('.rg-footer').innerText(), /1-800-GAMBLER/);
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});

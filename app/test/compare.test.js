// Calculators > "Compare two prices" (spec E5): math, verdicts, errors, HTML, and acceptance check 5 in the browser.
// Run: node --test
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const odds = require('../src/odds.js');
const ev = require('../src/ev.js');
const C = require('../src/compare.js');

let playwright = null;
try { playwright = require('playwright'); } catch (e) { playwright = null; }
const skip = playwright ? false : 'playwright not available';
const { FILE_URL } = require('./fixture-app.js'); // frozen data, see fixture-app.js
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

// ---- E11: "Same bet, two lines" (spec docs/specs/e11-price-compare-v2.md) ----
const L = (kind, a, ao, b, bo) => C.compareLines(kind, a, ao, b, bo);
const cell = (r, i) => r.rows.map((row) => row.results[i] + ' ' + ev.signedMoney(row.money[i]));
const labels = (r) => r.rows.map((row) => row.label);

test('E11 worked prices: break-even and profit on $100', () => {
  const want = { '-125': ['55.6%', 80], '+105': ['48.8%', 105], '-110': ['52.4%', 90.91], '+100': ['50.0%', 100], '-130': ['56.5%', 76.92], '-120': ['54.5%', 83.33] };
  for (const o of Object.keys(want)) {
    const r = L('spread', '-2.5', o, '-3.5', o);
    assert.equal(odds.formatPct(r.lines[0].breakEven), want[o][0]);
    near(r.lines[0].profit, want[o][1]);
  }
});

test('E11 Ex 1: −2.5 at −125 vs −3.5 at +105', () => {
  const r = L('spread', '-2.5', '-125', '−3.5', '+105');
  assert.equal(r.ok, true);
  assert.deepEqual(r.rows.map((x) => x.x), [2, 3, 4]);
  assert.deepEqual(labels(r), ['Team A wins by 2', 'Team A wins by 3', 'Team A wins by 4']);
  assert.deepEqual(cell(r, 0), ['loss −$100.00', 'win +$80.00', 'win +$80.00']);
  assert.deepEqual(cell(r, 1), ['loss −$100.00', 'loss −$100.00', 'win +$105.00']);
  assert.deepEqual(r.lines.map((l) => l.label), ['−2.5', '−3.5']);
  assert.deepEqual(r.differ, ['Team A wins by 3']);
  assert.equal(r.friendlier, 0);
  assert.equal(r.summary, 'Different results only when: Team A wins by 3. Every other final score gives the same result on both.');
  assert.equal(r.priceNote, '−2.5 is the friendlier number but costs more: −2.5 at −125 needs 55.6% to break even; −3.5 at +105 needs 48.8%.');
  assert.equal(r.caveat, 'Which is the better deal depends on how often games land on the numbers in between. That\'s an estimate, and it can be wrong.');
});

test('E11 Ex 2: −3 at −110 vs −3.5 at +105 (the push)', () => {
  const r = L('spread', '-3', '-110', '-3.5', '+105');
  assert.deepEqual(r.rows.map((x) => x.x), [2, 3, 4]);
  assert.deepEqual(cell(r, 0), ['loss −$100.00', 'push $0.00', 'win +$90.91']);
  assert.deepEqual(cell(r, 1), ['loss −$100.00', 'loss −$100.00', 'win +$105.00']);
  assert.deepEqual(r.differ, ['Team A wins by 3']);
  assert.equal(r.priceNote, '−3 is the friendlier number but costs more: −3 at −110 needs 52.4% to break even; −3.5 at +105 needs 48.8%.');
});

test('E11: a 3-point win -> −2.5 wins, −3 pushes, −3.5 loses', () => {
  const at3 = (line) => L('spread', line, '-110', line === '-3' ? '-4' : '-3', '-110').rows.find((x) => x.x === 3).results[0];
  assert.equal(at3('-2.5'), 'win');
  assert.equal(at3('-3'), 'push');
  assert.equal(at3('-3.5'), 'loss');
});

test('E11 Ex 3: underdog +2.5 at −110 vs +3.5 at −130', () => {
  const r = L('spread', '+2.5', '-110', '+3.5', '-130');
  assert.deepEqual(r.rows.map((x) => x.x), [-4, -3, -2]);
  assert.deepEqual(labels(r), ['Team A loses by 4', 'Team A loses by 3', 'Team A loses by 2']);
  assert.deepEqual(cell(r, 0), ['loss −$100.00', 'loss −$100.00', 'win +$90.91']);
  assert.deepEqual(cell(r, 1), ['loss −$100.00', 'win +$76.92', 'win +$76.92']);
  assert.deepEqual(r.differ, ['Team A loses by 3']);
  assert.equal(r.friendlier, 1);
  assert.equal(r.priceNote, '+3.5 is the friendlier number but costs more: +3.5 at −130 needs 56.5% to break even; +2.5 at −110 needs 52.4%.');
});

test('E11 Ex 4: Over 44.5 at −110 vs Over 45 at +100', () => {
  const r = L('over', '44.5', '-110', '45', '+100');
  assert.deepEqual(labels(r), ['44 total points', '45 total points', '46 total points']);
  assert.deepEqual(r.lines.map((l) => l.label), ['Over 44.5', 'Over 45']);
  assert.deepEqual(cell(r, 0), ['loss −$100.00', 'win +$90.91', 'win +$90.91']);
  assert.deepEqual(cell(r, 1), ['loss −$100.00', 'push $0.00', 'win +$100.00']);
  assert.deepEqual(r.differ, ['45 total points']);
  assert.equal(r.friendlier, 0);
  assert.equal(r.priceNote, 'Over 44.5 is the friendlier number but costs more: Over 44.5 at −110 needs 52.4% to break even; Over 45 at +100 needs 50.0%.');
});

test('E11 Ex 5: Under 44.5 at −110 vs Under 45 at −120', () => {
  const r = L('under', '44.5', '-110', '45', '-120');
  assert.deepEqual(r.rows.map((x) => x.x), [44, 45, 46]);
  assert.deepEqual(cell(r, 0), ['win +$90.91', 'loss −$100.00', 'loss −$100.00']);
  assert.deepEqual(cell(r, 1), ['win +$83.33', 'push $0.00', 'loss −$100.00']);
  assert.deepEqual(r.differ, ['45 total points']);
  assert.equal(r.friendlier, 1);
  assert.equal(r.priceNote, 'Under 45 is the friendlier number but costs more: Under 45 at −120 needs 54.5% to break even; Under 44.5 at −110 needs 52.4%.');
});

test('E11 Ex 6: same price -> friendlier line is never worse', () => {
  const r = L('spread', '-2.5', '-110', '-3', '-110');
  assert.deepEqual(cell(r, 0), ['loss −$100.00', 'win +$90.91', 'win +$90.91']);
  assert.deepEqual(cell(r, 1), ['loss −$100.00', 'push $0.00', 'win +$90.91']);
  assert.deepEqual(r.differ, ['Team A wins by 3']);
  assert.equal(r.priceNote, '−2.5 is the friendlier number and pays at least as much, so it is never worse here.');
});

test('E11 Ex 7: two whole numbers −3 vs −4 -> 4 rows, two differ', () => {
  const r = L('spread', '-3', '-110', '-4', '-110');
  assert.deepEqual(r.rows.map((x) => x.x), [2, 3, 4, 5]);
  assert.deepEqual(r.rows.map((x) => x.results), [['loss', 'loss'], ['push', 'loss'], ['win', 'push'], ['win', 'win']]);
  assert.deepEqual(cell(r, 1)[2], 'push $0.00');
  assert.equal(r.summary, 'Different results only when: Team A wins by 3, Team A wins by 4. Every other final score gives the same result on both.');
});

test('E11 Ex 8: across zero +0.5 vs −0.5 -> Tie game differs, never "-0"', () => {
  const r = L('spread', '+0.5', '-110', '-0.5', '-110');
  assert.deepEqual(r.rows.map((x) => x.x), [-1, 0, 1]);
  assert.ok(Object.is(r.rows[1].x, 0), 'x is +0, not -0');
  assert.deepEqual(labels(r), ['Team A loses by 1', 'Tie game', 'Team A wins by 1']);
  assert.deepEqual(r.rows[1].results, ['win', 'loss']);
  assert.deepEqual(r.differ, ['Tie game']);
  const h = C.linesResultHtml(r);
  assert.doesNotMatch(h, /-0\b|−0(?!\.)/);
  assert.deepEqual(L('spread', '0', '-110', '-1', '-110').lines[0].label, '0');
});

test('E11 parseLine: signs, dashes, spaces, zero, .5 only, ranges', () => {
  assert.equal(C.parseLine('−2.5', 'spread'), -2.5);
  assert.equal(C.parseLine(' – 3 ', 'spread'), -3);
  assert.equal(C.parseLine('+30', 'spread'), 30);
  for (const z of ['0', '+0', '-0']) assert.ok(Object.is(C.parseLine(z, 'spread'), 0), z);
  for (const bad of ['2.5', '−2.25', '−31', 'abc', '', '+', '-30.5']) assert.equal(C.parseLine(bad, 'spread'), null, bad);
  assert.equal(C.parseLine('44.5', 'over'), 44.5);
  assert.equal(C.parseLine('100', 'under'), 100);
  for (const bad of ['0', '100.5', '+44.5', '44.3', '-45', '0.5']) assert.equal(C.parseLine(bad, 'over'), null, bad);
  assert.equal(C.parseLine(undefined, 'spread'), null);
});

test('E11 errors: right message and field, checked in order', () => {
  for (const bad of ['2.5', '−2.25', '−31', 'abc']) {
    assert.deepEqual(L('spread', bad, '-110', '-3.5', '-110'), { ok: false, field: 'a', error: C.LINE_ERROR_SPREAD });
    assert.deepEqual(L('spread', '-3.5', '-110', bad, '-110'), { ok: false, field: 'b', error: C.LINE_ERROR_SPREAD });
  }
  for (const bad of ['0', '100.5', '+44.5', '44.3']) {
    assert.deepEqual(L('over', bad, '-110', '45', '-110'), { ok: false, field: 'a', error: C.LINE_ERROR_TOTAL });
    assert.deepEqual(L('under', '45', '-110', bad, '-110'), { ok: false, field: 'b', error: C.LINE_ERROR_TOTAL });
  }
  assert.deepEqual(L('spread', '-2.5', '50', '-3.5', '-110'), { ok: false, field: 'a-odds', error: odds.ODDS_ERROR });
  assert.deepEqual(L('spread', '-2.5', '-110', '-3.5', '50'), { ok: false, field: 'b-odds', error: odds.ODDS_ERROR });
  assert.deepEqual(L('spread', '-2.5', '-110', '−2.5', '+105'), { ok: false, field: 'b', error: C.SAME_LINE_ERROR });
  assert.deepEqual(L('spread', '-2.5', '-110', '-6', '+105'), { ok: false, field: 'b', error: C.GAP_ERROR });
  const ok = L('spread', '-2.5', '-110', '-5.5', '+105');
  assert.equal(ok.ok, true);
  assert.deepEqual(ok.rows.map((x) => x.x), [2, 3, 4, 5, 6]);
  assert.equal(L('moneyline', '-2.5', '-110', '-3', '-110').kind, 'spread', 'unknown kind -> spread');
  assert.equal(C.SAME_LINE_ERROR, 'Pick two different lines. For one line at two prices, use Compare two prices above.');
  assert.equal(C.GAP_ERROR, 'Keep the two lines within 3 points of each other.');
  assert.equal(C.LINE_ERROR_SPREAD, 'Spread lines look like −2.5 or +3: a sign, then a whole number or .5, up to 30.');
  assert.equal(C.LINE_ERROR_TOTAL, 'Totals look like 44.5 or 45: a whole number or .5, from 1 to 100.');
  for (const r of [L('spread', undefined, null, undefined, null), L('over', '1', '+1000000', '4', '-1000000')]) {
    assert.doesNotMatch(C.linesResultHtml(r), /NaN|Infinity|undefined/);
  }
});

test('E11 HTML: form ids, teaching bullets, table cells, differ rows, no verdict tag, no banned words', () => {
  const plain = require('../src/plain.js');
  const f = C.linesFormHtml();
  for (const id of ['lines-card', 'ln-kind', 'ln-a', 'ln-a-odds', 'ln-b', 'ln-b-odds', 'ln-out']) assert.match(f, new RegExp('id="' + id + '"'));
  assert.match(f, /<option value="spread">Spread \(Team A\)<\/option><option value="over">Total: Over<\/option><option value="under">Total: Under<\/option>/);
  assert.match(f, /Type two lines and their prices to see where they differ\./);
  assert.match(f, /🧠 Learning moment/);
  assert.match(f, /data-term="line">line<\/button> = a different bet\./);
  assert.match(f, /data-term="push">push<\/button> \(money back\)/);
  assert.match(f, /data-term="half-point">hook<\/button>\. It makes a tie with the line impossible\./);
  assert.match(f, /Made-up teams and practice prices only\. Nothing here places a bet\./);
  const r = L('spread', '-2.5', '-125', '-3.5', '+105');
  const h = C.linesResultHtml(r);
  assert.match(h, /Same bet at two made-up lines, on a \$100 bet\./);
  assert.match(h, /−2\.5 <span class="compare-odds">−125<\/span>/);
  assert.match(h, /Profit on \$100[\s\S]*\$80\.00[\s\S]*\$105\.00/);
  assert.match(h, /data-term="break-even">Break-even[\s\S]*55\.6%[\s\S]*48\.8%/);
  assert.match(h, /<tr class="ln-differ"><th scope="row">Team A wins by 3<\/th><td class="num ln-win">Win \+\$80\.00<\/td><td class="num ln-loss">Loss −\$100\.00<\/td><\/tr>/);
  assert.equal((h.match(/ln-differ/g) || []).length, 1);
  assert.match(C.linesResultHtml(L('over', '44.5', '-110', '45', '+100')), /ln-push">Push \$0\.00/);
  assert.match(h, /class="compare-verdict">−2\.5 is the friendlier number but costs more/);
  assert.match(h, /🧠 Which is the better deal depends/);
  assert.doesNotMatch(f + h, /Better price|better bet|BetMGM|DraftKings|FanDuel|Caesars|https?:/i);
  assert.equal(plain.bannedIn(f + h), null);
  assert.match(C.linesResultHtml(L('spread', '-2.5', '-110', '-2.5', '-110')), /Pick two different lines/);
});

test('browser: E11 acceptance 2–5 — keyboard, Win/Loss cells, Over push, same-line error, glossary, 320/390px', { skip }, async () => {
  const browser = await playwright.chromium.launch();
  try {
    for (const width of [390, 320]) {
      const context = await browser.newContext({ viewport: { width, height: 800 }, hasTouch: true, isMobile: true });
      await context.route('**/*', (r) => (r.request().url().startsWith('file:') ? r.continue() : r.abort()));
      await context.addInitScript(() => { try { localStorage.setItem('bl-age-ok', 'yes'); } catch (e) { /* none */ } });
      const page = await context.newPage();
      const errors = [];
      page.on('pageerror', (e) => errors.push(String(e)));
      await page.goto(FILE_URL);
      await page.click('#menu-btn');
      await page.click('[data-menu-go="calc"]');
      assert.equal(await page.textContent('#lines-title'), 'Same bet, two lines');
      assert.match(await page.textContent('#ln-out'), /Type two lines/);

      await page.focus('#ln-kind');
      await page.keyboard.press('Tab');
      assert.equal(await page.evaluate(() => document.activeElement.id), 'ln-a');
      await page.keyboard.type('−2.5');
      await page.keyboard.press('Tab');
      assert.equal(await page.evaluate(() => document.activeElement.id), 'ln-a-odds');
      await page.keyboard.type('-125');
      await page.keyboard.press('Tab');
      assert.equal(await page.evaluate(() => document.activeElement.id), 'ln-b');
      await page.keyboard.type('-3.5');
      await page.keyboard.press('Tab');
      assert.equal(await page.evaluate(() => document.activeElement.id), 'ln-b-odds');
      await page.keyboard.type('+105');
      const row = await page.locator('#ln-out tr.ln-differ').innerText();
      assert.match(row, /Team A wins by 3[\s\S]*Win \+\$80\.00[\s\S]*Loss −\$100\.00/);
      const out = await page.textContent('#ln-out');
      assert.match(out, /55\.6%[\s\S]*48\.8%/);
      assert.ok(await page.evaluate((w) => document.documentElement.scrollWidth <= w, width), 'fits ' + width);

      await page.selectOption('#ln-kind', 'over');
      await page.fill('#ln-a', '44.5'); await page.fill('#ln-a-odds', '-110'); await page.fill('#ln-b', '45'); await page.fill('#ln-b-odds', '+100');
      assert.match(await page.locator('#ln-out tr.ln-differ').innerText(), /45 total points[\s\S]*Win \+\$90\.91[\s\S]*Push \$0\.00/);

      await page.selectOption('#ln-kind', 'spread');
      await page.fill('#ln-a', '-2.5'); await page.fill('#ln-b', '-2.5');
      assert.match(await page.textContent('#ln-out'), /Pick two different lines/);
      assert.equal(await page.getAttribute('#ln-b', 'aria-invalid'), 'true');
      await page.fill('#ln-b', '-3.5');
      assert.equal(await page.getAttribute('#ln-b', 'aria-invalid'), null);

      // Words in the bullets are text height since T27; their tap areas are checked in t27-term-spacing.test.js.
      const small = await page.$$eval('#lines-card input, #lines-card select, #lines-card button:not(.learn .term)', (els) =>
        els.map((e) => { const r = e.getBoundingClientRect(); return { id: e.id || e.textContent, h: r.height }; }).filter((r) => r.h < 44));
      assert.deepEqual(small, [], '44px targets at ' + width);
      assert.ok(await page.evaluate((w) => document.documentElement.scrollWidth <= w, width), 'fits ' + width);
      assert.match(await page.locator('.rg-footer').innerText(), /1-800-GAMBLER/);

      for (const key of ['half-point', 'push', 'break-even']) {
        await page.locator('#lines-card .term[data-term="' + key + '"]').first().focus();
        await page.keyboard.press('Enter');
        assert.equal(await page.locator('#sheet-backdrop').isVisible(), true, key + ' opens the glossary');
        await page.keyboard.press('Escape');
      }
      assert.deepEqual(errors, []);
      await context.close();
    }
  } finally { await browser.close(); }
});

// ---- E11b: made-up game board that fills Line A (spec docs/specs/e11b-game-board.md) ----
test('E11b data: 3 games, 9 picks, sane lines and prices, each pick works with its nearby Line B', () => {
  assert.equal(C.LINE_BOARD.length, 3);
  const picks = C.LINE_BOARD.flatMap((g) => g.picks);
  assert.equal(picks.length, 9);
  for (const p of picks) {
    assert.ok(C.LINE_KINDS.includes(p.kind), p.id);
    if (p.kind === 'spread') assert.ok(Math.abs(p.line) <= 10, p.id);
    else assert.ok(p.line >= 38 && p.line <= 52, p.id);
    assert.ok(p.odds >= -130 && p.odds <= 120, p.id);
    assert.equal(p.pct, undefined, 'the % is computed, not stored');
    const txt = (n) => (p.kind === 'spread' ? (n < 0 ? '-' + Math.abs(n) : '+' + n) : String(n));
    assert.equal(C.compareLines(p.kind, txt(p.line), String(p.odds), txt(p.nearby), '-110').ok, true, p.id);
  }
});

test('E11b HTML: every row of the spec table, exact wording, no real books, no links, no banned words', () => {
  const plain = require('../src/plain.js');
  const h = C.lineBoardHtml();
  const rows = [['g1-spread', 'RIV −2.5', '−125', '55.6%'], ['g1-over', 'Over 44.5', '−110', '52.4%'], ['g1-under', 'Under 44.5', '−110', '52.4%'],
    ['g2-spread', 'HBR +3.5', '−130', '56.5%'], ['g2-over', 'Over 41', '−105', '51.2%'], ['g2-under', 'Under 41', '−115', '53.5%'],
    ['g3-spread', 'NGT +7', '−110', '52.4%'], ['g3-over', 'Over 47.5', '−120', '54.5%'], ['g3-under', 'Under 47.5', '+100', '50.0%']];
  for (const [id, line, price, pct] of rows) {
    assert.ok(h.includes('<button type="button" class="ln-pick" id="ln-pick-' + id + '" data-pick="' + id + '" aria-pressed="false"' +
      ' aria-label="' + line + ', price ' + price + ', break-even ' + pct + '">' +
      '<span class="ln-pick-line">' + line + '</span><span class="ln-pick-price num">' + price +
      ' · <span class="be">' + pct + '</span></span>'), id);
  }
  assert.ok(!h.includes('visually-hidden'), 'aria-label replaces the hidden ", price " span');
  for (const [code, names] of [['RIV @ LAK', 'Riverton Comets at Lakeshore Owls'], ['HBR @ SPR', 'Harbor City Gulls at Springvale Elks'], ['NGT @ BAY', 'Northgate Foxes at Bayport Herons']]) {
    assert.ok(h.includes('<div class="ln-game" role="group" aria-label="' + code + '">'), code);
    assert.ok(h.includes(names), names);
  }
  assert.ok(h.includes('<p class="eyebrow" id="ln-board-title">Pick a line from a game</p>'));
  assert.ok(h.includes('<p class="small muted">Example — made-up prices</p>'));
  assert.match(h, /Each game has a <button[^>]*data-term="spread">spread<\/button> and a <button[^>]*data-term="total">total<\/button>\. Tap one to fill in Line A\./);
  assert.ok(h.includes('<div class="ln-board" role="group" aria-labelledby="ln-board-title">'));
  assert.ok(h.includes('<p id="ln-board-status" class="small muted" aria-live="polite">Or skip this and type your own lines below.</p>'));
  assert.ok(C.linesFormHtml().startsWith('<div class="card compare-card" id="lines-card">' + h), 'board is first in the card');
  assert.doesNotMatch(h, /BetMGM|DraftKings|FanDuel|Caesars|https?:|-\d/i);
  assert.equal(plain.bannedIn(h), null);
  const p = (id) => C.LINE_BOARD.flatMap((g) => g.picks).find((x) => x.id === id);
  assert.equal(C.boardStatusText(p('g1-spread')), 'Line A is RIV −2.5 at −125. RIV is Team A. Now type a nearby Line B, like −3.5, and its price.');
  assert.equal(C.boardStatusText(p('g1-over')), 'Line A is Over 44.5 at −110. Now type a nearby Line B, like 45, and its price.');
  assert.equal(C.boardStatusText(null), 'Or skip this and type your own lines below.');
});

test('T39: board buttons have a clean screen-reader name (spread and total), no "·", no space before a comma', () => {
  const h = C.lineBoardHtml();
  const labels = {};
  for (const m of h.matchAll(/<button[^>]*class="ln-pick" id="ln-pick-([^"]+)"[^>]*aria-label="([^"]*)"/g)) labels[m[1]] = m[2];
  assert.equal(Object.keys(labels).length, 9);
  assert.equal(labels['g1-spread'], 'RIV −2.5, price −125, break-even 55.6%');
  assert.equal(labels['g2-spread'], 'HBR +3.5, price −130, break-even 56.5%');
  assert.equal(labels['g1-over'], 'Over 44.5, price −110, break-even 52.4%');
  assert.equal(labels['g3-under'], 'Under 47.5, price +100, break-even 50.0%');
  for (const [id, label] of Object.entries(labels)) {
    assert.ok(!label.includes('·'), id);
    assert.doesNotMatch(label, /\s,|^\s|\s$|\s{2}/, id);
    assert.doesNotMatch(label, /-\d/, id + ' uses the true minus sign');
  }
});

test('browser: E11b acceptance 4–10 — tap fills Line A, keeps Line B, unpresses on hand edits, keyboard, widths, no requests', { skip }, async () => {
  const browser = await playwright.chromium.launch();
  try {
    for (const width of [390, 320, 1280]) {
      const context = await browser.newContext({ viewport: { width, height: 800 }, hasTouch: width < 1000, isMobile: width < 1000 });
      const requests = [];
      await context.route('**/*', (r) => { requests.push(r.request().url()); return r.request().url().startsWith('file:') ? r.continue() : r.abort(); });
      await context.addInitScript(() => { try { localStorage.setItem('bl-age-ok', 'yes'); } catch (e) { /* none */ } });
      const page = await context.newPage();
      const errors = [];
      page.on('pageerror', (e) => errors.push(String(e)));
      await page.goto(FILE_URL);
      await page.click('#menu-btn');
      await page.click('[data-menu-go="calc"]');
      const pressed = () => page.$$eval('.ln-pick[aria-pressed="true"]', (els) => els.map((e) => e.id));
      const invalid = () => page.$$eval('#lines-card [aria-invalid]', (els) => els.map((e) => e.id));
      const store = () => page.evaluate(() => JSON.stringify(Object.assign({}, localStorage)));
      const storeBefore = await store();
      const reqBefore = requests.length;

      // 4. Tap RIV −2.5 with Line B empty: card filled, focus on Line B, empty state, no errors.
      await page.click('#ln-pick-g1-spread');
      assert.equal(await page.inputValue('#ln-kind'), 'spread');
      assert.equal(await page.inputValue('#ln-a'), '−2.5');
      assert.equal(await page.inputValue('#ln-a-odds'), '−125');
      assert.equal(await page.evaluate(() => document.activeElement.id), 'ln-b');
      assert.deepEqual(await pressed(), ['ln-pick-g1-spread']);
      assert.equal(await page.textContent('#ln-board-status'), 'Line A is RIV −2.5 at −125. RIV is Team A. Now type a nearby Line B, like −3.5, and its price.');
      assert.equal((await page.textContent('#ln-out')).trim(), 'Type two lines and their prices to see where they differ.');
      assert.deepEqual(await invalid(), []);

      // 5. Type Line B and its price: E11 Ex 1, button stays pressed.
      await page.keyboard.type('−3.5');
      await page.keyboard.press('Tab');
      await page.keyboard.type('+105');
      assert.match(await page.locator('#ln-out tr.ln-differ').innerText(), /Team A wins by 3[\s\S]*Win \+\$80\.00[\s\S]*Loss −\$100\.00/);
      assert.deepEqual(await pressed(), ['ln-pick-g1-spread']);

      // 6. Under 47.5 with Line B = 48 / −110 already typed: B kept, A filled, table shown, only that button pressed.
      await page.fill('#ln-b', '48'); await page.fill('#ln-b-odds', '-110');
      await page.click('#ln-pick-g3-under');
      assert.equal(await page.inputValue('#ln-b'), '48');
      assert.equal(await page.inputValue('#ln-b-odds'), '-110');
      assert.equal(await page.inputValue('#ln-kind'), 'under');
      assert.equal(await page.inputValue('#ln-a'), '47.5');
      assert.equal(await page.inputValue('#ln-a-odds'), '+100');
      assert.equal(await page.locator('#ln-out table.lines-table').count(), 1);
      assert.deepEqual(await pressed(), ['ln-pick-g3-under']);

      // 7. Tap RIV −2.5, then change Bet by hand: unpressed, default status, Line A kept, total error shown on Line A.
      await page.fill('#ln-b', ''); await page.fill('#ln-b-odds', '');
      await page.click('#ln-pick-g1-spread');
      await page.selectOption('#ln-kind', 'over');
      assert.deepEqual(await pressed(), []);
      assert.equal(await page.textContent('#ln-board-status'), 'Or skip this and type your own lines below.');
      assert.equal(await page.inputValue('#ln-a'), '−2.5');
      assert.match(await page.textContent('#ln-out'), new RegExp(C.LINE_ERROR_TOTAL.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
      assert.equal(await page.getAttribute('#ln-a', 'aria-invalid'), 'true');

      // Typing into Line A by hand still shows errors for empty Line B (the tap-only rule does not apply).
      await page.selectOption('#ln-kind', 'spread');
      await page.fill('#ln-a', '-2.5');
      await page.fill('#ln-a-odds', '-125');
      assert.match(await page.textContent('#ln-out'), /Spread lines look like/);
      assert.equal(await page.getAttribute('#ln-b', 'aria-invalid'), 'true');

      // 8. Keyboard: Enter on HBR +3.5, Space on Over 41; focus ring is lime.
      await page.focus('#ln-pick-g2-spread');
      await page.keyboard.press('Enter');
      assert.equal(await page.inputValue('#ln-a'), '+3.5');
      assert.equal(await page.inputValue('#ln-a-odds'), '−130');
      assert.deepEqual(await pressed(), ['ln-pick-g2-spread']);
      await page.focus('#ln-pick-g2-over');
      await page.keyboard.press('Space');
      assert.equal(await page.inputValue('#ln-kind'), 'over');
      assert.equal(await page.inputValue('#ln-a'), '41');
      assert.equal(await page.inputValue('#ln-a-odds'), '−105');
      assert.deepEqual(await pressed(), ['ln-pick-g2-over']);
      await page.focus('#ln-kind');
      await page.keyboard.press('Shift+Tab'); // Bet -> last board button, by keyboard, so :focus-visible applies
      const ring = await page.evaluate(() => { const s = getComputedStyle(document.activeElement); return document.activeElement.id + '|' + s.outlineStyle + '|' + s.outlineColor; });
      assert.equal(ring, 'ln-pick-g3-under|solid|rgb(163, 255, 18)');

      // 9. No sideways scroll, 44px targets, 2 columns at 320 and 3 at 390.
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), 'fits ' + width);
      const small = await page.$$eval('.ln-pick, .ln-board-intro .term', (els) => els.map((e) => e.getBoundingClientRect().height).filter((h) => h < 44));
      assert.deepEqual(small, [], '44px at ' + width);
      const cols = await page.$eval('.ln-picks', (el) => getComputedStyle(el).gridTemplateColumns.split(' ').filter((t) => parseFloat(t) > 0).length); // auto-fit collapses empty tracks to 0px
      if (width === 320) assert.equal(cols, 2);
      else assert.equal(cols, 3);

      // 10. No new requests, storage unchanged, nothing in the practice slip.
      assert.equal(requests.length, reqBefore, 'no requests from taps');
      assert.equal(await store(), storeBefore);
      assert.deepEqual(errors, []);
      await context.close();
    }
  } finally { await browser.close(); }
});

// Expected value lesson (spec E3): EV math, the ±3-point range, seeded simulation, losing streaks, and acceptance check 3.
// Run: node --test
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const odds = require('../src/odds.js');
const ev = require('../src/ev.js');
const { LESSONS } = require('../src/lessons.js');
const V = require('../src/lesson-view.js');

let playwright = null;
try { playwright = require('playwright'); } catch (e) { playwright = null; }
const skip = playwright ? false : 'playwright not available';
const { FILE_URL } = require('./fixture-app.js'); // frozen data, see fixture-app.js
const near = (a, b, d) => assert.ok(Math.abs(a - b) < (d || 0.005), a + ' ≈ ' + b);

// ---- Math ----
test('EV: −110, $100, 55% ≈ +$5.00 per bet and +$500 per 100; off by 3 points = −$0.73 to +$10.73', () => {
  const r = ev.calculate('-110', '100', '55');
  assert.equal(r.ok, true);
  near(r.perBet, 5);
  near(r.per100, 500, 0.01);
  near(r.breakEven, 0.5238, 0.0001);
  near(r.low, 0.52 * odds.profit(-110, 100) - 0.48 * 100);
  near(r.low, -0.73);
  near(r.high, 10.73);
  assert.equal(r.uncertainty, 'Your % is an estimate. If you\'re off by 3 points, the EV becomes −$0.73 to +$10.73 per bet.');
  assert.match(r.verdict, /At your 55% guess, this bet is \+EV: 2\.6 points above its 52\.4% break-even\./);
  assert.match(ev.calculate('+150', '100', '35').verdict, /−EV: 5\.0 points below its 40\.0%/);
  near(ev.expectedValue(150, 10, 0.4), 0); // exactly break-even
});

test('EV inputs: accepts −110 / "55%"; bad odds use ODDS_ERROR; bad stake / % get their own message', () => {
  assert.equal(ev.calculate('−110', '$100', '55%').ok, true);
  assert.equal(ev.calculate('-50', '100', '55').error, odds.ODDS_ERROR);
  assert.equal(ev.calculate('abc', '100', '55').error, odds.ODDS_ERROR);
  assert.equal(ev.calculate('-110', '0', '55').error, odds.STAKE_ERROR);
  ['', '0', '100', '120', 'lots', '-5'].forEach((p) => assert.equal(ev.calculate('-110', '100', p).error, ev.PCT_ERROR, p));
  near(ev.calculate('-110', '100', '2').low, -100, 0.01); // the low end stops at 0%, never below
});

test('signedMoney: sign, commas, cents', () => {
  assert.equal(ev.signedMoney(5.000000001), '+$5.00');
  assert.equal(ev.signedMoney(-0.7272), '−$0.73');
  assert.equal(ev.signedMoney(6336.3636), '+$6,336.36');
  assert.equal(ev.signedMoney(0.001), '$0.00');
});

// ---- Simulation ----
test('simulation: same seed = same result; different seeds differ; totals add up', () => {
  const a = ev.simulate(-110, 100, 0.55, 1000, 42), b = ev.simulate(-110, 100, 0.55, 1000, 42);
  assert.deepEqual(a, b, 'repeatable');
  assert.equal(a.wins + a.losses, 1000);
  near(a.profit, a.wins * odds.profit(-110, 100) - a.losses * 100, 1e-6);
  near(a.winPct, a.wins / 1000, 1e-9);
  const c = ev.simulate(-110, 100, 0.55, 1000, 43);
  assert.notDeepEqual([a.wins, a.worstStreak], [c.wins, c.worstStreak], 'another seed, another outcome');
  // Over many bets the win % lands near the chosen % (seeded, so this never flakes).
  near(ev.simulate(-110, 100, 0.55, 100000, 7).winPct, 0.55, 0.01);
  assert.equal(ev.simulate(-110, 100, 0.55, 500, 1).bets, 500);
});

test('rng: seeded, repeatable, between 0 and 1', () => {
  const x = ev.rng(1), y = ev.rng(1);
  for (let i = 0; i < 1000; i++) { const v = x(); assert.equal(v, y()); assert.ok(v >= 0 && v < 1); }
});

test('worst losing streak counts the longest run of losses', () => {
  assert.equal(ev.worstLosingStreak([]), 0);
  assert.equal(ev.worstLosingStreak([true, true]), 0);
  assert.equal(ev.worstLosingStreak([false]), 1);
  assert.equal(ev.worstLosingStreak([false, false, true, false, false, false, true, false]), 3);
  assert.equal(ev.worstLosingStreak([true, false, false, false, false]), 4, 'a streak at the very end counts');
});

// ---- Lesson + screen ----
test('Expected value lesson: same format with its optional quiz, after the nine, numbers match ev.js, % is called a guess', () => {
  const l = LESSONS[9];
  assert.equal(l.id, 'expected-value');
  assert.deepEqual(V.checkLesson(l), []);
  assert.equal(l.quiz.length, 3, 'optional Quick quiz (E24)');
  assert.equal(l.video, null);
  assert.equal(l.tool, 'ev');
  const text = JSON.stringify(l);
  ['a winning bet can be a bad decision, and a losing bet can be a good one', 'one result proves nothing', '+EV', '−EV', 'break-even'].forEach((s) =>
    assert.ok(text.toLowerCase().includes(s.toLowerCase()), s));
  assert.match(l.example.title, /made-up/);
  const r = ev.calculate('-110', '100', '55');
  assert.ok(l.example.lines.some((x) => x.includes(ev.signedMoney(r.perBet)) && x.includes('per bet')));
  assert.ok(l.example.lines.some((x) => x.includes(ev.signedMoney(r.low)) && x.includes(ev.signedMoney(r.high))));
  assert.match(V.checkLesson(Object.assign({}, l, { tool: 'quiz' })).join(), /unknown tool/);
});

test('lesson screen: calculator only on the EV lesson; results and simulation html', () => {
  const h = V.lessonHtml(LESSONS[9], { done: false });
  assert.match(h, /id="ev-odds"[\s\S]*id="ev-stake"[^>]*value="100"[\s\S]*Your estimated win %[\s\S]*This is your guess, not a fact/);
  assert.match(h, /data-ev-sim="100">Simulate 100<[\s\S]*data-ev-sim="500">Simulate 500<[\s\S]*data-ev-sim="1000">Simulate 1,000</);
  assert.ok(h.indexOf('ev-tool') < h.indexOf('lesson-rule'), 'calculator above the rule');
  assert.doesNotMatch(V.lessonHtml(LESSONS[0], { done: false }), /ev-tool/);
  const r = ev.calculate('-110', '100', '55');
  const out = V.evResultHtml(r);
  assert.match(out, /EV per bet<\/dt><dd>\+\$5\.00/);
  assert.match(out, /EV per 100 bets<\/dt><dd>\+\$500\.00/);
  assert.match(out, /off by 3 points, the EV becomes −<span class="num">\$0\.73<\/span> to \+<span class="num">\$10\.73<\/span> per bet/);
  assert.match(V.evResultHtml(ev.calculate('x', '100', '55')), new RegExp(odds.ODDS_ERROR.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  const sim = V.evSimHtml(ev.simulate(-110, 100, 0.55, 1000, 3), r);
  assert.match(sim, /Final profit[\s\S]*Win %[\s\S]*Worst losing streak<\/dt><dd>\d+ in a row/);
  assert.match(sim, /is a guess, not a fact/);
  assert.match(sim, /data-ev-again="1000">Run again/);
});

// ---- Browser: acceptance check 3 ----
test('browser: acceptance 3 — −110, $100, 55% shows +$5.00; Simulate 1,000 shows profit, win %, streak, the guess line; Run again changes it', { skip }, async () => {
  const browser = await playwright.chromium.launch();
  try {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
    await context.route('**/*', (r) => (r.request().url().startsWith('file:') ? r.continue() : r.abort()));
    await context.addInitScript(() => { try { localStorage.setItem('bl-age-ok', 'yes'); } catch (e) { /* none */ } });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.goto(FILE_URL);
    await page.click('.seg[data-tab="start"]');
    const row = page.locator('[data-lesson-open="expected-value"]');
    assert.match(await row.innerText(), /^10[\s\S]*Expected value[\s\S]*Not started/);
    await row.click();
    assert.match(await page.textContent('.lesson-progress'), /Lesson 10 of 16/);
    // Keyboard: type into the fields.
    await page.focus('#ev-odds');
    await page.keyboard.type('−110');
    assert.equal(await page.inputValue('#ev-stake'), '100', 'stake defaults to $100');
    await page.keyboard.press('Tab'); await page.keyboard.press('Tab');
    assert.equal(await page.evaluate(() => document.activeElement.id), 'ev-pct');
    await page.keyboard.type('55');
    const out = await page.textContent('#ev-out');
    assert.match(out, /EV per bet\s*\+\$5\.00/);
    assert.match(out, /EV per 100 bets\s*\+\$500\.00/);
    assert.match(out, /Your % is an estimate\. If you're off by 3 points, the EV becomes −\$0\.73 to \+\$10\.73 per bet\./);
    assert.match(await page.textContent('#ev-tool'), /This is your guess, not a fact/);

    const simBtn = page.locator('[data-ev-sim="1000"]');
    assert.ok((await simBtn.boundingBox()).height >= 44, '44px touch target');
    await simBtn.focus();
    await page.keyboard.press('Enter');
    const first = await page.textContent('#ev-sim-out');
    assert.match(first, /1,000 made-up bets/);
    assert.match(first, /Final profit\s*[+−]?\$[\d,]+\.\d\d/);
    assert.match(first, /Win %\s*\d+\.\d%/);
    assert.match(first, /Worst losing streak\s*\d+ in a row/);
    assert.match(first, /Your 55% is a guess, not a fact/);
    const again = page.locator('[data-ev-again]');
    assert.ok((await again.boundingBox()).height >= 44);
    await again.click();
    const second = await page.textContent('#ev-sim-out');
    assert.notEqual(second, first, 'Run again shows a different outcome');
    assert.equal(await page.evaluate(() => document.activeElement.hasAttribute('data-ev-again')), true, 'focus stays on Run again');

    // Invalid odds -> the app's usual odds message.
    await page.fill('#ev-odds', '50');
    assert.match(await page.textContent('#ev-out'), /Odds need to look like −110 or \+120/);
    assert.equal(await page.textContent('#ev-sim-out'), '', 'old simulation cleared when inputs change');

    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= 390), 'fits 390 wide');
    assert.match(await page.locator('.rg-footer').innerText(), /1-800-GAMBLER/, 'footer stays');
    // Progress uses bl.learn.v1 like the other lessons.
    await page.click('[data-lesson-done]');
    assert.match(await page.evaluate(() => localStorage.getItem('bl.learn.v1')), /"expected-value":\{"done":true\}/);
    assert.equal(await page.locator('#lesson-end [data-lesson-next="closing-line-value"]').count(), 1, 'E9: Expected value now leads on to CLV');
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});

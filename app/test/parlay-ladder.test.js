// E15b: "Add a leg" demo in lesson 15. legLadder math pinned to the spec's hand-checked table
// (docs/specs/e15-parlay-classroom.md), bad inputs, the made-up legs, and one browser check of the card.
// Run: node --test
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const parlay = require('../src/parlay.js');
const plain = require('../src/plain.js');
const V = require('../src/lesson-view.js');
const { LESSONS } = require('../src/lessons.js');
const { FILE_URL } = require('./fixture-app.js');

let playwright = null;
try { playwright = require('playwright'); } catch (e) { playwright = null; }
const skip = playwright ? false : 'playwright not available';
const ALLOWED_HOSTS = ['api.open-meteo.com', 'site.api.espn.com']; // the existing allow-list (browser.test.js, T24)
const PROMISE = /lock|guarantee|free money|sure thing|can't lose/i; // substring match: also catches block, clock, unlock, locked
const BOOKS = /betmgm|draftkings|fanduel|caesars|bet365|pointsbet|espn bet|fanatics/i;
const round = (x, d) => Math.round(x * Math.pow(10, d)) / Math.pow(10, d);

// Spec table: legs, chance, decimal, american, break-even, average per $100.
const TABLE = [
  [1, 0.89, 1.1, -1000, 0.909, -2.1],
  [2, 0.445, 2.1, 110, 0.476, -6.55],
  [3, 0.2225, 4.0091, 300.91, 0.249, -10.8],
  [4, 0.1113, 7.6537, 665.37, 0.131, -14.85], // 0.11125 -> 0.1113 at 4 decimals
  [5, 0.0556, 14.6116, 1361.16, 0.068, -18.72], // 194481/13310 = 14.611645… (spec shows 14.61165)
  [6, 0.0278, 27.895, 2689.5, 0.036, -22.42]
];

test('legLadder(CLASSROOM_LEGS) matches the spec table', () => {
  const r = parlay.legLadder(parlay.CLASSROOM_LEGS);
  assert.equal(r.ok, true);
  assert.equal(r.steps.length, 6);
  r.steps.forEach((s, i) => {
    const [legs, chance, decimal, american, be, avg] = TABLE[i];
    assert.equal(s.legs, legs);
    assert.equal(round(s.chance, 4), chance, legs + ' legs: chance');
    assert.equal(round(s.decimal, 4), decimal, legs + ' legs: decimal');
    assert.equal(round(s.american, 2), american, legs + ' legs: american');
    assert.equal(round(s.breakEven, 3), be, legs + ' legs: break-even');
    assert.equal(round(s.avgPer100, 2), avg, legs + ' legs: average per $100');
  });
  // Exact fractions from the spec: 441/110, 9261/1210, 194481/13310, 4084101/146410.
  [[2, 441 / 110], [3, 9261 / 1210], [4, 194481 / 13310], [5, 4084101 / 146410]].forEach(([i, d]) => assert.ok(Math.abs(r.steps[i].decimal - d) < 1e-9, 'step ' + (i + 1)));
  assert.equal(parlay.formatAmerican(r.steps[2].american), '+300.91');
  assert.equal(parlay.formatAmerican(r.steps[5].american), '+2,689.5');
});

test('legLadder: the chance and the average both get worse with every leg', () => {
  const s = parlay.legLadder(parlay.CLASSROOM_LEGS).steps;
  for (let i = 1; i < s.length; i++) {
    assert.ok(s[i].chance < s[i - 1].chance, 'chance shrinks at ' + (i + 1));
    assert.ok(s[i].avgPer100 < s[i - 1].avgPer100, 'average worse at ' + (i + 1));
    assert.ok(s[i].chance < s[i].breakEven, 'under break-even at ' + (i + 1));
  }
});

test('legLadder: bad input returns ok:false with a plain message', () => {
  const leg = { odds: -110, chance: 0.5 };
  const bad = [
    [], undefined, 'legs', Array.from({ length: 11 }, () => leg),
    [{ odds: -110, chance: 0 }], [{ odds: -110, chance: 1 }], [{ odds: -110, chance: 1.2 }], [{ odds: -110, chance: '0.5' }], [{ odds: -110 }],
    [{ odds: 0, chance: 0.5 }], [{ odds: -50, chance: 0.5 }], [leg, { odds: -50, chance: 0.5 }], [null]
  ];
  bad.forEach((b) => {
    const r = parlay.legLadder(b);
    assert.equal(r.ok, false, JSON.stringify(b));
    assert.equal(typeof r.error, 'string'); assert.ok(r.error.length > 5);
    assert.doesNotMatch(r.error, /undefined|NaN|Error/);
  });
  assert.match(parlay.legLadder([leg, { odds: -50, chance: 0.5 }]).error, /^Leg 2: /);
  assert.equal(parlay.legLadder(Array.from({ length: 10 }, () => leg)).ok, true, '10 legs is allowed');
  assert.equal(parlay.legLadder([leg]).steps.length, 1, '1 leg is allowed');
});

test('CLASSROOM_LEGS: six made-up legs from different games, no promise words or sportsbook names; lesson 15 uses the card', () => {
  const L = parlay.CLASSROOM_LEGS;
  assert.deepEqual(L.map((l) => [l.label, l.odds, l.chance]), [
    ['Team A to win', -1000, 0.89], ['Team C +3.5', -110, 0.5], ['Over 47.5 (Team E vs Team F)', -110, 0.5],
    ['Team G −3', -110, 0.5], ['Under 41.5 (Team I vs Team J)', -110, 0.5], ['Team K +6.5', -110, 0.5]
  ]);
  const json = JSON.stringify(L);
  assert.doesNotMatch(json, PROMISE); assert.equal(plain.bannedIn(json), null); assert.doesNotMatch(json, BOOKS);
  const l15 = LESSONS.find((l) => l.id === 'parlay-chances');
  assert.equal(l15.tool, 'parlay-ladder');
  assert.deepEqual(V.checkLesson(l15), []);
  assert.match(V.checkLesson(Object.assign({}, l15, { tool: 'ladder' })).join(), /unknown tool/);
  const card = V.ladderHtml(3);
  assert.doesNotMatch(card.replace(/<[^>]+>/g, ''), PROMISE);
  assert.doesNotMatch(card, BOOKS);
});

test('browser: lesson 15 "Add a leg" card at 390 and 320: 3 → 6 → 1 legs, double taps count once, keyboard works, fits', { skip }, async () => {
  const browser = await playwright.chromium.launch();
  try {
    for (const width of [390, 320]) {
      const context = await browser.newContext({ viewport: { width, height: 844 } });
      const outside = [];
      await context.route('**/*', (r) => { const u = r.request().url(); if (u.startsWith('file:')) return r.continue(); outside.push(new URL(u).hostname); return r.abort(); });
      await context.addInitScript(() => { try { localStorage.setItem('bl-age-ok', 'yes'); } catch (e) { /* none */ } });
      const page = await context.newPage();
      const errors = [];
      page.on('pageerror', (e) => errors.push(String(e)));
      await page.goto(FILE_URL);
      if (await page.locator('#age-yes').isVisible().catch(() => false)) await page.click('#age-yes');
      await page.click('.seg[data-tab="start"]');
      await page.click('[data-lesson-open="parlay-chances"]');
      const fits = () => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);
      const out = () => page.locator('#ladder-out').innerText();
      const legs = () => page.locator('#ladder-legs li').count();
      const add = page.locator('[data-ladder-add]'), rem = page.locator('[data-ladder-remove]');

      // Below the example, before the rule.
      assert.equal(await page.evaluate(() => {
        const ex = document.querySelector('.lesson-example'), card = document.getElementById('ladder-tool'), rule = document.querySelector('.lesson-rule');
        return ex.nextElementSibling === card && card.nextElementSibling === rule && card.classList.contains('card') && card.classList.contains('ev-tool');
      }), true, 'card sits between example and rule');
      const card = await page.locator('#ladder-tool').innerText();
      assert.match(card, /Try it: add a leg/i); assert.match(card, /Made-up legs from different games\. Chances are made up\./);
      assert.equal(await page.getAttribute('#ladder-out', 'aria-live'), 'polite');
      assert.equal(await page.locator('#ladder-tool [aria-live]').count(), 1, 'only the result is live');
      assert.equal(await page.locator('#ladder-out li').count(), 0, 'leg list is not in the live box');
      // Betting words use existing glossary keys; both buttons are secondary (the lesson's point is not to add legs).
      assert.equal(await page.locator('#ladder-tool .term[data-term="leg"]').count(), 1);
      assert.equal(await page.locator('#ladder-out dt .term[data-term="break-even"]').innerText(), 'Needs');
      assert.equal(await page.locator('#ladder-tool .btn-primary').count(), 0);
      assert.equal(await page.locator('#ladder-tool .btn-secondary').count(), 2);

      // Starts at 3 legs, matching the example. Each price shows its break-even % in blue (DESIGN.md).
      assert.equal(await legs(), 3);
      const legsText = await page.locator('#ladder-legs').innerText();
      ['Team A to win · −1000 needs 90.9% · chance 89%', 'Team C +3.5 · −110 needs 52.4% · chance 50%', 'Over 47.5 (Team E vs Team F) · −110 needs 52.4% · chance 50%']
        .forEach((s) => assert.ok(legsText.includes(s), width + ': leg row ' + s + ' in ' + legsText));
      assert.deepEqual(await page.locator('#ladder-legs .be').allInnerTexts(), ['90.9%', '52.4%', '52.4%']);
      // "Chance all hit" is the big number.
      const sizes = await page.locator('#ladder-out dd').evaluateAll((els) => els.map((e) => parseFloat(getComputedStyle(e).fontSize)));
      assert.ok(sizes[0] >= 24 && sizes[0] > sizes[1], width + ': chance is big ' + sizes);
      let t = await out();
      ['22.3%', '+300.91', '24.9%', '−$10.80'].forEach((s) => assert.ok(t.includes(s), width + ': 3 legs shows ' + s));
      assert.ok(await fits(), width + ': 3 legs fits');

      // Add a leg x3: 11.1%, 5.6%, 2.8%, average worse each time, then disabled.
      const steps = [[4, '11.1%', '+665.37', '13.1%', '−$14.85'], [5, '5.6%', '+1,361.16', '6.8%', '−$18.72'], [6, '2.8%', '+2,689.50', '3.6%', '−$22.42']];
      for (const [n, ...want] of steps) {
        await add.click();
        assert.equal(await legs(), n);
        t = await out();
        want.forEach((s) => assert.ok(t.includes(s), width + ': ' + n + ' legs shows ' + s + ' in ' + t));
        assert.ok(await fits(), width + ': ' + n + ' legs fits');
      }
      assert.equal(await add.isDisabled(), true, 'Add a leg disabled at 6');
      assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll('#ladder-tool *:not(.term)')]
        .filter((e) => e.clientWidth > 0 && e.scrollWidth > e.clientWidth + 1).map((e) => e.tagName + ' ' + e.textContent)), [], width + ': +2,689.50 fits its tile');
      assert.ok((await page.locator('#ladder-legs').innerText()).includes('Team K +6.5 · −110 needs 52.4% · chance 50%'));

      // A double tap removes one leg, not two.
      await rem.dblclick();
      assert.equal(await legs(), 5, width + ': double tap = one step');
      assert.equal(await add.isDisabled(), false);

      // Keyboard only: Enter on the focused Remove button down to 1 leg; focus then moves to Add.
      await rem.focus();
      for (let i = 0; i < 4; i++) await page.keyboard.press('Enter');
      assert.equal(await legs(), 1);
      t = await out();
      assert.ok(t.includes('1 leg = a single bet'), width + ': single bet note');
      assert.ok(t.includes('89%') && t.includes('90.9%') && t.includes('−$2.10'), width + ': 1 leg numbers in ' + t);
      assert.equal(await rem.isDisabled(), true, 'Remove a leg disabled at 1');
      assert.equal(await page.evaluate(() => document.activeElement.hasAttribute('data-ladder-add')), true, 'focus moved to Add a leg');
      await page.keyboard.press('Space');
      assert.equal(await legs(), 2);
      assert.doesNotMatch(await out(), /single bet/);
      assert.ok(await fits(), width + ': 1–2 legs fits');

      // Reopening the lesson starts at 3 again; nothing saved.
      await page.click('.lesson-back');
      await page.click('[data-lesson-open="parlay-chances"]');
      assert.equal(await legs(), 3);
      assert.equal(await page.evaluate(() => localStorage.getItem('bl.learn.v1')), null, 'the demo saves nothing');
      assert.match(await page.locator('.rg-footer').innerText(), /1-800-GAMBLER/);
      assert.deepEqual(outside.filter((h) => !ALLOWED_HOSTS.includes(h)), []);
      assert.deepEqual(errors, []);
      await context.close();
    }
  } finally { await browser.close(); }
});

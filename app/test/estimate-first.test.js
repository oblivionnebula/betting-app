// E18c: "Try it: estimate first" card in lesson 24. ev.estimateFirst math pinned to the spec's table
// (docs/specs/e18-handicapping-classroom.md, section E18c), bad inputs, no price before step 2, nothing saved,
// and the five acceptance checks in a real browser at 320 and 390px.
// Run: node --test
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const ev = require('../src/ev.js');
const odds = require('../src/odds.js');
const plain = require('../src/plain.js');
const V = require('../src/lesson-view.js');
const { LESSONS } = require('../src/lessons.js');
const BEFORE = require('./fixtures/lesson-cards-before-e18c.json'); // lessons 10 and 15 cards, taken before E18c
const { FILE_URL } = require('./fixture-app.js');
const { startServer } = require('./serve.js');

let playwright = null;
try { playwright = require('playwright'); } catch (e) { playwright = null; }
const skip = playwright ? false : 'playwright not available';
const PROMISE = /lock|guarantee|free money|sure thing|can't lose/i; // substring match: also catches block, clock, unlock
const BOOKS = /betmgm|draftkings|fanduel|caesars|bet365|pointsbet|espn bet|fanatics/i;
// Any sign of the Team C / Team D prices: the odds, their break-evens, the vig-out split, the $76.92 win.
const PRICE = /[−-]130|\+110|56\.5|47\.6|54%|46%|76\.92|104\.1/;
const text = (h) => h.replace(/<[^>]+>/g, '').replace(/&#39;/g, '\'').replace(/&amp;/g, '&');
const L24 = LESSONS.find((l) => l.id === 'estimate-vs-price');

// Spec table: you type · Team C gap, average · Team D %, gap, average · sentence.
const TABLE = [
  [50, '−6.5', '−$11.54', 50, '+2.4', '+$5.00', 'Team D'],
  [52, '−4.5', '−$8.00', 48, '+0.4', '+$0.80', 'Team D'],
  [53, '−3.5', '−$6.23', 47, '−0.6', '−$1.30', null],
  [55, '−1.5', '−$2.69', 45, '−2.6', '−$5.50', null],
  [56, '−0.5', '−$0.92', 44, '−3.6', '−$7.60', null],
  [57, '+0.5', '+$0.85', 43, '−4.6', '−$9.70', 'Team C'],
  [60, '+3.5', '+$6.15', 40, '−7.6', '−$16.00', 'Team C']
];
const gap = (g) => { const r = Math.round(g * 10) / 10; return (r < 0 ? '−' : '+') + Math.abs(r).toFixed(1); };
// On screen the gap is words, not "points" (Designer fix): −6.5 → "6.5 under break-even".
const words = (g) => g.slice(1) + (g[0] === '−' ? ' under' : ' over') + ' break-even';
const SENTENCE = {
  'Team C': 'On paper, your number is above Team C\'s break-even. That\'s your guess, not proof.',
  'Team D': 'On paper, your number is above Team D\'s break-even. That\'s your guess, not proof.',
  null: 'At your number, neither side clears its break-even. Skipping is a fine answer.'
};
const VIG = 'With the vig out, the prices say about Team C 54%, Team D 46%. If you\'re far from that, ask what you missed.';
const PRETEND = 'Made-up game, pretend money. Nothing here is saved or places a bet.';
const AGAIN_NOTE = 'You\'ve seen the price now, so a second try isn\'t a fresh guess.';
const ERROR = 'Type a whole number from 1 to 99, like 50.';

test('E18c math: the fixed game matches the spec (−130 / +110, break-evens, $100 wins, sum, vig out)', () => {
  assert.deepEqual(ev.ESTIMATE_GAME, [{ team: 'Team C', odds: -130 }, { team: 'Team D', odds: 110 }]);
  const [c, d] = ev.ESTIMATE_GAME.map((g) => odds.breakEven(g.odds));
  assert.equal((c * 100).toFixed(2), '56.52'); assert.equal((d * 100).toFixed(2), '47.62');
  assert.equal(odds.profit(-130, 100).toFixed(2), '76.92'); assert.equal(odds.profit(110, 100).toFixed(2), '110.00');
  assert.equal(((c + d) * 100).toFixed(2), '104.14');
  const r = ev.estimateFirst('50');
  assert.deepEqual(r.fair.map((f) => f.toFixed(2)), ['54.27', '45.73']);
  assert.deepEqual(r.fair.map(Math.round), [54, 46]);
});

test('E18c math: every row of the spec table (50, 52, 53, 55, 56, 57, 60)', () => {
  TABLE.forEach(([x, cGap, cAvg, y, dGap, dAvg, above]) => {
    const r = ev.estimateFirst(String(x));
    assert.equal(r.ok, true, String(x));
    assert.equal(r.pct, x);
    const [c, d] = r.sides;
    assert.deepEqual([c.team, c.odds, c.pct, gap(c.gap), ev.signedMoney(c.avgPer100)], ['Team C', -130, x, cGap, cAvg], x + ': Team C');
    assert.deepEqual([d.team, d.odds, d.pct, gap(d.gap), ev.signedMoney(d.avgPer100)], ['Team D', 110, y, dGap, dAvg], x + ': Team D');
    assert.equal(r.above, above, x + ': sentence');
  });
});

test('E18c math: both sides are never above break-even, for every whole number 1–99', () => {
  for (let x = 1; x <= 99; x++) {
    const r = ev.estimateFirst(String(x));
    assert.ok(r.sides.filter((s) => s.gap > 0).length <= 1, String(x));
    assert.ok(r.sides.every((s) => s.gap !== 0), x + ': never exactly even');
    assert.equal(r.sides[1].pct, 100 - x);
  }
});

test('E18c check 2 (math): nothing, 0, 100, 55.5, "abc" and other bad input give the one error', () => {
  ['', ' ', '0', '100', '55.5', 'abc', '-5', '+50', '5e1', '1,0', '50%%', '999', null, undefined].forEach((b) => {
    const r = ev.estimateFirst(b);
    assert.deepEqual(r, { ok: false, error: ERROR }, JSON.stringify(b));
  });
  assert.equal(ev.ESTIMATE_ERROR, ERROR);
  [['1', 1], ['99', 99], [' 55 ', 55], ['55%', 55], ['07', 7]].forEach(([t, n]) => assert.equal(ev.estimateFirst(t).pct, n, t));
});

test('E18c: lesson 24 uses the card; checkLesson allows it; step 1 HTML has the spec words and no price', () => {
  assert.equal(L24.tool, 'estimate-first');
  assert.deepEqual(V.checkLesson(L24), []);
  assert.match(V.checkLesson(Object.assign({}, L24, { tool: 'estimate' })).join(), /unknown tool/);
  const card = V.estimateHtml(), t = text(card);
  ['Try it: estimate first', 'Made-up game: Team C at home vs Team D. No price yet.',
    'Team C scores a little more per game. Team D gives up a little less.', 'A starting lineman for Team D may not play.',
    'Both teams have played 9 games.', 'Your chance that Team C wins (%)', 'This is your guess, not a fact.', 'Save my number, show the price']
    .forEach((s) => assert.ok(t.includes(s), s));
  assert.doesNotMatch(card, PRICE);
  assert.doesNotMatch(card, /value="/, 'field starts empty');
  // The whole lesson page (before the button) shows no Team C / Team D price either.
  const page = V.lessonHtml(L24, { done: false });
  assert.doesNotMatch(page, PRICE);
  const ex = page.indexOf('class="card lesson-example"'), tool = page.indexOf('id="est-tool"'), rule = page.indexOf('class="lesson-rule"');
  assert.ok(ex < tool && tool < rule, 'after the example, before the rule');
  [t].forEach((s) => { assert.doesNotMatch(s, PROMISE); assert.doesNotMatch(s, BOOKS); assert.equal(plain.bannedIn(s), null); });
});

test('E18c: step 2 HTML for every table row: You wrote, both rows, the sentence and the fixed lines', () => {
  TABLE.forEach(([x, cGap, cAvg, y, dGap, dAvg, above]) => {
    const h = V.estimateResultHtml(ev.estimateFirst(String(x))), t = text(h);
    assert.ok(t.includes('You wrote: Team C ' + x + '%, Team D ' + y + '%.'), x + ': ' + t);
    assert.ok(t.includes('Team C −130 needs 56.5% · your ' + x + '% · ' + words(cGap) + ' · average ' + cAvg + ' per $100'), x + ': Team C row in ' + t);
    assert.ok(t.includes('Team D +110 needs 47.6% · your ' + y + '% · ' + words(dGap) + ' · average ' + dAvg + ' per $100'), x + ': Team D row in ' + t);
    assert.doesNotMatch(t, /points/, x + ': no "points"');
    assert.equal((h.match(/class="term" data-term="ev">average</g) || []).length, 2, x + ': "average" underlined in both rows');
    Object.keys(SENTENCE).forEach((k) => assert.equal(t.includes(SENTENCE[k]), String(above) === k, x + ': sentence ' + k));
    [VIG, PRETEND, AGAIN_NOTE, 'Start over'].forEach((s) => assert.ok(t.includes(s), x + ': ' + s));
    assert.doesNotMatch(t, PROMISE); assert.doesNotMatch(t, BOOKS); assert.equal(plain.bannedIn(t), null);
    assert.doesNotMatch(t, /\bbet (on )?Team|should bet|will win/i, 'never says to bet a side');
  });
});

test('E18c: a gap that rounds to 0 reads "right at break-even"', () => {
  const r = ev.estimateFirst('50');
  const fake = Object.assign({}, r, { sides: [Object.assign({}, r.sides[0], { gap: 0.04 }), Object.assign({}, r.sides[1], { gap: -0.03 })] });
  assert.equal((text(V.estimateResultHtml(fake)).match(/· right at break-even ·/g) || []).length, 2);
});

test('E18c: lessons 10 and 15 keep their cards exactly as before', () => {
  const card = (h) => h.slice(h.indexOf('<div class="card ev-tool"'), h.indexOf('<div class="lesson-rule"'));
  assert.equal(card(V.lessonHtml(LESSONS[9], { done: false })), BEFORE.lesson10);
  assert.equal(card(V.lessonHtml(LESSONS[14], { done: false })), BEFORE.lesson15);
  assert.equal(LESSONS.filter((l) => l.tool === 'estimate-first').length, 1, 'only lesson 24');
});

// ---- Browser ----
// Served on 127.0.0.1 (serve.js) because this test reloads: headless Chromium can lose file:// localStorage on reload.
let server;
test.before(async () => { if (playwright) server = await startServer(); });
test.after(async () => { if (server) await server.close(); });
// Saved progress and another screen's key, put in bl.learn.v1 before the first load: the card must leave it byte-for-byte alone.
const SEED = JSON.stringify({ lessons: { moneyline: { done: true }, 'estimate-vs-price': { quiz: { best: 2, total: 3 } } }, myths: { favorites: 'false' } });
async function openLesson(browser, width) {
  const context = await browser.newContext({ viewport: { width, height: 844 } });
  const outside = [];
  await context.route('**/*', (r) => { const u = r.request().url(); if (u.startsWith('file:') || server.isOwn(u)) return r.continue(); outside.push(new URL(u).hostname); return r.abort(); });
  await context.addInitScript((seed) => {
    try {
      localStorage.setItem('bl-age-ok', 'yes');
      if (!sessionStorage.getItem('seeded')) { localStorage.setItem('bl.learn.v1', seed); sessionStorage.setItem('seeded', '1'); } // first load only
    } catch (e) { /* none */ }
  }, SEED);
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  async function go() {
    await page.goto(server.urlFor(FILE_URL));
    if (await page.locator('#age-yes').isVisible().catch(() => false)) await page.click('#age-yes');
    await page.click('.seg[data-tab="start"]');
    await page.click('[data-lesson-open="estimate-vs-price"]');
  }
  await go();
  return { context, page, errors, outside, go };
}
// The lesson screen's HTML must show no sign of the prices. Other tabs carry other games' odds (e.g. a real +110), so the
// whole page (minus the app's own <script> code, where the prices live as numbers) is checked for Team C / D prices and step 2.
const pageHtml = (page) => page.evaluate(() => {
  const b = document.documentElement.cloneNode(true); b.querySelectorAll('script').forEach((s) => s.remove());
  const whole = b.outerHTML;
  const leak = /Team [CD][^<]{0,40}[−+-]1[13]0|id="est-result"|est-rows|vig out/.exec(whole);
  return document.getElementById('start-body').outerHTML + (leak ? ' LEAK: ' + leak[0] : '');
});
const storage = (page) => page.evaluate(() => { const o = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); o[k] = localStorage.getItem(k); } return o; });
const fits = (page) => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);
const overflow = (page) => page.evaluate(() => [...document.querySelectorAll('#est-tool *:not(.term)')]
  .filter((e) => e.clientWidth > 0 && e.scrollWidth > e.clientWidth + 1).map((e) => e.tagName + ' ' + e.textContent));

for (const width of [320, 390]) {
  test('browser at ' + width + 'px: E18c checks 1–5 (no price before the button, errors, table rows, Start over, nothing saved, keyboard, double tap, 44px, fits)', { skip }, async () => {
    const browser = await playwright.chromium.launch();
    try {
      const { context, page, errors, outside, go } = await openLesson(browser, width);
      const before = await storage(page);
      assert.equal(before['bl.learn.v1'], SEED, 'saved progress was pre-filled');
      const save = page.locator('[data-est-save]'), field = page.locator('#est-pct'), out = page.locator('#est-out');

      // Check 1: card between example and rule; notes and an empty field; no price anywhere in the page's HTML.
      assert.equal(await page.evaluate(() => {
        const ex = document.querySelector('.lesson-example'), card = document.getElementById('est-tool'), rule = document.querySelector('.lesson-rule');
        return ex.nextElementSibling === card && card.nextElementSibling === rule && card.classList.contains('card') && card.classList.contains('ev-tool');
      }), true, 'card sits between example and rule');
      const card = await page.locator('#est-tool').innerText();
      ['Try it: estimate first', 'No price yet.', 'A starting lineman for Team D may not play.', 'Both teams have played 9 games.', 'This is your guess, not a fact.']
        .forEach((s) => assert.ok(card.toLowerCase().includes(s.toLowerCase()), s));
      assert.equal(await field.inputValue(), '');
      assert.equal(await page.getAttribute('#est-pct', 'aria-describedby'), 'est-help');
      assert.equal(await page.locator('label[for="est-pct"]').innerText(), 'Your chance that Team C wins (%)');
      assert.doesNotMatch(await pageHtml(page), PRICE, 'no Team C / D price in the HTML');
      assert.equal(await page.getAttribute('#est-out', 'aria-live'), 'polite');
      assert.ok(await fits(page), width + ': step 1 fits');

      // Check 2: nothing, 0, 100, 55.5, "abc" -> the error, still no price.
      for (const bad of ['', '0', '100', '55.5', 'abc']) {
        await field.fill(bad);
        await save.click();
        assert.equal((await out.innerText()).trim(), ERROR, width + ': error for ' + JSON.stringify(bad));
        assert.doesNotMatch(await pageHtml(page), PRICE, width + ': no price after ' + JSON.stringify(bad));
        assert.equal(await field.count(), 1, 'still on step 1');
        assert.equal(await page.getAttribute('#est-pct', 'aria-invalid'), 'true');
      }

      // Check 3: 50, 55 and 60 match the table. Focus moves to the result; the field is gone (number can't be edited).
      for (const x of [50, 55, 60]) {
        const [, cGap, cAvg, y, dGap, dAvg, above] = TABLE.find((r) => r[0] === x);
        if (await field.count() === 0) await page.click('[data-est-again]');
        await field.fill(String(x));
        await save.click();
        const t = await out.innerText();
        assert.ok(t.includes('You wrote: Team C ' + x + '%, Team D ' + y + '%.'), width + ': ' + t);
        const rows = await page.locator('.est-rows li').allInnerTexts();
        assert.deepEqual(rows, ['Team C −130 needs 56.5% · your ' + x + '% · ' + words(cGap) + ' · average ' + cAvg + ' per $100',
          'Team D +110 needs 47.6% · your ' + y + '% · ' + words(dGap) + ' · average ' + dAvg + ' per $100'], width + ': rows at ' + x);
        assert.ok(t.includes(SENTENCE[above]), width + ': sentence at ' + x);
        [VIG, PRETEND, AGAIN_NOTE].forEach((s) => assert.ok(t.includes(s), width + ': ' + s));
        assert.deepEqual(await page.locator('.est-rows .be').allInnerTexts(), ['56.5%', '47.6%'], 'break-even next to each price');
        assert.equal(await field.count(), 0, 'number can no longer be edited');
        assert.equal(await page.evaluate(() => document.activeElement.id), 'est-result', 'focus on the result');
        assert.ok(await fits(page), width + ': step 2 fits at ' + x);
        assert.deepEqual(await overflow(page), [], width + ': nothing cut off at ' + x);
      }
      // Underlined words open their sheets.
      for (const [k, n] of [['break-even', 1], ['juice', 1], ['ev', 2]]) assert.equal(await page.locator('#est-result .term[data-term="' + k + '"]').count(), n, k);

      // Check 4: Start over -> price gone, field empty, focus in the field.
      await page.click('[data-est-again]');
      assert.equal(await field.inputValue(), '');
      assert.equal(await page.evaluate(() => document.activeElement.id), 'est-pct');
      assert.equal((await out.innerText()).trim(), '');
      assert.doesNotMatch(await pageHtml(page), PRICE, 'price gone after Start over');
      assert.equal(await page.getAttribute('#est-pct', 'aria-invalid'), null, 'old error gone');

      // Check 5: double tap = one step. Save with 52, double tap: stays on step 2 (Start over drawn underneath is not hit).
      await field.fill('52');
      await save.dblclick();
      assert.equal(await field.count(), 0, width + ': double tap on Save stays on step 2');
      assert.ok((await out.innerText()).includes(SENTENCE['Team D']));
      // Double tap Start over: back to step 1 with no error (the 2nd tap doesn't press Save on an empty field).
      await page.locator('[data-est-again]').dblclick();
      assert.equal(await field.count(), 1);
      assert.equal((await out.innerText()).trim(), '', width + ': double tap on Start over did one step');

      // Keyboard alone: type, Enter in the field; then Tab to Start over and press Enter; Tab to Save and press Space.
      await field.focus();
      await page.keyboard.type('57');
      await page.keyboard.press('Enter');
      assert.ok((await out.innerText()).includes(SENTENCE['Team C']), 'Enter in the field shows the price');
      assert.equal(await page.evaluate(() => document.activeElement.id), 'est-result');
      for (let i = 0; i < 10 && !(await page.evaluate(() => document.activeElement.hasAttribute('data-est-again'))); i++) await page.keyboard.press('Tab');
      assert.equal(await page.evaluate(() => document.activeElement.hasAttribute('data-est-again')), true, 'Tab reaches Start over');
      await page.keyboard.press('Enter');
      assert.equal(await page.evaluate(() => document.activeElement.id), 'est-pct');
      await page.keyboard.type('53');
      await page.keyboard.press('Tab');
      assert.equal(await page.evaluate(() => document.activeElement.hasAttribute('data-est-save')), true, 'Tab from the field reaches Save');
      await page.keyboard.press('Space');
      assert.ok((await out.innerText()).includes(SENTENCE.null), 'Space on Save works');

      // 44px buttons.
      for (const sel of ['[data-est-again]']) { const b = await page.locator(sel).boundingBox(); assert.ok(b.height >= 44, sel + ' ' + b.height); }
      await page.click('[data-est-again]');
      const b = await save.boundingBox(); assert.ok(b.height >= 44, 'Save ' + b.height);
      const f = await field.boundingBox(); assert.ok(f.height >= 44, 'field ' + f.height);

      // Check 4 (storage): nothing typed is saved; bl.learn.v1 untouched; after a reload the field is empty.
      await field.fill('61');
      await save.click();
      assert.deepEqual(await storage(page), before, 'localStorage unchanged');
      await go();
      assert.equal(await field.inputValue(), '');
      assert.doesNotMatch(await pageHtml(page), PRICE);
      assert.deepEqual(await storage(page), before, 'still unchanged after reload');
      assert.equal((await storage(page))['bl.learn.v1'], SEED, 'bl.learn.v1 byte-for-byte the same: no new keys');
      assert.match(await page.locator('.lesson-quiz .quiz-note').innerText(), /Your best: 2 of 3/, 'the reload really read the saved value');

      // Lessons 10 and 15 still show their own cards, not this one.
      await page.click('[data-lesson-back]');
      await page.click('[data-lesson-open="expected-value"]');
      assert.equal(await page.locator('#ev-tool').count(), 1); assert.equal(await page.locator('#est-tool').count(), 0);
      await page.click('[data-lesson-back]');
      await page.click('[data-lesson-open="parlay-chances"]');
      assert.equal(await page.locator('#ladder-tool').count(), 1); assert.equal(await page.locator('#est-tool').count(), 0);

      assert.deepEqual(errors, []);
      assert.deepEqual(outside.filter((h) => !['api.open-meteo.com', 'site.api.espn.com'].includes(h)), [], 'no new network requests');
      await context.close();
    } finally { await browser.close(); }
  });
}

test('browser: storage blocked, the card still works for the visit', { skip }, async () => {
  const browser = await playwright.chromium.launch();
  try {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
    await context.route('**/*', (r) => (r.request().url().startsWith('file:') ? r.continue() : r.abort()));
    await context.addInitScript(() => {
      const thrower = { get() { throw new Error('blocked'); } };
      Object.defineProperty(window, 'localStorage', thrower);
    });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.goto(FILE_URL);
    if (await page.locator('#age-yes').isVisible().catch(() => false)) await page.click('#age-yes');
    await page.click('.seg[data-tab="start"]');
    await page.click('[data-lesson-open="estimate-vs-price"]');
    await page.fill('#est-pct', '55');
    await page.click('[data-est-save]');
    assert.ok((await page.locator('#est-out').innerText()).includes(SENTENCE.null));
    await page.click('[data-est-again]');
    assert.equal(await page.locator('#est-pct').inputValue(), '');
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});

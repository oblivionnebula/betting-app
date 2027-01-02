// Expanded glossary (spec E6): new words, "The exact meaning" / "Common mix-up" / "Related words",
// approved text unchanged, and acceptance check 6 in the browser. Run: node --test
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const glossary = require('../src/glossary.js');
const render = require('../src/render.js');
const lessons = require('../src/lessons.js');
const V = require('../src/lesson-view.js');
const C = require('../src/compare.js');
const BEFORE = require('./fixtures/glossary-before-e6.json'); // every entry's text before E6

let playwright = null;
try { playwright = require('playwright'); } catch (e) { playwright = null; }
const skip = playwright ? false : 'playwright not available';
const { FILE_URL } = require('./fixture-app.js'); // frozen data, see fixture-app.js

const T = glossary.TERMS;
const NEW = ['hold', 'handle', 'implied-probability', 'ev', 'clv', 'steam', 'middle', 'hedging', 'variance'];
const FILLED = NEW.concat(['juice', 'correlation', 'push', 'unit', 'roi']);

// Same filter as the Glossary tab search box (ui.js renderGlossary).
function searchTab(q) {
  q = q.toLowerCase();
  return Object.keys(T).filter((k) => (T[k].term + ' ' + (T[k].aliases || []).join(' ') + ' ' + T[k].short).toLowerCase().includes(q));
}

test('E6: the nine new words exist with term, short, story, screen and rule', () => {
  NEW.forEach((k) => {
    assert.ok(T[k], k);
    assert.ok(T[k].term, k + '.term');
    ['short', 'story', 'screen', 'rule'].forEach((f) => assert.ok(typeof T[k][f] === 'string' && T[k][f].length > 10, k + '.' + f));
    assert.ok(Array.isArray(T[k].aliases), k + '.aliases');
  });
});

test('E6: the 14 words have an exact meaning, a common mix-up and related words', () => {
  assert.equal(FILLED.length, 14);
  FILLED.forEach((k) => {
    assert.ok(T[k].technical && T[k].technical.length > 20, k + '.technical');
    assert.ok(T[k].misconception && T[k].misconception.length > 20, k + '.misconception');
    assert.ok(Array.isArray(T[k].related) && T[k].related.length >= 2, k + '.related');
  });
});

test('E6: every related key is a real glossary word, not itself, not repeated', () => {
  Object.entries(T).forEach(([k, t]) => {
    (t.related || []).forEach((r) => {
      assert.ok(T[r], k + ' -> unknown related word ' + r);
      assert.notEqual(r, k, k + ' relates to itself');
    });
    assert.equal(new Set(t.related || []).size, (t.related || []).length, k + ' repeats a related word');
  });
});

test('E6: hold, implied probability, CLV and steam open their own entries (Ask box and Glossary search)', () => {
  assert.ok(!T.juice.aliases.includes('hold'), 'hold left juice');
  assert.ok(!T['break-even'].aliases.includes('implied probability'), 'implied probability left break-even');
  assert.equal(glossary.findTerm('what is hold?'), 'hold');
  assert.equal(glossary.findTerm('what is implied probability'), 'implied-probability');
  assert.equal(glossary.findTerm('CLV'), 'clv');
  assert.equal(glossary.findTerm('what is closing line value?'), 'clv');
  assert.equal(glossary.findTerm('steam'), 'steam');
  assert.notEqual(glossary.findTerm('line movement'), 'steam', 'not every line move is steam');
  assert.notEqual(glossary.findTerm('line move'), 'steam');
  assert.notEqual(glossary.findTerm('closing line'), 'clv', 'closing line is the price, CLV is the comparison');
  assert.equal(glossary.findTerm('what is EV?'), 'ev');
  assert.equal(glossary.findTerm('expected value'), 'ev');
  assert.equal(glossary.findTerm('what is a hedge'), 'hedging');
  // Old matches still work.
  assert.equal(glossary.findTerm('what is juice'), 'juice');
  assert.equal(glossary.findTerm('vig'), 'juice');
  assert.equal(glossary.findTerm('break even?'), 'break-even');
  assert.deepEqual(searchTab('clv'), ['clv']);
  assert.deepEqual(searchTab('steam'), ['steam']);
  assert.ok(searchTab('hold').includes('hold') && !searchTab('hold').includes('juice'));
  assert.ok(searchTab('implied probability').includes('implied-probability') && !searchTab('implied probability').includes('break-even'));
});

// T34, T36 (bankroll): these "On this screen" lines said something was still coming. Every other word of the old text stays pinned.
const NEW_SCREEN = {
  unit: 'Outside the lessons, the app counts in dollars. The Game lines card on Results uses $100 a bet, so one unit there = $100.',
  backtest: 'The Backtest screen, under Progress, shows rules we\'ve tested on past games, including ones that failed.',
  bankroll: 'The app doesn\'t ask for or track your bankroll. My Practice Bets compares this week\'s pretend bets with a set weekly budget. Lesson 7 covers the basics.',
};
test('E6: existing text (incl. Nebula\'s approved break-even, hit rate, Pass) is unchanged', () => {
  Object.entries(BEFORE).forEach(([k, before]) => {
    assert.ok(T[k], k + ' still exists');
    Object.entries(before).forEach(([f, v]) => assert.deepEqual(T[k][f], f === 'screen' && NEW_SCREEN[k] ? NEW_SCREEN[k] : v, k + '.' + f + ' changed'));
  });
  ['break-even', 'hit-rate', 'pass'].forEach((k) => assert.ok(BEFORE[k], k + ' is in the snapshot'));
});

test('E6: sheet shows The exact meaning, Common mix-up and tappable Related words (only when filled in)', () => {
  const h = render.renderHelpEntry('clv');
  assert.match(h, /<h3 class="eyebrow">The exact meaning<\/h3><p[^>]*>Closing line value compares/);
  assert.match(h, /<h3 class="eyebrow">Common mix-up<\/h3><p[^>]*>Beating the close/);
  assert.match(h, /Related words<\/h3><ul class="words gloss-related">/);
  T.clv.related.forEach((k) => assert.match(h, new RegExp('<button type="button" class="word" data-open-term="' + k + '">')));
  assert.ok(h.indexOf('The everyday story') < h.indexOf('The exact meaning'), 'story first');
  assert.ok(h.indexOf('Related words') < h.indexOf('Video explainer coming soon'));
  const plain = render.renderHelpEntry('qb');
  assert.doesNotMatch(plain, /The exact meaning|Common mix-up|Related words/);
  assert.match(render.renderHelpEntry('ev'), /The math[\s\S]*\+\$5\.00/);
});

test('E6: "Expected value" is now a glossary word in the EV lesson and the compare card', () => {
  const evLesson = lessons.LESSONS.find((l) => l.id === 'expected-value');
  assert.ok(V.termsIn(evLesson).includes('ev'));
  assert.match(V.inline(evLesson.explain[0]), /data-term="ev">Expected value<\/button> \(EV\)/);
  assert.match(C.resultHtml(C.compare('Moneyline', '-110', '+105', '50')), /data-term="ev">Estimated value per \$100<\/button>/);
});

// Acceptance check 6: search CLV, steam, hold -> own entry with exact meaning, mix-up, tappable related words.
test('acceptance 6 (browser, 390px): CLV, steam and hold open their own entries; related words work by keyboard', { skip }, async () => {
  const browser = await playwright.chromium.launch();
  try {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    await context.route('**/*', (r) => (r.request().url().startsWith('file:') ? r.continue() : r.abort()));
    await context.addInitScript(() => { try { localStorage.setItem('bl-age-ok', 'yes'); } catch (e) { /* none */ } });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.goto(FILE_URL);
    await page.click('.tab[data-tab="glossary"]');
    for (const [query, key, title] of [['CLV', 'clv', /CLV/], ['steam', 'steam', /Steam/], ['hold', 'hold', /^Hold$/]]) {
      await page.fill('#gloss-search', query);
      const item = page.locator('.gloss-item[data-open-term="' + key + '"]');
      assert.equal(await item.count(), 1, query + ' finds its own entry');
      if (key === 'hold') assert.equal(await page.locator('.gloss-item[data-open-term="juice"]').count(), 0, 'hold no longer opens Juice');
      await item.click();
      assert.ok(await page.locator('#sheet-backdrop').isVisible());
      assert.match((await page.textContent('#sheet-title')).trim(), title);
      const body = await page.locator('#sheet-body').innerText();
      assert.match(body, /The exact meaning/i);
      assert.match(body, /Common mix-up/i);
      assert.match(body, /Related words/i);
      const words = page.locator('#sheet-body .gloss-related .word');
      assert.equal(await words.count(), glossary.TERMS[key].related.length);
      const box = await words.first().boundingBox();
      assert.ok(box.height >= 44, 'related word is a 44px target: ' + box.height);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= 390), 'no sideways scroll');
      await page.keyboard.press('Escape');
    }
    // Keyboard: open Hold, Tab to its first related word (Juice), Enter opens Juice; Back returns to Hold.
    await page.fill('#gloss-search', 'hold');
    await page.locator('.gloss-item[data-open-term="hold"]').click();
    await page.locator('#sheet-body .gloss-related .word[data-open-term="juice"]').focus();
    await page.keyboard.press('Enter');
    assert.match(await page.textContent('#sheet-title'), /Juice/);
    assert.ok(await page.locator('#sheet-back').isVisible(), 'Back is shown');
    await page.click('#sheet-back');
    assert.match((await page.textContent('#sheet-title')).trim(), /^Hold$/);
    await page.keyboard.press('Escape');
    assert.match(await page.locator('.rg-footer').innerText(), /1-800-GAMBLER/);
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});

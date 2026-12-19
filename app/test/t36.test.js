// T36: long win-loss records on one line on Backtest; no false-precision range for tiny records; finished-game weather
// line on Learn > Props; the Bankroll glossary line. Run: node --test
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const results = require('../src/results.js');
const propsReal = require('../src/props-real.js');
const { TERMS } = require('../src/glossary.js');
const { LESSONS } = require('../src/lessons.js');
const { DATA_FILE, FILE_URL } = require('./fixture-app.js'); // frozen data, see fixture-app.js

let playwright = null;
try { playwright = require('playwright'); } catch (e) { playwright = null; }
const skip = playwright ? false : 'playwright not available';
const load = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const FIX = load(DATA_FILE);
const card = (won, lost) => results.renderBacktests(Object.assign({}, FIX, { mostLikely: null,
  backtests: [Object.assign({}, FIX.backtests[0], { name: 'New rule', won, lost })] })).split('New rule')[1];

test('T36: under 5 wins or 5 losses there is no range and no bar, just a plain line', () => {
  [[1, 0], [0, 1], [4, 4], [4, 5], [5, 4], [12, 0], [0, 12], [60, 2], [2, 60]].forEach(([w, l]) => {
    const h = card(w, l), n = w + l;
    assert.doesNotMatch(h, /Likely true range:|class="range"|NaN/, w + '-' + l);
    assert.ok(h.includes('<span class="num">' + n + '</span> bet' + (n === 1 ? '' : 's') +
      ' so far: too few to give a likely true range. That takes at least 5 wins and 5 losses.'), w + '-' + l);
    assert.ok(h.includes('<span class="num big">' + w + '–' + l + '</span>'), 'the record itself still shows');
  });
  assert.match(card(0, 0), /No bets yet\./);
});

test('T36: from 5 wins and 5 losses the range shows, and every rule we have keeps the range it had', () => {
  assert.match(card(5, 5), /Likely true range: <span class="num">19–81%<\/span> over <span class="num">10<\/span> bets\./);
  const h = results.renderBacktests(FIX);
  assert.deepEqual([...h.matchAll(/Likely true range: <span class="num">([^<]*)</g)].map((m) => m[1]),
    ['27–73%', '41–60%', '37–68%', '43–53%', '36–49%', '43–51%', '48–50%']);
  assert.equal(h.split('class="range"').length - 1, 7);
});

test('T36: Learn > Props never points to a live forecast for the finished game', () => {
  const rp = load(path.join(__dirname, '..', 'samples', 'app-data.json')).realProps, h = propsReal.renderRealProps(rp);
  assert.doesNotMatch(h, /live forecast is on the Games tab/);
  assert.equal(h.split('This was an outdoor game. It&#39;s over, so there&#39;s no live forecast to show.').length - 1, 2);
  assert.match(propsReal.renderRealProps(FIX.realProps), /live forecast is on the Games tab/, 'data from before kickoff keeps it');
});

test('T36: the Bankroll line matches the app today', () => {
  assert.equal(TERMS.bankroll.screen, 'The app doesn\'t ask for or track your bankroll. My Practice Bets compares this week\'s pretend bets with a set weekly budget. Lesson 7 covers the basics.');
  assert.equal(LESSONS[6].title, 'Bankroll basics');
});

[320, 360, 390, 499, 500].forEach((width) => {
  test('T36 browser at ' + width + 'px: every Backtest number on one line in its box, no sideways scroll', { skip }, async () => {
    const browser = await playwright.chromium.launch();
    try {
      const context = await browser.newContext({ viewport: { width, height: 844 } });
      await context.route('**/*', (r) => (r.request().url().startsWith('file:') ? r.continue() : r.abort()));
      await context.addInitScript(() => { try { localStorage.setItem('bl-age-ok', 'yes'); } catch (e) { /* none */ } });
      const page = await context.newPage();
      await page.goto(FILE_URL);
      await page.evaluate(() => document.fonts.ready);
      const r = await page.evaluate(() => {
        document.querySelector('.tab[data-tab="progress"]').click(); document.querySelector('.seg[data-tab="backtest"]').click();
        return { scroll: document.documentElement.scrollWidth, stats: [...document.querySelectorAll('#screen-backtest .bt-stats .big')].map((e) => {
          const t = document.createRange(); t.selectNodeContents(e);
          const box = e.parentElement, pad = parseFloat(getComputedStyle(box).paddingRight);
          return { t: e.textContent, lines: new Set([...t.getClientRects()].map((x) => Math.round(x.top))).size, over: t.getBoundingClientRect().right - (box.getBoundingClientRect().right - pad) };
        }) };
      });
      ['169–185', '3056–3176'].forEach((t) => assert.ok(r.stats.some((s) => s.t === t), t));
      r.stats.forEach((s) => { assert.equal(s.lines, 1, s.t + ' wraps'); assert.ok(s.over <= 0.5, s.t + ' past its box by ' + s.over); });
      assert.ok(r.scroll <= width, 'page is ' + r.scroll + 'px wide');
    } finally { await browser.close(); }
  });
});

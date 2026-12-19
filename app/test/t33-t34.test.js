// T33: Games shows the finals of the last full week only, named, while saved tickets still grade from the whole list.
// T34: 320px fit of the header, Lab table and Backtest boxes; three glossary lines; a rule with 0 bets. Run: node --test
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const games = require('../src/games.js');
const results = require('../src/results.js');
const { TERMS } = require('../src/glossary.js');
const { DATA_FILE, FILE_URL } = require('./fixture-app.js'); // frozen data, see fixture-app.js

let playwright = null;
try { playwright = require('playwright'); } catch (e) { playwright = null; }
const skip = playwright ? false : 'playwright not available';
const load = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const FIX = load(DATA_FILE);

const final = (week, i) => Object.assign({}, FIX.lastweek[0], { id: week + '-' + i, week, final: { away: week, home: i } });
const week = (w, n) => Array.from({ length: n }, (_, i) => final(w, i));
const open = (w) => Object.assign({}, FIX.upcoming[0], { id: 'open-' + w, week: w });
const shown = (lastweek, upcoming) => {
  const data = Object.assign({}, FIX, { lastweek, upcoming });
  const before = JSON.stringify(lastweek), h = games.renderGames(data);
  assert.equal(JSON.stringify(lastweek), before, 'the data itself is never filtered or reordered');
  return { title: h.match(/<h2 class="day-head">([^<]*[Ff]inals)<\/h2>/)[1], rows: (h.split('class="finals"')[1] || '').split('<li>').length - 1, html: h };
};

test('T33: only the last full week shows, and the heading names it', () => {
  const r = shown(week(13, 2).concat(week(14, 15)), [open(15)]);
  assert.deepEqual([r.title, r.rows], ['Week 14 finals', 15]);
  assert.doesNotMatch(r.html, /Last week's finals/);
});

test('T33: the week before stays up until the new week\'s last game is final', () => {
  const list = week(13, 14).concat(week(14, 14));
  assert.deepEqual(Object.values(shown(list, [open(14), open(15)])).slice(0, 2), ['Week 13 finals', 14]);
  assert.deepEqual(Object.values(shown(list.concat(final(14, 14)), [open(15)])).slice(0, 2), ['Week 14 finals', 15]);
});

test('T33: bye weeks (13 games), the season\'s last week, and nothing full yet', () => {
  assert.deepEqual(Object.values(shown(week(10, 4).concat(week(11, 13)), [open(12)])).slice(0, 2), ['Week 11 finals', 13]);
  assert.deepEqual(Object.values(shown(week(17, 1).concat(week(18, 16)), [])).slice(0, 2), ['Week 18 finals', 16]);
  [[[], [open(1)]], [week(1, 3), [open(1)]], [undefined, [open(1)]]].forEach(([list, up]) => {
    const data = Object.assign({}, FIX, { lastweek: list, upcoming: up }), h = games.renderGames(data);
    assert.match(h, /<h2 class="day-head">Finals<\/h2><p class="small muted">Scores show here once every game of a week is over\.<\/p>$/);
    assert.doesNotMatch(h, /class="finals"|undefined|NaN/);
  });
});

test('T33: the build\'s week number wins: a played game with no score yet keeps the week before up', () => {
  const list = week(14, 15).concat(week(15, 15)), page = (n) => games.renderGames(Object.assign({}, FIX, { lastweek: list, upcoming: [open(16)], lastFullWeek: n }));
  assert.match(page(14), /Week 14 finals/);
  assert.match(page(15), /Week 15 finals/);
  assert.match(page(0), /Scores show here once/);
});

test('T34: a rule with 0 bets has no range on Backtest; Results with no saved picks says so', () => {
  const b = results.renderBacktests(Object.assign({}, FIX, { mostLikely: null, backtests: [Object.assign({}, FIX.backtests[0], { won: 0, lost: 0 })] }));
  assert.doesNotMatch(b, /NaN|Likely true range|class="range"/);
  assert.match(b, /No bets yet\./);
  assert.doesNotMatch(results.renderResults({ results: { forward: [], lookback: [] } }).split('</p>')[0], /before kickoff/);
});

[['frozen data', DATA_FILE], ['today\'s data', path.join(__dirname, '..', 'samples', 'app-data.json')]].forEach(([name, file]) => {
  test('T33: one named, whole week on ' + name, () => {
    const d = load(file), last = games.lastFullWeek(d);
    assert.ok(last && last.games.length >= 13, 'a full NFL week is 13 to 16 games');
    assert.ok(last.games.every((g) => g.week === last.week) && !d.upcoming.some((g) => g.week === last.week));
    assert.ok(games.renderGames(d).includes('<h2 class="day-head">Week ' + last.week + ' finals</h2>'));
  });
});

test('T34: the three glossary lines are true for the app today', () => {
  assert.equal(TERMS['closing-line'].screen, 'The Game lines card on Results uses closing lines. Lesson 11 (CLV) compares your price with the close, but the app doesn\'t record it for your bets.');
  Object.keys(TERMS).forEach((k) => assert.doesNotMatch(TERMS[k].screen, /Coming with|later on the/i, k));
  // The card two of the lines point to (the frozen data is from before it was added).
  const g = { season: 2026, week: 12, bets: 25, pnl: 74, spread: '4–2', total: '4–5', moneyline: '6–4' };
  const r = results.renderResults({ results: { forward: [], lookback: [], gamelines_lastweek: g } });
  assert.match(r, /Game lines: week \d+/);
  assert.match(r, /data-term="closing-line"/);
  assert.match(r, /at \$100 a bet/);
});

test('T34: a rule with 0 bets shows a dash with no win or loss color in the Lab; other rules keep theirs', () => {
  const d = load(DATA_FILE);
  d.backtests = [Object.assign({}, d.backtests[0], { name: 'New rule', bets: 0, won: 0, lost: 0 }), Object.assign({}, d.backtests[0], { won: 9, lost: 9, needed: 53.5 }), Object.assign({}, d.backtests[0], { won: 6, lost: 4, needed: 53.5 })];
  const h = results.renderLab(d);
  assert.doesNotMatch(h, /NaN/);
  assert.match(h, /New rule.*?<td class="num">0–0<\/td><td class="num">—<\/td><td class="num">53\.5%<\/td>/);
  assert.match(h, /<td class="num miss">50\.0%<\/td>/);
  assert.match(h, /<td class="num hit">60\.0%<\/td>/);
});

[320, 340, 359, 390, 1280].forEach((width) => {
  test('T34 browser at ' + width + 'px: wordmark clear of the buttons, Lab tables inside the card, "50–49" on one line', { skip }, async () => {
    const browser = await playwright.chromium.launch();
    try {
      const context = await browser.newContext({ viewport: { width, height: 844 } });
      await context.route('**/*', (r) => (r.request().url().startsWith('file:') ? r.continue() : r.abort()));
      await context.addInitScript(() => { try { localStorage.setItem('bl-age-ok', 'yes'); } catch (e) { /* none */ } });
      const page = await context.newPage();
      await page.goto(FILE_URL + '#lab');
      await page.evaluate(() => document.fonts.ready);
      const head = await page.evaluate(() => {
        const text = document.createRange(); text.selectNodeContents(document.querySelector('.topbar .brand-name'));
        const box = (e) => e.getBoundingClientRect(), name = document.querySelector('.topbar .brand-name');
        const taps = [...document.querySelectorAll('.fabs .fab')].concat(document.querySelector('.topbar .brand-link')).map(box);
        return { gap: Math.min(...taps.slice(0, -1).map((r) => r.left)) - box(text).right, small: taps.filter((r) => r.width < 44 || r.height < 44).length, font: getComputedStyle(name).fontSize };
      });
      assert.ok(head.gap >= 4, 'gap after the wordmark: ' + head.gap);
      assert.equal(head.small, 0, 'tap targets stay 44px');
      if (width >= 360) assert.equal(head.font, width === 390 ? '21.06px' : '28px', 'unchanged above 359px');

      await page.evaluate(() => document.querySelector('#tab-lab').click());
      const over = await page.evaluate(() => [...document.querySelectorAll('#lab-body .lab-table')].map((t) => {
        const card = t.closest('.card'), s = getComputedStyle(card);
        return t.getBoundingClientRect().right - (card.getBoundingClientRect().right - parseFloat(s.paddingRight) - parseFloat(s.borderRightWidth));
      }));
      assert.equal(over.length, 2);
      over.forEach((x) => assert.ok(x <= 0.5, 'past the card padding by ' + x));

      await page.evaluate(() => { document.querySelector('.tab[data-tab="progress"]').click(); document.querySelector('.seg[data-tab="backtest"]').click(); });
      const stats = await page.evaluate(() => [...document.querySelectorAll('#screen-backtest .bt-stats .big')].map((e) => {
        const r = document.createRange(); r.selectNodeContents(e);
        const b = e.parentElement.getBoundingClientRect();
        return { t: e.textContent, lines: new Set([...r.getClientRects()].map((x) => Math.round(x.top))).size, over: r.getBoundingClientRect().right - b.right };
      }));
      assert.equal(stats.find((s) => s.t === '50–49').lines, 1);
      stats.forEach((s) => assert.ok(s.over <= 0, s.t + ' stays in its box'));
      if (width < 360) stats.forEach((s) => assert.equal(s.lines, 1, s.t));
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    } finally { await browser.close(); }
  });
});

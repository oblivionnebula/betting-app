// T36 tests from Tess (Tester): range boundaries, every Backtest record on one line at phone widths, finished-game weather
// wording on the real screens, and each claim in the Glossary's Bankroll line. Made-up records only. Run: node --test
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { pathToFileURL } = require('url');
const { buildHtml } = require('../build.js');
const results = require('../src/results.js');
const slip = require('../src/slip.js');
const { TERMS } = require('../src/glossary.js');
const { LESSONS } = require('../src/lessons.js');

let playwright = null;
try { playwright = require('playwright'); } catch (e) { playwright = null; }
const skip = playwright ? false : 'playwright not available';
const DATA = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'samples', 'app-data.json'), 'utf8'));
const rule = (won, lost) => Object.assign({}, DATA.backtests[0], { name: 'Tess ' + won + '-' + lost, won, lost });
const card = (won, lost) => results.renderBacktests(Object.assign({}, DATA, { mostLikely: null, backtests: [rule(won, lost)] }));
const hasRange = (h) => /Likely true range:/.test(h);
const hasBar = (h) => /class="range"/.test(h);

test('T36 Tess: the range and its bar appear together, exactly when wins and losses are both 5 or more', () => {
  for (let w = 0; w <= 25; w++) for (let l = 0; l <= 25; l++) {
    const h = card(w, l), want = w >= 5 && l >= 5;
    assert.equal(hasRange(h), want, w + '-' + l + ' range');
    assert.equal(hasBar(h), want, w + '-' + l + ' bar');
    assert.doesNotMatch(h, /NaN|undefined|Infinity/, w + '-' + l);
  }
  assert.match(card(0, 0), /No bets yet\. /);
  assert.doesNotMatch(card(0, 0), /too few/);
  assert.match(card(1, 0), />1<\/span> bet so far: too few/);
  assert.match(card(20, 0), />20<\/span> bets so far: too few/);
});

test('T36 Tess: where the range shows, it is still win % ± 1.96 standard errors, kept inside 0–100', () => {
  DATA.backtests.map((b) => [b.won, b.lost]).concat([[5, 5], [5, 500], [500, 5]]).forEach(([w, l]) => {
    const n = w + l, p = w / n, m = 1.96 * Math.sqrt(p * (1 - p) / n);
    const want = Math.round(Math.max(0, p - m) * 100) + '–' + Math.round(Math.min(1, p + m) * 100) + '%';
    assert.ok(card(w, l).includes('Likely true range: <span class="num">' + want + '</span>'), w + '-' + l + ' should show ' + want);
  });
});

test('T36 Tess: the Bankroll line: weekly budget is set by the app, and lesson 7 is the bankroll lesson', () => {
  const s = TERMS.bankroll.screen;
  assert.equal(LESSONS[Number(/Lesson (\d+)/.exec(s)[1]) - 1].id, 'bankroll');
  const now = new Date(2026, 11, 16, 12), leg = { label: 'Made-up leg', odds: -110, result: 'won' };
  const at = (d) => ({ no: 'T' + d, createdAt: new Date(2026, 11, d, 12).toISOString(), stake: 20, legs: [leg] });
  const a = slip.tally([at(16), at(6)], () => null, now); // this week and an earlier week
  assert.equal(a.weekStake, 20, 'only this week\'s tickets count');
  assert.deepEqual(a.budget, slip.WEEK_BUDGET);
  assert.doesNotMatch(s, /Used later/);
});

async function open(width, data, run) {
  const json = path.join(os.tmpdir(), 't36-tess-' + process.pid + '-' + width + '.json');
  const html = path.join(__dirname, '..', '.test-t36-tess-' + process.pid + '-' + width + '.html');
  fs.writeFileSync(json, JSON.stringify(data));
  fs.writeFileSync(html, buildHtml({ dataFile: json }));
  const browser = await playwright.chromium.launch();
  try {
    const context = await browser.newContext({ viewport: { width, height: 844 } });
    await context.route('**/*', (r) => (r.request().url().startsWith('file:') ? r.continue() : r.abort()));
    await context.addInitScript(() => { try { localStorage.setItem('bl-age-ok', 'yes'); } catch (e) { /* none */ } });
    const page = await context.newPage(), errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(pathToFileURL(html).href);
    await page.evaluate(() => document.fonts.ready);
    await run(page);
    assert.deepEqual(errors, [], 'page errors');
  } finally { await browser.close(); fs.unlinkSync(json); fs.unlinkSync(html); }
}

const STRESS = Object.assign({}, DATA, { backtests: DATA.backtests.concat([rule(0, 0), rule(1, 0), rule(8888, 8888)]) });
[320, 359, 360, 375, 390, 498, 499, 500, 501].forEach((width) => {
  test('T36 Tess at ' + width + 'px: every record (up to 4 digits each side) and label fits its box; no sideways scroll', { skip }, () =>
    open(width, STRESS, async (page) => {
      const r = await page.evaluate(() => {
        document.querySelector('.tab[data-tab="progress"]').click(); document.querySelector('.seg[data-tab="backtest"]').click();
        return { scroll: document.documentElement.scrollWidth, stats: [...document.querySelectorAll('#screen-backtest .bt-stats span')].map((e) => {
          const t = document.createRange(); t.selectNodeContents(e);
          const box = e.parentElement;
          return { t: e.textContent, lines: new Set([...t.getClientRects()].map((x) => Math.round(x.top))).size,
            over: t.getBoundingClientRect().right - (box.getBoundingClientRect().right - parseFloat(getComputedStyle(box).paddingRight)) };
        }) };
      });
      assert.equal(r.stats.length, STRESS.backtests.length * 6);
      r.stats.forEach((s) => { assert.equal(s.lines, 1, s.t + ' wraps'); assert.ok(s.over <= 0.5, s.t + ' is past its box by ' + s.over); });
      assert.ok(r.scroll <= width, 'page is ' + r.scroll + 'px wide');
    }));
});

test('T36 Tess: no screen sends you to a live forecast for the finished Broncos–Steelers game', { skip }, () =>
  open(390, DATA, async (page) => {
    const text = await page.evaluate(() => [...document.querySelectorAll('[id^="screen-"]')].map((e) => e.textContent).join('\n'));
    assert.doesNotMatch(text, /live forecast is on the Games tab/);
    assert.equal(text.split('It\'s over, so there\'s no live forecast to show.').length - 1, 2, 'both graded cards on Learn > Props');
  }));

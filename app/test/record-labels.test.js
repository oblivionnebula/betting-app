// E17b: every record on Results, Backtest and Lab says what kind it is (Backtest / Live paper pick), and the wording
// around it doesn't contradict the labels. Frozen fixture data plus small made-up inputs. Run: node --test
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const results = require('../src/results.js');
const plain = require('../src/plain.js');

let playwright = null;
try { playwright = require('playwright'); } catch (e) { playwright = null; }
const skip = playwright ? false : 'playwright not available';
const { DATA_FILE, FILE_URL } = require('./fixture-app.js'); // frozen data, see fixture-app.js

const data = () => JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
const TPL = fs.readFileSync(path.join(__dirname, '..', 'src', 'index.template.html'), 'utf8');
const kinds = (h) => (h.match(/data-kind="[a-z]+"/g) || []).map((m) => m.slice(11, -1));
const cards = (h) => h.match(/<article class="card[\s\S]*?<\/article>/g) || [];
const text = (h) => h.replace(/<[^>]+>/g, '');
const LABEL = { backtest: '<p class="kind-row"><span class="chip chip-kind" data-kind="backtest">Backtest</span></p>',
  paper: '<p class="kind-row"><span class="chip chip-kind" data-kind="paper">Live paper pick</span></p>' };

// Every card starts with its one label, above the title row.
function labelled(h, want) {
  const list = cards(h);
  assert.equal(list.length, want.length);
  list.forEach((c, i) => {
    assert.deepEqual(kinds(c), [want[i]], 'card ' + i);
    assert.match(c, /^<article class="card[^"]*"><p class="kind-row">/, 'label comes first');
    assert.ok(c.includes(LABEL[want[i]]));
  });
  assert.equal(kinds(h).length, list.length, 'no label outside a card');
}

test('Results: locked picks are Live paper picks; look-back and game-lines cards are Backtests', () => {
  const d = data();
  d.results.gamelines_lastweek = { season: 2026, week: 12, bets: 25, pnl: 74, spread: '4–2', total: '4–5', moneyline: '6–4' };
  const want = d.results.forward.map(() => 'paper').concat(d.results.lookback.map(() => 'backtest'), 'backtest');
  assert.ok(d.results.forward.length && d.results.lookback.length);
  const h = results.renderResults(d);
  labelled(h, want);
  assert.ok(cards(h).pop().includes(LABEL.backtest + '<p class="small">Worked out after the games, using the <button type="button" class="term" data-term="closing-line">closing lines</button>.</p>'));
  d.results.gamelines_lastweek = null; d.results.forward.pop();
  labelled(results.renderResults(d), want.slice(1, -1));
});

test('Backtest: one label per card, also when a rule is added or removed', () => {
  const d = data();
  const check = (n) => labelled(results.renderBacktests(d), Array(n).fill('backtest'));
  assert.ok(d.mostLikely && d.mostLikely.buckets.length);
  const n = d.backtests.length;
  check(n + 1);
  d.backtests.push({ name: 'Made-up rule', what: 'x', bets: 2, won: 1, lost: 1, needed: 52.4, verdict: 'No edge', detail: 'y' });
  check(n + 2);
  d.backtests.splice(0, 2);
  check(n);
  delete d.mostLikely;
  check(n - 1);
});

test('Lab: "Best so far (old games)" and both tables have one Backtest label each; "What we test next" has none', () => {
  const h = results.renderLab(data());
  assert.deepEqual(kinds(h), ['backtest', 'backtest', 'backtest']);
  assert.ok(h.includes(LABEL.backtest + '<p class="eyebrow">Best so far (old games)</p>'));
  assert.equal(h.split(LABEL.backtest + '<table').length - 1, 2);
  assert.deepEqual(kinds(h.slice(h.indexOf('What we test next'))), []);
});

test('"Hypothetical" is only explained in the Results box, never on a card', () => {
  const d = data(), r = results.renderResults(d);
  const box = /<div class="learn kind-key"[\s\S]*?<\/div>/.exec(r)[0];
  assert.match(text(box), /What the labels mean/);
  ['Backtest: a rule played on games that were already over.', 'Live paper pick: saved before kickoff. No money bet.',
    'Hypothetical: made-up numbers, like lesson examples. None on this page.'].forEach((s) => assert.ok(box.includes('<li>' + s + '</li>'), s));
  assert.equal(box.match(/<li>/g).length, 3);
  assert.doesNotMatch(r.replace(box, '') + results.renderBacktests(d) + results.renderLab(d), /hypothetical/i);
});

test('"None has proven an edge." shows only while MODEL_PROVEN is false', () => {
  const line = 'Every record on this page is a Backtest: worked out after the games. No bets were made.';
  const was = plain.MODEL_PROVEN;
  try {
    plain.MODEL_PROVEN = false;
    assert.ok(results.renderBacktests(data()).includes('<p>' + line + ' None has proven an edge.</p>'));
    plain.MODEL_PROVEN = true;
    assert.ok(results.renderBacktests(data()).includes('<p>' + line + '</p>'));
  } finally { plain.MODEL_PROVEN = was; }
});

test('wording that contradicted the labels, or went out of date, is gone', () => {
  const d = data(), r = results.renderResults(d), b = results.renderBacktests(d), l = results.renderLab(d);
  assert.doesNotMatch(text(r + b + l) + TPL, /Every pick we flag|Every rule we|every test we.ve run|Every backtest|saved before kickoff and graded after|this week.s holiday/i);
  assert.match(text(r), /^Some picks were saved before kickoff; others were worked out after the games\. The label on each card says which\. Practice only: no real money\./);
  assert.match(text(b), /^Rules we've tested, including ones that failed\. A rule is only "proven" after 55%\+ over 200\+ bets/);
  assert.match(l, /<h3 class="eyebrow">Rules we've tested<\/h3>/);
  assert.match(r, /Look-back: Thanksgiving week games \(Nov 25–26\)/);
  ['Our practice picks. The label on each card says how it was made.', 'Rules we tested on past games, including ones that failed.',
    'Our backtests, by season.', "Owner's view: rules we've tested and how close we are."].forEach((s) => assert.ok(TPL.includes(s), s));
});

// The look-back heading names dates, so check them: those games are in nflverse on Nov 25 and 26, 2026 (Thanksgiving = Nov 26).
test('look-back heading dates match the games in games.csv', () => {
  const csv = fs.readFileSync(path.join(__dirname, '..', '..', 'data', 'nflverse', 'games.csv'), 'utf8');
  const ID = { 'Packers @ Rams (Wed)': '2026_12_GB_LA', 'Bears @ Lions (Thu)': '2026_12_CHI_DET', 'Chiefs @ Bills (Thu)': '2026_12_KC_BUF' };
  const days = data().results.lookback.map((p) => new RegExp('^' + ID[p.game] + ',2026,REG,12,([0-9-]+),', 'm').exec(csv)[1]);
  assert.deepEqual([...new Set(days)].sort(), ['2026-11-25', '2026-11-26']);
});

test('browser: label is neutral, not a button, and nothing overflows at 320 and 390', { skip }, async () => {
  const browser = await playwright.chromium.launch();
  try {
    for (const width of [320, 390]) {
      const context = await browser.newContext({ viewport: { width, height: 844 } });
      await context.route('**/*', (r) => (r.request().url().startsWith('file:') ? r.continue() : r.abort()));
      await context.addInitScript(() => { try { localStorage.setItem('bl-age-ok', 'yes'); } catch (e) { /* none */ } });
      const page = await context.newPage(), errors = [];
      page.on('pageerror', (e) => errors.push(String(e)));
      await page.goto(FILE_URL + '#lab');
      for (const tab of ['results', 'backtest', 'lab']) {
        await page.evaluate((t) => (document.querySelector('.seg[data-tab="' + t + '"]') || document.querySelector('.tab[data-tab="' + t + '"]')).click(), tab);
        const chips = page.locator('#screen-' + tab + ' .chip-kind');
        assert.ok(await chips.count() > 0, tab);
        assert.equal(await chips.first().isVisible(), true, tab);
        const looks = await chips.evaluateAll((els) => els.map((e) => {
          const s = getComputedStyle(e), body = getComputedStyle(document.body);
          return [e.tagName, s.color === body.color, s.backgroundColor, e.getBoundingClientRect().right <= innerWidth].join();
        }));
        assert.deepEqual([...new Set(looks)], ['SPAN,true,rgba(0, 0, 0, 0),true'], tab);
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), tab + ' fits ' + width);
        assert.match(await page.locator('.rg-footer').innerText(), /21\+[\s\S]*1-800-GAMBLER/);
      }
      assert.deepEqual(errors, []);
      await context.close();
    }
  } finally { await browser.close(); }
});

// "Most likely" picks (Nebula, 2026-11-29): bucket math (scripts/most_likely.py), favorite selection and sorting,
// bucket lookup by price (picks.js), and the Our Picks / Backtest screens on the frozen fixture build. Run: node --test
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const { execFileSync } = require('child_process');
const picks = require('../src/picks.js');
const P = require('../src/plain.js');
const { QB_NAMES } = require('./qb-names.js');

const ROOT = path.join(__dirname, '..', '..');
const SCRIPT = path.join(ROOT, 'scripts', 'most_likely.py');
let python = true;
try { execFileSync('python3', ['--version']); } catch (e) { python = false; }
const noPython = python ? false : 'python3 not available';
const run = (csv) => JSON.parse(execFileSync('python3', [SCRIPT].concat(csv ? [csv] : []), { cwd: ROOT, encoding: 'utf8' }));
const BUCKETS = require('./fixtures/app-data.json').mostLikely.buckets;

test('bucket math on a tiny CSV: favorite = shorter price, boundaries, profit per $100 at the actual price, skips', { skip: noPython }, () => {
  const out = run(path.join(__dirname, 'fixtures', 'most-likely-games.csv'));
  assert.deepEqual(out.buckets.map((b) => [b.label, b.games, b.won, b.winPct, b.per100]), [
    ['−300 or bigger', 3, 2, 66.7, -13.89], // −400 won (+25), −350 lost (−100), −300 won (+33.33)
    ['−200 to −299', 2, 2, 100, 45], // −250 won (+40), −200 won (+50)
    ['−100 to −199', 3, 1, 33.3, -44.44], // −150 won (+66.67), −120 lost, −199 lost
    ['All favorites', 8, 5, 62.5, -10.62],
  ]);
  // Skipped: equal prices, a tie, playoffs, 2015, 2026, a missing moneyline, no result.
  assert.equal(out.source, 'NFL 2016–2025, closing prices, free nflverse data');
});

test('bucket math on the real nflverse file (2016–2025, equal prices left out)', { skip: noPython }, () => {
  const b = run().buckets.map((x) => [x.label, x.games, x.winPct, x.per100]);
  assert.deepEqual(b, [['−300 or bigger', 725, 80.6, -1.56], ['−200 to −299', 589, 70.3, -1.05], ['−100 to −199', 1301, 57.6, -3.76], ['All favorites', 2615, 66.8, -2.54]]);
});

test('bucket lookup by the favorite\'s price', () => {
  const label = (o) => (picks.bucketFor(o, BUCKETS) || {}).label || null;
  assert.equal(label(-1040), '−300 or bigger');
  assert.equal(label(-300), '−300 or bigger');
  assert.equal(label(-299), '−200 to −299');
  assert.equal(label(-200), '−200 to −299');
  assert.equal(label(-199), '−100 to −199');
  assert.equal(label(-100), '−100 to −199');
  assert.equal(label(110), null, 'an underdog price has no bucket');
  assert.equal(label(null), null);
  assert.equal(picks.bucketFor(-150, []), null);
  assert.equal(picks.hitText(BUCKETS[0]), 'Hits about 81% of the time');
  assert.equal(picks.moneyText(BUCKETS[0]), 'Money: about −$1.56 per $100 bet over time');
  assert.equal(picks.moneyText({ per100: 2.5 }), 'Money: about +$2.50 per $100 bet over time');
});

test('favorite selection: this week, not started, higher no-vig chance first, max 5', () => {
  const g = (id, kickoff, awayML, homeML, extra) => Object.assign({ id, week: Number(id.split('_')[1]), kickoff, away: id.split('_')[2], home: id.split('_')[3], awayML, homeML }, extra || {});
  const list = [
    g('2026_12_A_B', '2026-11-29T18:00:00Z', -150, 130),
    g('2026_12_C_D', '2026-11-29T18:00:00Z', 400, -500),
    g('2026_12_E_F', '2026-11-29T21:00:00Z', -250, 210),
    g('2026_12_G_H', '2026-11-29T18:00:00Z', -110, -110), // pick'em: left out
    g('2026_12_I_J', '2026-11-29T18:00:00Z', -200, null), // one price: left out
    g('2026_12_K_L', '2026-11-27T20:00:00Z', -900, 600), // already started: left out
    g('2026_12_M_N', '2026-11-30T01:00:00Z', 120, -140),
    g('2026_12_O_P', '2026-11-30T01:00:00Z', -175, 150),
    g('2026_12_Q_R', '2026-11-30T01:00:00Z', 105, -125),
    g('2026_13_S_T', '2026-12-06T18:00:00Z', -1000, 700), // next week: not yet
  ];
  const now = Date.parse('2026-11-28T12:00:00Z');
  const top = picks.mostLikely(list, now, () => null, BUCKETS);
  assert.deepEqual(top.map((m) => m.g.id + ':' + m.side + ':' + m.price), ['2026_12_C_D:HOME:-500', '2026_12_E_F:AWAY:-250', '2026_12_O_P:AWAY:-175', '2026_12_A_B:AWAY:-150', '2026_12_M_N:HOME:-140']);
  top.forEach((m, i) => { if (i) assert.ok(top[i - 1].p >= m.p); });
  assert.equal(top[0].bucket.label, '−300 or bigger');
  assert.equal(picks.mostLikely(list, now, () => null, BUCKETS, 2).length, 2);
  assert.equal(picks.mostLikely(list, now, (id) => (id === '2026_12_C_D' ? { away: 1, home: 2 } : null), BUCKETS)[0].g.id, '2026_12_E_F', 'a final score drops the game');
  assert.deepEqual(picks.mostLikely(list, now, () => null, []), [], 'no history, no cards');
});

let playwright = null;
try { playwright = require('playwright'); } catch (e) { playwright = null; }
const skip = playwright ? false : 'playwright not available';
const { FILE_URL } = require('./fixture-app.js');

test('browser 390px: Most likely first (MOST LIKELY tile, hit rate, money line, +), model picks below, no Edge line; Backtest block', { skip }, async () => {
  const browser = await playwright.chromium.launch();
  try {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    await context.route('**/*', (r) => (r.request().url().startsWith('file:') ? r.continue() : r.abort()));
    await context.clock.setFixedTime(new Date('2026-11-28T12:00:00Z')); // the fixture's week 12, before Sunday's games
    await context.addInitScript(() => localStorage.setItem('bl-age-ok', 'yes'));
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.goto(FILE_URL);
    assert.ok(await page.locator('#screen-picks').isVisible());
    const body = page.locator('#picks-body');
    assert.equal(await body.locator('.picks-honest').count(), 1);
    assert.match(await body.locator('.picks-honest').innerText(), /Practice picks\. Not proven yet — learn with them, don't bet with them\./);

    // Order: top note, "Most likely" heading, its cards, "Our model's picks (still testing)", then the model cards.
    const order = await body.evaluate((b) => Array.from(b.querySelectorAll('.picks-honest, #ml-head, .ml-card, #model-head, .pick-card')).map((e) => e.id || e.className.split(' ').pop()));
    const firstModel = order.indexOf('pick-card');
    assert.deepEqual(order.slice(0, 2), ['picks-honest', 'ml-head']);
    assert.equal(order[order.indexOf('model-head') - 1], 'ml-card');
    assert.ok(firstModel > order.indexOf('model-head'));
    assert.equal(order.lastIndexOf('ml-card') < order.indexOf('model-head'), true);
    assert.equal((await body.locator('#ml-head').innerText()).trim().toLowerCase(), 'most likely');
    assert.equal((await body.locator('#model-head').innerText()).trim().toLowerCase(), 'our model\'s picks (still testing)');

    const cards = body.locator('.ml-card');
    const n = await cards.count();
    assert.ok(n >= 1 && n <= 5, 'Most likely cards: ' + n);
    for (let i = 0; i < n; i++) {
      const card = cards.nth(i);
      assert.equal(await card.locator(':scope > .team-edge').count(), 1, 'same header as the Games card');
      assert.equal(await card.locator(':scope > h2.game-title').count(), 1);
      const row = card.locator(':scope > .plain-row');
      assert.equal(await row.count(), 1);
      assert.match(await row.locator('.q-label').innerText(), /^Who wins\?/);
      assert.equal(await row.locator('.slip-add.side-add').count(), 2);
      assert.equal(await row.locator('.side-plus').count(), 2);
      assert.equal(await row.locator('.is-pick').count(), 0, 'no OUR PICK tag on Most likely cards');
      const fav = row.locator('.slip-add.side-add.is-likely');
      assert.equal(await fav.count(), 1);
      assert.equal(await fav.locator('.pick-tag').innerText(), 'MOST LIKELY');
      // The tagged tile is the favorite (shorter moneyline).
      const prices = await row.locator('.side-book').allInnerTexts();
      const favIdx = await row.locator('.slip-add.side-add').evaluateAll((els) => els.findIndex((e) => e.classList.contains('is-likely')));
      const num = (t) => Number(t.split(' ').pop().replace('−', '-'));
      assert.ok(num(prices[favIdx]) < num(prices[1 - favIdx]), prices.join(' vs '));
      assert.equal((await card.locator('.ml-hit .small').innerText()).trim(), 'In past games at this price');
      assert.match((await card.locator('.ml-hit b').innerText()).trim(), /^Hits about \d+% of the time$/);
      assert.match((await card.locator('.ml-money').innerText()).trim(), /^Money: about [−+]\$\d+(\.\d\d)? per \$100 bet over time$/);
      const big = await card.locator('.ml-hit b').evaluate((e) => parseFloat(getComputedStyle(e).fontSize));
      const small = await card.locator('.ml-money').evaluate((e) => parseFloat(getComputedStyle(e).fontSize));
      assert.ok(big > small, 'hit rate big, money small');
      assert.doesNotMatch(P.withoutNames(await card.innerText(), QB_NAMES, /lock/i), /bet this|lock|guarantee|Edge/i); // W2l: real QB names ok
      if (i) {
        const pct = async (k) => Number((await cards.nth(k).locator('.ml-hit b').innerText()).match(/\d+/)[0]);
        assert.ok(await pct(i - 1) >= await pct(i), 'strongest first');
      }
    }
    // No Edge line anywhere on Our Picks, even inside Show me more.
    for (const b of await body.locator('.more-btn').all()) await b.click();
    assert.doesNotMatch(await body.innerText(), /Edge: not proven|A likely winner can still be a bad price/);
    assert.equal(await body.locator('.pick-edge, .pick-conf-note').count(), 0);

    // 44px tap targets; no sideways scroll at 390px.
    for (const b of await body.locator('.side-add, .more-btn').all()) {
      if (!(await b.isVisible())) continue;
      assert.ok((await b.boundingBox()).height >= 44);
    }
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= 390));

    // "+" on the MOST LIKELY tile adds it to the practice slip and turns lime.
    const add = cards.first().locator('.slip-add.side-add.is-likely');
    await add.click();
    assert.match(await page.textContent('#slip-pill'), /Slip · 1/);
    assert.match(await add.getAttribute('class'), /is-in/);
    assert.equal(await add.evaluate((e) => getComputedStyle(e).backgroundColor), 'rgb(163, 255, 18)');

    // Backtest: the "Most likely (favorites)" block with the 4 buckets.
    await page.click('.tab[data-tab="progress"]');
    await page.click('.seg[data-tab="backtest"]');
    const bt = page.locator('#backtest-list .ml-backtest');
    assert.equal(await bt.count(), 1);
    assert.match(await bt.innerText(), /Most likely \(favorites\)[\s\S]*NFL 2016–2025, closing prices, free nflverse data/);
    const rows = await bt.locator('.ml-bt-row').allInnerTexts();
    assert.equal(rows.length, 4);
    assert.match(rows[0], /−300 or bigger\s+80\.6%\s+Money: −\$1\.56 per \$100 bet · 725 games/);
    assert.match(rows[3], /All favorites\s+66\.8%/);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= 390));
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});

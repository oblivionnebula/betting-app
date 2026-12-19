// R1 (Tess, 2026-12-11): UFC 335 price refresh (DraftKings Dec 9 via CBS Sports; fights 11-12 Dec 8 via scoresandstats).
// Checks the REAL data/ufc file (not the test fixtures): schema, sane price pairs, source/captured line, no BetMGM,
// bundled app/index.html up to date, and the UFC tab at 320/390px with the real card.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');
const U = require('../src/ufc.js');
const odds = require('../src/odds.js');
const { buildHtml, readUfc, UFC_DIR, OUT } = require('../build.js');

const FILE = path.join(__dirname, '..', '..', 'data', 'ufc', '2026-12-12-ufc335.json');
const RAW = fs.readFileSync(FILE, 'utf8');
const card = JSON.parse(RAW);

test('R1: real UFC 335 file keeps the ufc-card-v1 shape and is picked up by the build', () => {
  assert.equal(card.schema, 'ufc-card-v1');
  for (const k of ['event', 'date', 'location', 'status', 'odds', 'fights']) assert.ok(k in card, k);
  for (const k of ['type', 'sportsbook', 'source', 'captured']) assert.equal(typeof card.odds[k], 'string', k);
  assert.match(card.odds.captured, /^\d{4}-\d{2}-\d{2}$/);
  assert.equal(card.fights.length, 13);
  assert.deepEqual(card.fights.map((f) => f.order), Array.from({ length: 13 }, (_, i) => i + 1));
  for (const f of card.fights) {
    for (const k of ['card', 'weight', 'a', 'b']) assert.ok(typeof f[k] === 'string' && f[k].trim(), f.order + ' ' + k);
    assert.ok([3, 5].includes(f.rounds), f.order + ' rounds');
  }
  assert.ok(readUfc(UFC_DIR).some((c) => c.event === card.event), 'build reads the card');
});

// U3 (Tess, 2026-12-13): the card is now final. Was "every winner is null (fight not held yet)"; now every result
// must be well-formed: winner is exactly fighter a or b (else it drops out of the record as "Winner not matched"),
// or null only for a no contest / draw; method present; round within the scheduled rounds; time m:ss or null.
test('U3: UFC 335 is final and every result is well-formed', () => {
  assert.equal(card.status, 'final');
  assert.ok(Array.isArray(card.results_sources) && card.results_sources.length >= 2, 'results_sources');
  for (const u of card.results_sources) assert.ok(U.domainOf(u), 'results source ' + u);
  for (const f of card.fights) {
    const id = f.order + ' ' + f.a + ' v ' + f.b;
    assert.ok(typeof f.method === 'string' && f.method.trim(), id + ' method');
    const refund = ['nc', 'draw'].includes(U.grade(f));
    if (f.winner === null) assert.ok(refund, id + ': winner null but method is not a no contest/draw');
    else assert.ok(f.winner === f.a || f.winner === f.b, id + ': winner "' + f.winner + '" is not exactly a or b');
    assert.ok(Number.isInteger(f.round) && f.round >= 1 && f.round <= f.rounds, id + ' round');
    assert.ok(f.time === null || /^[0-4]:[0-5]\d$/.test(f.time), id + ' time ' + f.time);
    if (/^decision/i.test(f.method)) assert.equal(f.round, f.rounds, id + ' decision goes the distance');
    assert.notEqual(U.grade(f), 'none', id + ' grades to won/lost/nc/draw');
  }
  const nc = card.fights.filter((f) => U.grade(f) === 'nc').map((f) => f.order);
  assert.deepEqual(nc, [7], 'only Hooper vs Padilla is a no contest');
});

// U3: posting results must not touch R1's prices. Pinned to the R1 refresh (DraftKings Dec 9 / Dec 8).
const R1_PRICES = [[1, -155, 130], [2, 154, -185], [3, -238, 195], [4, -230, 190], [5, -1000, 650], [6, 230, -285],
  [7, 154, -185], [8, 280, -355], [9, -345, 275], [10, 136, -162], [11, -175, 145], [12, 200, -245], [13, -218, 180]];
test('U3: prices and price source unchanged by the results update', () => {
  assert.deepEqual(card.fights.map((f) => [f.order, f.a_odds, f.b_odds]), R1_PRICES);
  assert.equal(card.odds.captured, '2026-12-09');
  assert.equal(U.domainOf(card.odds.source), 'cbssports.com');
});

// U3: per-card and running favorites record by hand. UFC 335: favorites won 3,5,6,8,10,13; lost 1,2,4,9,11,12; 7 NC.
// Profits at $100: 100*100/238 + 10 + 100*100/285 + 100*100/355 + 100*100/162 + 100*100/218 = 222.87; minus 600 = -377.13.
// Riyadh (Dec 5): 9-5, +$82.44. Running: 15-11, -$294.69 on $2,600.
test('U3: favorites record matches a hand calculation', () => {
  const one = U.record([card]);
  assert.deepEqual([one.won, one.lost, one.excluded, one.staked], [6, 6, 1, 1200]);
  assert.equal(Math.round(one.net * 100) / 100, -377.13);
  const all = U.record(readUfc(UFC_DIR));
  assert.deepEqual([all.won, all.lost, all.excluded, all.staked, all.cards], [15, 11, 1, 2600, 2]);
  assert.equal(Math.round(all.net * 100) / 100, -294.69);
});

test('R1: each fight is a sane pair: valid American odds, one favorite, vig 100-110%, no-vig chances sum to 100%', () => {
  for (const f of card.fights) {
    const id = f.order + ' ' + f.a + ' v ' + f.b;
    assert.ok(odds.isValidAmericanOdds(f.a_odds) && odds.isValidAmericanOdds(f.b_odds), id);
    assert.ok(f.a_odds < 0 !== f.b_odds < 0, id + ': expected one minus and one plus price');
    const raw = odds.breakEven(f.a_odds) + odds.breakEven(f.b_odds);
    assert.ok(raw > 1 && raw < 1.10, id + ' overround ' + raw);
    const nv = U.noVig(f.a_odds, f.b_odds);
    assert.ok(Math.abs(nv.a + nv.b - 1) < 1e-12, id);
    assert.ok(U.favorite(f), id + ' has a favorite');
  }
});

test('R1: source and capture date shown; nothing labeled BetMGM', () => {
  assert.equal(card.odds.sportsbook, 'DraftKings');
  assert.doesNotMatch(RAW, /betmgm/i);
  assert.equal(U.sourceText(card.odds),
    'Prices: one sportsbook\'s current moneyline (American odds). Source: cbssports.com. Captured Dec 9, 2026. Not BetMGM prices.');
});

test('R1: app/index.html matches a fresh build', () => {
  assert.ok(fs.readFileSync(OUT, 'utf8') === buildHtml(), 'app/index.html is stale: run node app/build.js');
});

// R1 fix (Rae, 2026-12-11): the card-wide line says "Captured Dec 9" (CBS Sports), but fights 11-12 are
// Dec 8 DraftKings prices via scoresandstats. The notes ("Heads up:") line says so on screen.
const FIGHTS_11_12 = 'Fights 11–12 (Wellmaker–Yannis, Hill–Dyer): DraftKings via scoresandstats.com, Dec 8.';
test('R1: screen says fights 11-12 have a different source/date than the card-wide line', () => {
  assert.ok(card.notes.includes(FIGHTS_11_12), 'notes line in the data file');
  const html = U.screenHtml([card], '2026-12-11');
  assert.equal((html.match(/Captured Dec 9/g) || []).length, 1);
  assert.match(html, /Heads up: [^<]*Fights 11–12 \(Wellmaker–Yannis, Hill–Dyer\): DraftKings via scoresandstats\.com, Dec 8\./);
  const pair = (o) => card.fights.find((f) => f.order === o);
  assert.deepEqual([pair(11).a_odds, pair(11).b_odds, pair(12).a_odds, pair(12).b_odds], [-175, 145, 200, -245]);
});

// U3: the public build (no --with-prices) still hides UFC prices and the price-source line on the finished card.
test('U3: public build hides UFC 335 prices; results show without a record', () => {
  const pub = buildHtml({ public: true });
  const cards = JSON.parse(/window\.BL_UFC = (.*?);\n/s.exec(pub)[1]);
  const c = cards.find((x) => x.event === card.event);
  assert.ok(c && !('odds' in c), 'card-wide price info dropped');
  for (const f of c.fights) assert.ok(!('a_odds' in f) && !('b_odds' in f), f.order + ' prices dropped');
  assert.doesNotMatch(pub, /cbssports/);
  const html = U.screenHtml(cards, '2026-12-13');
  assert.doesNotMatch(html, /Not BetMGM prices|Favorite: /);
  assert.match(html, /No record yet\./);
  assert.match(html, /No contest — bet refunded/);
  assert.ok(html.includes('Winner: Diego Lopes · KO (punch), R1, 0:58'));
});

let playwright = null;
try { playwright = require('playwright'); } catch (e) { playwright = null; }
const skip = playwright ? false : 'playwright not available';

test('R1 browser: UFC tab with the real card at 320 and 390px', { skip }, async () => {
  const HTML = path.join(__dirname, '..', '.test-r1-' + process.pid + '.html');
  fs.writeFileSync(HTML, buildHtml());
  const browser = await playwright.chromium.launch();
  try {
    for (const width of [320, 390]) {
      const context = await browser.newContext({ viewport: { width, height: 800 }, hasTouch: true, isMobile: true });
      await context.route('**/*', (r) => (r.request().url().startsWith('file:') ? r.continue() : r.abort()));
      await context.addInitScript(() => {
        try { localStorage.setItem('bl-age-ok', 'yes'); } catch (e) { /* none */ }
        const T = new Date('2026-12-13T12:00:00-05:00').getTime(), D = Date;   // fixed "today": Sun Dec 13 (day after the card)
        // eslint-disable-next-line no-global-assign
        Date = class extends D { constructor(...a) { super(...(a.length ? a : [T])); } static now() { return T; } };
      });
      const page = await context.newPage();
      const errors = [];
      page.on('pageerror', (e) => errors.push(String(e)));
      await page.goto(pathToFileURL(HTML).href);
      await page.click('.tab[data-tab="ufc"]');
      const body = await page.locator('#ufc-body').innerText();
      assert.match(body, /UFC 335/);
      // U3: the card is final, so it sits under "Last card: results"; source/captured line and notes still show there.
      assert.match(body, /Last card: results\s+UFC 335/i);   // h2 is upper-cased by CSS
      assert.match(body, /Source: cbssports\.com\. Captured Dec 9, 2026\. Not BetMGM prices\./);
      assert.ok(body.includes(FIGHTS_11_12), width + ' fights 11-12 source line on screen');
      // A results row shows the favorite's captured price + break-even (the underdog's price isn't shown once final).
      const rows = await page.$$eval('#ufc-body li.ufc-result', (els) => els.map((e) => e.innerText));
      assert.equal(rows.length, card.fights.length, width + ' one row per fight');
      card.fights.forEach((f, i) => {
        const fav = U.favorite(f);
        const p = (fav.price < 0 ? '−' : '+') + Math.abs(fav.price);
        assert.match(rows[i], new RegExp('Favorite: ' + fav.name + '\\s+' + p + '\\s+' + (odds.breakEven(fav.price) * 100).toFixed(1) + '%'),
          width + ' row ' + f.order + ' favorite price');
        const g = U.grade(f);
        if (g === 'nc') assert.match(rows[i], /^NC\b[\s\S]*No contest — bet refunded/, width + ' NC row');
        else {
          assert.match(rows[i], new RegExp('^' + (g === 'won' ? 'Won' : 'Lost') + '\\b'), width + ' row ' + f.order + ' chip');
          assert.ok(rows[i].includes('Winner: ' + f.winner + ' · ' + f.method + ', R' + f.round), width + ' row ' + f.order + ' winner line');
        }
      });
      assert.doesNotMatch(body, /No result yet|Winner not matched|No prices yet|No favorite/);
      assert.match(body, /Favorites record\s+15–11\s+If you'd bet \$100 on every favorite: −\$294\.69 \(on \$2,600\)/i);
      assert.equal((body.match(/BetMGM/g) || []).length, (body.match(/Not BetMGM prices\./g) || []).length);
      assert.doesNotMatch(body, /undefined|NaN|null/);
      assert.ok(await page.evaluate((w) => document.documentElement.scrollWidth <= w, width), 'fits ' + width);
      const spill = await page.$$eval('#ufc-body .side-add', (els) => els.filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent));
      assert.deepEqual(spill, [], 'tile content spills at ' + width);
      assert.deepEqual(errors, []);
      await context.close();
    }
  } finally {
    await browser.close();
    fs.rmSync(HTML, { force: true });
  }
});

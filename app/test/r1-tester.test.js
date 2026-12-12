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
    assert.equal(f.winner, null, f.order + ' winner (fight not held yet)');
  }
  assert.ok(readUfc(UFC_DIR).some((c) => c.event === card.event), 'build reads the card');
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
        const T = new Date('2026-12-11T12:00:00-05:00').getTime(), D = Date;   // fixed "today": Fri Dec 11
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
      assert.match(body, /Source: cbssports\.com\. Captured Dec 9, 2026\. Not BetMGM prices\./);
      assert.ok(body.includes(FIGHTS_11_12), width + ' fights 11-12 source line on screen');
      for (const f of card.fights) {
        for (const s of ['a', 'b']) {
          assert.ok(body.includes(f[s]), width + ' ' + f[s]);
          const p = f[s + '_odds'];
          assert.ok(body.includes((p < 0 ? '−' : '+') + Math.abs(p)), width + ' price ' + f[s] + ' ' + p);
        }
      }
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

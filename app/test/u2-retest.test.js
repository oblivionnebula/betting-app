// U2 retest after send-back #1 (fix 1412cf0): dash/space-tolerant NC, any "draw" refunds, no undefined/null/NaN on screen,
// new breaks (Withdrawn, overturned, padded winners), Riyadh record, and a messy-data browser pass at 320/390px.
// Fake fighters only (Ann/Bea) except the frozen Riyadh fixture. Run: node --test
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');
const U = require('../src/ufc.js');
const { buildHtml } = require('../build.js');

const UFC_DIR = path.join(__dirname, 'fixtures', 'ufc');
const DATA_FILE = path.join(__dirname, 'fixtures', 'app-data.json');
const text = (html) => html.replace(/<[^>]+>/g, ' ').replace(/&#39;/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ');
const F = (o) => Object.assign({ a: 'Ann', b: 'Bea', a_odds: -150, b_odds: 130, winner: 'Ann', method: 'KO/TKO', round: 1, time: '1:00' }, o);
const final = (fights) => ({ schema: 'ufc-card-v1', status: 'final', date: '2026-01-10', event: 'Fake Night', fights });
const upcoming = (fights) => ({ schema: 'ufc-card-v1', status: 'upcoming', date: '2099-01-10', event: 'Fake Future', fights });
const JUNK = /undefined|\bnull\b|NaN|Rundefined|·\s*·|·\s*$|·\s*,|·\s*\)|,\s*,|\(\s*\)/;

test('U2 retest 1: NC with any dash or spacing grades nc (the send-back repro first)', () => {
  assert.equal(U.grade({ a: 'A', b: 'B', a_odds: -150, b_odds: 130, winner: 'A', method: 'No–contest' }), 'nc');
  ['No—contest', 'No‐contest', 'No‑contest', 'No‒contest', 'No―contest', 'No−contest', '  No   contest  ',
    'No contest', 'no\tcontest', 'NO - CONTEST', 'NC', 'nc', ' NC ', 'NC (overturned)', 'Overturned to No Contest']
    .forEach((m) => assert.equal(U.grade(F({ method: m })), 'nc', JSON.stringify(m)));
});

test('U2 retest 2: any draw refunds even with a winner; winner-null draw/NC rows say refunded, not "No result yet"', () => {
  ['Draw', 'Majority Draw', 'Split Draw', 'Technical Draw', 'Draw (majority)', 'split draw', ' DRAW '].forEach((m) => {
    assert.equal(U.grade(F({ method: m })), 'draw', m);
    assert.equal(U.grade(F({ method: m, winner: 'Bea' })), 'draw', m + ' / underdog winner');
  });
  const t = text(U.screenHtml([final([F({ winner: null, method: 'Majority Draw' }), F({ winner: null, method: 'No–contest' })])], '2026-06-01'));
  assert.match(t, /Draw — bet refunded/); assert.match(t, /No contest — bet refunded/);
  assert.doesNotMatch(t, /No result yet/);
  const r = U.record([final([F({ method: 'Split Draw' }), F({ method: 'No–contest', winner: 'Bea' })])]);
  assert.deepEqual([r.won, r.lost, r.excluded, r.staked, r.net], [0, 0, 2, 0, 0]);
});

test('U2 retest 3: no undefined/null/NaN/dangling separators with missing fields', () => {
  const messy = [
    {}, { a: null, b: undefined, weight: null, rounds: NaN }, { weight: 'Flyweight' }, { rounds: 3 }, { a: 'Ann', b: 'Bea', a_odds: -150, b_odds: 130 },
    { a: { x: 1 }, b: ['z'], weight: {}, rounds: [3], a_odds: -150, b_odds: 130 },
  ];
  const results = [
    {}, F({ method: undefined }), F({ round: undefined }), F({ time: undefined }), F({ method: null, round: null, time: null }),
    F({ method: '', round: NaN, time: '' }), F({ a: undefined, winner: 'Ann' }), F({ round: 'undefined'.slice(0, 0) }), F({ winner: null, method: null }),
  ];
  const t = text(U.screenHtml([upcoming(messy), final(results)], '2026-06-01'));
  assert.doesNotMatch(t, JUNK, t);
});

test('U2 retest: words that only contain "draw" or "nc" are normal results', () => {
  ['Withdrawn', 'drawn out', 'KO (drawn-out fight)', 'Submission (rear-naked choke)', 'NCAA rules', 'Decision (unanimous)']
    .forEach((m) => assert.equal(U.grade(F({ method: m })), 'won', m));
});

test('U2 retest: Riyadh record is still 9–5, +$82.44 on $1,400', () => {
  const r = U.record([JSON.parse(fs.readFileSync(path.join(UFC_DIR, '2026-12-05-riyadh.json'), 'utf8'))]);
  assert.deepEqual([r.won, r.lost, r.staked, U.signedMoney(r.net)], [9, 5, 1400, '+$82.44']);
});

// Hand-entered results with stray spaces: " Ann " won as the favorite. Expected: counts as a win, never says "No prices yet".
// Fixed in U2b (names trimmed/normalized before comparing).
test('U2 retest: a winner name with leading/trailing spaces still grades and never says "No prices yet"', () => {
  assert.equal(U.grade(F({ winner: ' Ann ' })), 'won');
  assert.equal(U.grade(F({ winner: 'Bea\n' })), 'lost');
  const t = text(U.screenHtml([final([F({ winner: ' Ann ' })])], '2026-06-01'));
  assert.doesNotMatch(t, /No prices yet/);
  assert.match(t, /1–0/);
});

test('U2b: winner names compare after trimming, space-collapsing, any case and any hyphen', () => {
  assert.equal(U.grade(F({ winner: '  Ann  ' })), 'won', 'leading/trailing spaces');
  assert.equal(U.grade(F({ winner: '\tBea ' })), 'lost', 'padded underdog');
  assert.equal(U.grade(F({ a: 'Ann Lee', winner: 'Ann  Lee' })), 'won', 'double internal space');
  assert.equal(U.grade(F({ a: 'Ann  Lee', winner: 'Ann Lee' })), 'won', 'double space in the fighter name');
  assert.equal(U.grade(F({ winner: 'ANN' })), 'won', 'upper case');
  assert.equal(U.grade(F({ winner: 'bea' })), 'lost', 'lower case');
  assert.equal(U.grade(F({ a: 'Ann Lee-Park', winner: 'Ann Lee\uFE63Park' })), 'won', 'U+FE63 small hyphen-minus');
  assert.equal(U.grade(F({ a: 'Ann Lee-Park', winner: 'Ann Lee\uFF0DPark' })), 'won', 'U+FF0D fullwidth hyphen-minus');
  assert.equal(U.grade(F({ b: 'Bea\u2013Day', winner: 'bea-day ' })), 'lost', 'en dash in the fighter name');
  assert.equal(U.grade(F({ winner: '   ' })), 'none', 'blank winner');
  assert.equal(U.grade(F({ winner: 'Cy' })), 'none', 'someone else');
  const r = U.record([final([F({ winner: ' Ann ' }), F({ winner: 'BEA' }), F({ winner: 'ann' })])]);
  assert.deepEqual([r.won, r.lost, r.staked], [2, 1, 300]);
});

test('U2b: U+FE63/U+FF0D hyphens in the method still read as no contest', () => {
  ['No\uFE63contest', 'No\uFF0Dcontest'].forEach((m) => assert.equal(U.grade(F({ method: m })), 'nc', JSON.stringify(m)));
});

test('U2b: a no contest overturned to a win grades the winner, not NC', () => {
  assert.equal(U.grade(F({ method: 'KO (no contest overturned to win)' })), 'won');
  assert.equal(U.grade(F({ method: 'KO (No Contest overturned to a win)', winner: 'Bea' })), 'lost');
  assert.equal(U.grade(F({ method: 'Overturned to No Contest' })), 'nc');
  assert.equal(U.grade(F({ method: 'NC (overturned)' })), 'nc');
});

let playwright = null;
try { playwright = require('playwright'); } catch (e) { playwright = null; }
test('U2 retest browser: messy fights at 320/390px — no junk text, fits, muted Favorite tag', { skip: playwright ? false : 'playwright not available' }, async () => {
  const FILE = path.join(__dirname, '..', '.test-u2-retest-' + process.pid + '.html');
  const cards = [upcoming([{ a: 'Ann Averylongsurnamewithoutanybreaks', b: 'Bea', a_odds: -150, b_odds: 130 }, {}, { weight: 'Flyweight', a: 'Cy', b: 'Di', a_odds: -110, b_odds: -110 }]),
    final([F({ method: 'Majority Draw', winner: null }), F({ method: 'No–contest' }), F({ method: undefined, round: undefined, time: undefined }), F({})])];
  const html = buildHtml({ dataFile: DATA_FILE, ufcDir: UFC_DIR }).replace(/window\.BL_UFC = .*;\n/, () => 'window.BL_UFC = ' + JSON.stringify(cards).replace(/</g, '\\u003c') + ';\n');
  fs.writeFileSync(FILE, html);
  const browser = await playwright.chromium.launch();
  try {
    for (const width of [320, 390]) {
      const context = await browser.newContext({ viewport: { width, height: 800 }, hasTouch: true, isMobile: true });
      await context.route('**/*', (r) => (r.request().url().startsWith('file:') ? r.continue() : r.abort()));
      await context.addInitScript(() => { try { localStorage.setItem('bl-age-ok', 'yes'); } catch (e) { /* none */ } });
      const page = await context.newPage();
      const errors = [];
      page.on('pageerror', (e) => errors.push(String(e)));
      await page.goto(pathToFileURL(FILE).href);
      await page.click('.tab[data-tab="ufc"]');
      const body = await page.locator('#ufc-body').innerText();
      assert.doesNotMatch(body, JUNK, width + ': ' + body);
      assert.match(body, /Even fight/);
      assert.match(body, /Draw — bet refunded/); assert.match(body, /No contest — bet refunded/);
      assert.ok(await page.evaluate((w) => document.documentElement.scrollWidth <= w, width), 'fits ' + width);
      const tag = await page.$eval('#ufc-body .fav-tag', (e) => { const s = getComputedStyle(e); return { c: s.color, bg: s.backgroundColor }; });
      assert.doesNotMatch(tag.c, /163,\s*255,\s*18/, 'tag not lime');
      assert.match(tag.bg, /rgba\(0, 0, 0, 0\)|transparent/);
      assert.deepEqual(errors, []);
      await context.close();
    }
  } finally {
    await browser.close();
    try { fs.unlinkSync(FILE); } catch (e) { /* gone */ }
  }
});

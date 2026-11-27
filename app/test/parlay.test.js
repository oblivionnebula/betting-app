// Parlay calculator logic and wording (T6). Run: node --test
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const parlay = require('../src/parlay.js');
const view = require('../src/parlay-view.js');
const glossary = require('../src/glossary.js');
const odds = require('../src/odds.js');
const render = require('../src/render.js');
const cards = require('../src/cards.js');
const fs = require('fs');
const path = require('path');

const near = (a, b, tol = 0.00005) => assert.ok(Math.abs(a - b) < tol, a + ' should be about ' + b);
const legs = (...o) => o.map((x) => ({ odds: x }));

test('American to decimal odds and back', () => {
  near(parlay.toDecimal(-110), 1.909091);
  near(parlay.toDecimal(120), 2.2);
  near(parlay.toDecimal(100), 2);
  near(parlay.toDecimal(-200), 1.5);
  near(parlay.toAmerican(2.2), 120);
  near(parlay.toAmerican(1.5), -200);
  near(parlay.toAmerican(2), 100);
  [0, 50, -99, 110.5, NaN, '-110'].forEach((v) => assert.throws(() => parlay.toDecimal(v), String(v)));
});

test('two -110 legs: +264.46, decimal 3.6446, break-even about 27.44%', () => {
  const r = parlay.calculateParlay(legs(-110, -110), '100');
  assert.equal(r.ok, true);
  assert.equal(r.kind, 'parlay');
  near(r.decimal, 3.6446, 0.0001);
  near(r.american, 264.46, 0.01);
  near(r.breakEven, 0.2744, 0.0001);
  near(r.profit, 264.46, 0.01);
  near(r.total, 364.46, 0.01);
  assert.equal(parlay.formatAmerican(r.american), '+264.46');
  assert.equal(odds.formatPct(r.breakEven, 2), '27.44%');
});

test('four -110 legs: about +1228.33, break-even about 7.53%', () => {
  const r = parlay.calculateParlay(legs(-110, -110, -110, -110), '100');
  near(r.american, 1228.33, 0.01);
  near(r.breakEven, 0.0753, 0.0001);
  assert.equal(parlay.formatAmerican(r.american), '+1,228.33');
  assert.equal(parlay.formatMoney(r.profit), '$1,228.33');
});

test('combined break-even is 1 / combined decimal, and mixed odds work', () => {
  const r = parlay.calculateParlay(legs(-150, 120, -110), '10');
  const dec = (1 + 100 / 150) * 2.2 * (1 + 100 / 110);
  near(r.decimal, dec);
  near(r.breakEven, 1 / dec);
  near(r.profit, 10 * (dec - 1));
});

test('a combo of short favorites can have minus combined odds', () => {
  const r = parlay.calculateParlay(legs(-500, -500), '100'); // 1.2 * 1.2 = 1.44
  near(r.decimal, 1.44);
  near(r.american, -227.27, 0.01);
  assert.equal(parlay.formatAmerican(r.american), '−227.27');
});

test('push / void legs drop out; one leg left is a single bet; all pushed is a refund', () => {
  let r = parlay.calculateParlay([{ odds: -110 }, { odds: 150, result: 'push' }, { odds: -110 }], '100');
  assert.equal(r.kind, 'parlay');
  assert.equal(r.activeLegs, 2);
  assert.equal(r.droppedLegs, 1);
  near(r.american, 264.46, 0.01);
  r = parlay.calculateParlay([{ odds: -110 }, { odds: 150, result: 'void' }], '100');
  assert.equal(r.kind, 'single');
  near(r.american, -110, 0.0001);
  assert.equal(parlay.formatAmerican(r.american), '−110');
  near(r.breakEven, odds.breakEven(-110));
  r = parlay.calculateParlay([{ odds: -110, result: 'push' }, { odds: 150, result: 'push' }], '25');
  assert.equal(r.kind, 'refund');
  assert.equal(r.profit, 0);
  assert.equal(r.total, 25);
});

test('invalid odds, leg counts and stakes are rejected with friendly messages', () => {
  assert.match(parlay.calculateParlay(legs(-110), '10').error, /at least 2 legs/);
  assert.match(parlay.calculateParlay([], '10').error, /at least 2 legs/);
  assert.match(parlay.calculateParlay(legs(...Array(11).fill(-110)), '10').error, /at most 10 legs/);
  assert.equal(parlay.calculateParlay(legs(...Array(10).fill(-110)), '10').ok, true);
  [0, 50, -99, 110.5, null, '-110'].forEach((bad) => {
    const r = parlay.calculateParlay([{ odds: -110 }, { odds: bad }], '10');
    assert.equal(r.ok, false, String(bad));
    assert.match(r.error, /^Leg 2: Odds need to look like/);
  });
  ['1e308', '0.001', '0', '', 'abc', '1000000.01'].forEach((s) => {
    assert.equal(parlay.calculateParlay(legs(-110, -110), s).error, odds.STAKE_ERROR, s);
  });
  assert.equal(parlay.calculateParlay(legs(-110, -110), '$1,000,000').ok, true);
});

test('huge parlays never show Infinity or NaN', () => {
  const r = parlay.calculateParlay(legs(...Array(10).fill(100000)), '1000000');
  const html = view.renderResult(legs(...Array(10).fill(100000)), '1000000');
  assert.ok(isFinite(r.total));
  assert.doesNotMatch(html, /Infinity|NaN|e\+/);
});

test('same-game legs are detected (case and spaces ignored)', () => {
  const g = parlay.sameGameGroups([{ game: 'RIV @ LAK' }, { game: ' riv @ lak' }, { game: 'HBR @ SPR' }, { game: null }, {}]);
  assert.deepEqual(g, [{ game: 'RIV @ LAK', count: 2 }]);
  assert.deepEqual(parlay.sameGameGroups([{ game: 'A' }, { game: 'B' }]), []);
});

test('all-legs chance for the four-leg example', () => {
  near(parlay.allLegsChance(0.55, 4), 0.0915, 0.0001);
  assert.equal(parlay.allLegsChance(0.5, 4), 0.0625);
});

test('result view: all-legs warning, break-even next to odds, correlation warning only for same-game legs', () => {
  const two = [{ odds: -110, game: 'RIV @ LAK' }, { odds: -110, game: 'HBR @ SPR' }];
  let html = view.renderResult(two, '10');
  assert.match(html, /Every leg must win — one miss and the whole parlay loses\./);
  assert.match(html, /\+264\.46/);
  assert.match(html, /27\.44%/);
  assert.doesNotMatch(html, /Same-game legs/);
  html = view.renderResult([{ odds: -110, game: 'RIV @ LAK' }, { odds: 105, game: 'RIV @ LAK' }], '10');
  assert.match(html, /Same-game legs/);
  assert.match(html.replace(/&#39;/g, "'"), /don't behave like separate coin flips/);
  assert.match(html, /may price these combos differently or not allow them/);
  assert.match(view.renderResult([{ odds: -110 }], '10'), /Add at least 2 legs/);
  const legsHtml = view.renderLegs([{ id: 'leg1', label: 'Test <b>', odds: -115, game: null, result: 'pending' }]);
  assert.match(legsHtml, /−115<\/button> <button[^>]*>53\.5%/, 'each leg shows break-even next to its odds');
  assert.match(legsHtml, /Test &lt;b&gt;/, 'labels are escaped');
});

test('four-leg example uses the right numbers and is labeled as an example', () => {
  const t = view.renderFourLegExample().replace(/<[^>]+>/g, ' ');
  assert.match(t, /EXAMPLE/);
  assert.match(t, /52\.38%/);
  assert.match(t, /\+1,228\.33/);
  assert.match(t, /7\.53%/);
  assert.match(t, /9\.15%/);
  assert.match(t, /6\.25%/);
  assert.match(t, /about 9 times out of 100/);
});

test('glossary has Parlay, Leg, Correlation / same-game and Combined odds, and every parlay word is defined', () => {
  ['parlay', 'leg', 'correlation', 'combined-odds'].forEach((k) => {
    const e = glossary.TERMS[k];
    ['term', 'short', 'story', 'screen', 'rule'].forEach((f) => assert.ok(e[f], k + '.' + f));
  });
  assert.equal(glossary.findTerm('what is a same game parlay?'), 'correlation');
  assert.equal(glossary.findTerm('combined odds?'), 'combined-odds');
  const html = view.renderFourLegExample() + view.renderResult([{ odds: -110, game: 'X' }, { odds: 120, game: 'X' }], '10') +
    view.renderLegs([{ id: 'a', label: 'a', odds: -110, game: 'X', result: 'push' }]);
  [...html.matchAll(/data-term="([^"]+)"/g)].forEach((m) => assert.ok(glossary.TERMS[m[1]], m[1]));
});

test('Best Props cards: Add to parlay only when there is a price', () => {
  const d = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'samples', 'demo-snapshot.json'), 'utf8'));
  d.markets.find((m) => m.id === 'demo-m2').american_odds = null;
  const list = cards.buildCards(d, new Date('2026-11-27T12:00:00Z'), { builtInDemo: true });
  const noPrice = render.renderCard(list.find((c) => c.id === 'demo-m2'), d);
  assert.doesNotMatch(noPrice, /add-leg/);
  assert.match(noPrice, /Can't add to a practice parlay: there is no price in this snapshot\./);
  const ok = render.renderCard(list.find((c) => c.id === 'demo-m1'), d);
  assert.match(ok, /class="btn btn-secondary add-leg" data-market="demo-m1"/);
  assert.match(ok, /data-odds="-115"/);
  assert.match(ok, /data-game="RIV @ LAK"/);
});

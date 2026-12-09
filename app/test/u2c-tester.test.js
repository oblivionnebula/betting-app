// U2c Tester (Tess, 2026-12-09): try to break the "Winner not matched" / "No prices yet" label. Fake fighters only.
// Run: node --test
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const U = require('../src/ufc.js');

const text = (html) => html.replace(/<[^>]+>/g, ' ').replace(/&#39;/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ');
const F = (o) => Object.assign({ a: 'Ann Lee-Cox', b: 'Bea Day', a_odds: -150, b_odds: 130, winner: 'Ann Lee-Cox', method: 'KO/TKO' }, o);
const final = (fights) => ({ schema: 'ufc-card-v1', status: 'final', date: '2026-01-10', event: 'Fake Night', fights });
const results = (fights) => { const t = text(U.screenHtml([final(fights)], '2026-06-01')); return t.slice(t.indexOf('Last card: results')); };
const LABELS = /Winner not matched|No prices yet|No result yet|No favorite/;

test('U2b-normalised winners (spacing/case/dashes) still grade Won/Lost, no "Winner not matched"', () => {
  [' ann  lee-cox ', 'ANN LEE–COX', 'Ann\tLee−Cox', 'Ann Lee－Cox'].forEach((w) => {
    const t = results([F({ winner: w })]);
    assert.match(t, /\bWon\b/, JSON.stringify(w));
    assert.doesNotMatch(t, LABELS, JSON.stringify(w));
  });
  const t = results([F({ winner: '  BEA   day ' })]);
  assert.match(t, /\bLost\b/);
  assert.doesNotMatch(t, LABELS);
});

test('winner matches a fighter but one price invalid -> "No prices yet", out of record', () => {
  [[-150, 0], [0, 130], [-150, 99], [-99, 130], [-150, '130'], ['-150', 130], [-150, NaN], [-150, Infinity],
    [-150, -150.5], [-150, ''], ['', ''], [-150, null], [-150, undefined], [{}, 130], [[-150], 130], [true, 130]].forEach(([a, b]) => {
    const f = F({ a_odds: a, b_odds: b });
    const t = results([f]);
    assert.match(t, /No prices yet/, String(a) + '/' + String(b));
    assert.doesNotMatch(t, /Winner not matched|No favorite|\bWon\b|\bLost\b/, String(a) + '/' + String(b));
    assert.match(t, /No record yet\./);
  });
});

test('missing price keys entirely (not just null) -> "No prices yet"', () => {
  const f = { a: 'Ann', b: 'Bea', winner: 'Ann', method: 'KO/TKO' };
  assert.match(results([f]), /No prices yet/);
});

test('winner set but blank/whitespace -> "No result yet"; non-text winner with valid prices -> "Winner not matched"', () => {
  ['', '   ', ' ', null, undefined].forEach((w) => {
    const t = results([F({ winner: w })]);
    assert.match(t, /No result yet/, JSON.stringify(w));
    assert.doesNotMatch(t, /Winner not matched|No prices yet/, JSON.stringify(w));
  });
  // a number typed as the winner: shown, not graded, labelled as unmatched (never "undefined"/"NaN")
  const t = results([F({ winner: 7 })]);
  assert.match(t, /Winner not matched/);
  assert.doesNotMatch(t, /undefined|NaN|null/);
});

test('blank winner with missing prices -> "No result yet" wins over "No prices yet"', () => {
  assert.match(results([F({ winner: null, a_odds: null })]), /No result yet/);
});

test('even prices written two ways (-100/+100, +100/+100) with unmatched winner -> "No favorite"', () => {
  [[-100, 100], [100, 100], [-110, -110]].forEach(([a, b]) => {
    const t = results([F({ a_odds: a, b_odds: b, winner: 'Cat Fay' })]);
    assert.match(t, /No favorite/);
    assert.doesNotMatch(t, /Winner not matched|No prices yet/);
  });
});

test('both fighters with the same name: no crash, winner grades against favorite side', () => {
  const t = results([F({ a: 'Ann', b: 'Ann', a_odds: -150, b_odds: 130, winner: 'Ann' })]);
  assert.match(t, /\bWon\b/);
  const t2 = results([F({ a: 'Ann', b: 'Ann', a_odds: -150, b_odds: 130, winner: 'Bea' })]);
  assert.match(t2, /Winner not matched/);
});

test('huge valid prices and HTML in the winner are handled (escaped, label right)', () => {
  const t = results([F({ a_odds: -100000, b_odds: 50000, winner: 'Cat' })]);
  assert.match(t, /Winner not matched/);
  const html = U.screenHtml([final([F({ winner: '<img src=x onerror=alert(1)>' })])], '2026-06-01');
  assert.doesNotMatch(html, /<img src=x/);
  assert.match(text(html), /Winner not matched/);
});

test('mixed card: each fight gets its own label; record counts only matched, priced fights', () => {
  const fights = [
    F({ order: 1, winner: 'Ann Lee-Cox' }), // won
    F({ order: 2, winner: 'Bea Day' }), // lost
    F({ order: 3, winner: 'Cat Fay' }), // not matched
    F({ order: 4, winner: 'Ann Lee-Cox', b_odds: null }), // no prices
    F({ order: 5, winner: null }), // no result
    F({ order: 6, a_odds: -110, b_odds: -110 }), // no favorite
  ];
  const html = U.screenHtml([final(fights)], '2026-06-01');
  const chips = [...html.matchAll(/<li class="ufc-result"><span class="chip [^"]+">([^<]+)<\/span>/g)].map((m) => m[1]);
  assert.deepEqual(chips, ['Won', 'Lost', 'Winner not matched', 'No prices yet', 'No result yet', 'No favorite']);
  const r = U.record([final(fights)]);
  assert.deepEqual([r.won, r.lost, r.excluded, r.fights], [1, 1, 0, 2]);
});

test('upcoming-fight tiles unchanged: priced, half-priced, even', () => {
  const up = (fights) => ({ schema: 'ufc-card-v1', status: 'upcoming', date: '2026-12-31', event: 'Fake Up', fights });
  const t = text(U.screenHtml([up([F({ winner: null })])], '2026-06-01'));
  assert.match(t, /Favorite Ann Lee-Cox/);
  assert.match(t, /Market's chance ?: Ann Lee-Cox/);
  assert.doesNotMatch(t, /Winner not matched/);
  const t2 = text(U.screenHtml([up([F({ winner: null, b_odds: 0 })])], '2026-06-01'));
  assert.equal((t2.match(/No prices yet/g) || []).length, 2);
  assert.doesNotMatch(t2, /Market's chance|Winner not matched/);
  const t3 = text(U.screenHtml([up([F({ winner: null, a_odds: -110, b_odds: -110 })])], '2026-06-01'));
  assert.match(t3, /Even fight: the market has no favorite\./);
});

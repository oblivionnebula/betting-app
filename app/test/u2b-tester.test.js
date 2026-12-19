// U2b Tester (2026-12-07): try to break grade() name normalization. Fake fighters only. Uncommitted.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const U = require('../src/ufc.js');

const F = (o) => Object.assign({ a: 'Ann', b: 'Bea', a_odds: -150, b_odds: 130, winner: 'Ann', method: 'KO/TKO' }, o);
const final = (fights) => ({ schema: 'ufc-card-v1', status: 'final', date: '2026-01-10', event: 'Fake Night', fights });

test('whitespace variants in winner match the favorite', () => {
  [' Ann ', '\tAnn\t', ' Ann ', 'Ann\n', ' Ann', '﻿Ann', 'ANN', 'ann', 'aNn'].forEach((w) =>
    assert.equal(U.grade(F({ winner: w })), 'won', JSON.stringify(w)));
  ['Bea ', ' bea', 'BEA\t'].forEach((w) => assert.equal(U.grade(F({ winner: w })), 'lost', JSON.stringify(w)));
});

test('multi-word names: tabs, NBSP and double spaces inside collapse', () => {
  const f = { a: 'Ann Lee', b: 'Bea Cox', a_odds: -200, b_odds: 170 };
  ['Ann\tLee', 'Ann Lee', 'Ann   Lee', ' ann  lee '].forEach((w) => assert.equal(U.grade(Object.assign({}, f, { winner: w })), 'won', JSON.stringify(w)));
  // favorite's own name stored messy
  assert.equal(U.grade({ a: ' Ann  Lee ', b: 'Bea Cox', a_odds: -200, b_odds: 170, winner: 'Ann Lee' }), 'won');
  assert.equal(U.grade({ a: 'Ann Lee', b: 'Bea\tCox ', a_odds: -200, b_odds: 170, winner: 'bea cox' }), 'lost');
});

test('hyphenated names with unusual dashes', () => {
  const f = { a: 'Ann Lee-Cox', b: 'Bea', a_odds: -200, b_odds: 170 };
  ['‐', '‑', '‒', '–', '—', '―', '−', '﹘', '﹣', '－'].forEach((d) =>
    assert.equal(U.grade(Object.assign({}, f, { winner: 'Ann Lee' + d + 'Cox' })), 'won', 'U+' + d.charCodeAt(0).toString(16)));
});

test('prefix / near-miss names do NOT match', () => {
  ['Anna', 'An', 'Ann Lee', 'Ann.', 'Ann-', 'Annie', 'A nn', 'Bean', ''].forEach((w) =>
    assert.equal(U.grade(F({ winner: w })), 'none', JSON.stringify(w)));
  assert.equal(U.grade({ a: 'Anna', b: 'Ann', a_odds: -150, b_odds: 130, winner: 'Ann' }), 'lost');
  assert.equal(U.grade({ a: 'Ann', b: 'Anna', a_odds: -150, b_odds: 130, winner: 'Anna' }), 'lost');
});

test('accents are NOT folded (no accented names in data/ufc; documented behaviour)', () => {
  assert.equal(U.grade({ a: 'José', b: 'Bea', a_odds: -150, b_odds: 130, winner: 'josé' }), 'won');
  assert.equal(U.grade({ a: 'José', b: 'Bea', a_odds: -150, b_odds: 130, winner: 'Jose' }), 'none');
  // NFC vs NFD of the same name
  assert.equal(U.grade({ a: 'José', b: 'Bea', a_odds: -150, b_odds: 130, winner: 'José' }), 'none');
});

test('non-string / missing winner or names never crash or match', () => {
  [null, undefined, 0, 1, {}, [], true, '   ', ' '].forEach((w) => assert.equal(U.grade(F({ winner: w })), 'none', String(w)));
  assert.equal(U.grade({ a: null, b: 'Bea', a_odds: -150, b_odds: 130, winner: '' }), 'none');
  assert.equal(U.grade({ a: undefined, b: 'Bea', a_odds: -150, b_odds: 130, winner: 'undefined' }), 'none');
  assert.equal(U.grade({ a: 'Ann', b: 'Bea', a_odds: -150, b_odds: 130, winner: ['Ann'] }), 'none');
  assert.equal(U.grade(null), 'none');
  assert.equal(U.grade(undefined), 'none');
});

test('no favorite (even prices) stays none even with matching winner', () => {
  assert.equal(U.grade(F({ a_odds: -110, b_odds: -110, winner: ' Ann ' })), 'none');
  assert.equal(U.grade(F({ a_odds: null, winner: 'Ann' })), 'none');
});

test('draws and NC variants still refunded regardless of winner spacing', () => {
  ['Draw', 'majority draw', 'Split Draw', 'Technical\tDraw'].forEach((m) => assert.equal(U.grade(F({ method: m, winner: ' Ann ' })), 'draw', m));
  ['No contest', 'No contest', 'No﹘contest', 'No﹣contest', 'No－contest', 'NC', 'nc (eye poke)',
    'Win overturned to No Contest', 'KO overturned to no contest', 'Overturned to No Contest', 'No contest (overturned)',
    'No Contest (win overturned)', 'Overturned to No Contest (was a win)']
    .forEach((m) => assert.equal(U.grade(F({ method: m, winner: 'Ann' })), 'nc', m));
});

test('"overturned to (a) win" grades the winner', () => {
  ['KO (no contest overturned to win)', 'No contest overturned to a win', 'NO CONTEST OVERTURNED TO A WIN', 'No-contest overturned  to win']
    .forEach((m) => {
      assert.equal(U.grade(F({ method: m, winner: 'Ann' })), 'won', m);
      assert.equal(U.grade(F({ method: m, winner: 'Bea' })), 'lost', m);
    });
});

test('record totals with messy winners', () => {
  const cards = [final([
    F({ winner: ' Ann ' }),                                  // won at -150 -> +66.67
    F({ winner: ' bea' }),                              // lost -> -100
    F({ winner: 'Anna' }),                                   // none (not counted)
    F({ method: 'No－contest', winner: 'Ann' }),         // nc excluded
    F({ method: 'Split Draw', winner: 'Bea' }),              // draw excluded
    F({ method: 'No contest overturned to a win', winner: 'ANN' }), // won -> +66.67
  ]), { status: 'upcoming', date: '2099-01-01', fights: [F({ winner: 'Ann' })] }];
  const r = U.record(cards);
  assert.deepEqual([r.won, r.lost, r.excluded, r.fights, r.staked, r.cards], [2, 1, 2, 3, 300, 1]);
  assert.ok(Math.abs(r.net - (2 * 100 / 1.5 - 100)) < 1e-9, String(r.net));
});

test('huge / odd prices still pick favorite and grade', () => {
  assert.equal(U.grade({ a: 'Ann', b: 'Bea', a_odds: -100000, b_odds: 50000, winner: ' ann ' }), 'won');
  assert.equal(U.grade({ a: 'Ann', b: 'Bea', a_odds: 120, b_odds: 300, winner: 'ANN' }), 'won');
});

test('both fighters with the same normalized name: winner matches favorite first', () => {
  assert.equal(U.grade({ a: 'Ann', b: 'ann ', a_odds: -150, b_odds: 130, winner: 'ANN' }), 'won');
});

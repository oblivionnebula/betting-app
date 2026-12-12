// U2c: a finished fight whose hand-entered winner matches neither fighter says "Winner not matched", not "No prices yet".
// "No prices yet" only shows when a price is really missing. Fake fighters (Ann/Bea) except the frozen Riyadh fixture.
// Run: node --test
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const U = require('../src/ufc.js');

const UFC_DIR = path.join(__dirname, 'fixtures', 'ufc');
const text = (html) => html.replace(/<[^>]+>/g, ' ').replace(/&#39;/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ');
const F = (o) => Object.assign({ a: 'Ann', b: 'Bea', a_odds: -150, b_odds: 130, winner: 'Ann', method: 'KO/TKO', round: 1, time: '1:00' }, o);
const final = (fights) => ({ schema: 'ufc-card-v1', status: 'final', date: '2026-01-10', event: 'Fake Night', fights });
const screen = (fights) => text(U.screenHtml([final(fights)], '2026-06-01'));

test('U2c: winner matches neither fighter + valid prices -> "Winner not matched", not "No prices yet", not in the record', () => {
  ['Cat', 'Annie', 'Ann Bea', 'B'].forEach((w) => {
    const f = F({ winner: w });
    assert.equal(U.grade(f), 'none', w);
    const t = screen([f]);
    assert.match(t, /Winner not matched/, w);
    assert.doesNotMatch(t, /No prices yet/, w);
    assert.match(t, new RegExp('Winner: ' + w), 'the entered winner is still shown: ' + w);
    assert.match(t, /No record yet\./, w);
  });
  const r = U.record([final([F({ winner: 'Cat' }), F({ winner: 'Ann' })])]);
  assert.deepEqual([r.won, r.lost, r.excluded, r.fights], [1, 0, 0, 1]);
});

test('U2c: missing or invalid prices still say "No prices yet" (with or without a matching winner)', () => {
  [[undefined, 130], [-150, null], ['abc', 130], [undefined, undefined]].forEach(([a, b]) => {
    ['Ann', 'Cat'].forEach((w) => {
      const t = screen([F({ a_odds: a, b_odds: b, winner: w })]);
      assert.match(t, /No prices yet/, String(a) + '/' + String(b) + '/' + w);
      assert.doesNotMatch(t, /Winner not matched/, String(a) + '/' + String(b) + '/' + w);
    });
  });
});

test('U2c: other labels unchanged (no winner -> "No result yet"; even prices -> "No favorite")', () => {
  assert.match(screen([F({ winner: null })]), /No result yet/);
  const t = screen([F({ a_odds: -110, b_odds: -110, winner: 'Cat' })]);
  assert.match(t, /No favorite/);
  assert.doesNotMatch(t, /Winner not matched|No prices yet/);
});

test('U2c: real Riyadh card record unchanged (9–5, +$82.44 on $1,400) and shows no "Winner not matched"', () => {
  const card = JSON.parse(fs.readFileSync(path.join(UFC_DIR, '2026-12-05-riyadh.json'), 'utf8'));
  const r = U.record([card]);
  assert.deepEqual([r.won, r.lost, r.staked, U.signedMoney(r.net)], [9, 5, 1400, '+$82.44']);
  assert.doesNotMatch(text(U.screenHtml([card], '2026-12-09')), /Winner not matched/);
});

// Live data changes as results are entered, so no fixed numbers here: only that the record adds up.
test('U2c: current data/ufc cards have no unmatched winners and the record adds up', () => {
  const dir = path.join(__dirname, '..', '..', 'data', 'ufc');
  const cards = fs.readdirSync(dir).filter((n) => n.endsWith('.json')).sort().map((n) => JSON.parse(fs.readFileSync(path.join(dir, n), 'utf8')));
  const r = U.record(cards);
  let graded = 0;
  cards.filter((c) => c && c.status === 'final').forEach((c) => (c.fights || []).forEach((f) => {
    const g = U.grade(f);
    assert.notEqual(g === 'none' && typeof f.winner === 'string' && f.winner.trim() && U.favorite(f), true, 'unmatched winner: ' + f.winner);
    if (g === 'won' || g === 'lost') graded++;
  }));
  assert.equal(r.won + r.lost, graded);
  assert.equal(r.fights, graded);
  assert.equal(r.staked, 100 * graded);
  assert.doesNotMatch(text(U.screenHtml(cards, '2026-12-09')), /Winner not matched/);
});

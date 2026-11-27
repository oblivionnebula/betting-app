// Odds, grading, freshness and sportsbook-label rules. Run: node --test
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const odds = require('../src/odds.js');
const grading = require('../src/grading.js');
const freshness = require('../src/freshness.js');
const sportsbook = require('../src/sportsbook.js');

const near = (a, b) => assert.ok(Math.abs(a - b) < 0.00005, a + ' should be about ' + b);

test('break-even from American odds', () => {
  near(odds.breakEven(-110), 0.5238);
  near(odds.breakEven(120), 0.4545);
  near(odds.breakEven(-115), 0.5349);
  near(odds.breakEven(100), 0.5);
  assert.equal(odds.formatPct(odds.breakEven(-115)), '53.5%');
  assert.equal(odds.formatPct(odds.breakEven(-110), 2), '52.38%');
  assert.equal(odds.formatPct(odds.breakEven(120), 2), '45.45%');
});

test('invalid odds are rejected', () => {
  [0, 50, -50, 99, -99, 110.5, NaN, Infinity, '-110', null, undefined].forEach((v) => {
    assert.equal(odds.isValidAmericanOdds(v), false, String(v));
  });
  assert.throws(() => odds.breakEven(0));
  assert.throws(() => odds.breakEven(-99));
  ['abc', '', '0', '+50', '-99', '1.5', '--110'].forEach((s) => assert.equal(odds.parseAmericanOdds(s), null, s));
});

test('odds text accepts minus sign, en dash, hyphen and plus', () => {
  assert.equal(odds.parseAmericanOdds('-115'), -115);
  assert.equal(odds.parseAmericanOdds('−115'), -115);
  assert.equal(odds.parseAmericanOdds('–115'), -115);
  assert.equal(odds.parseAmericanOdds('+120'), 120);
  assert.equal(odds.parseAmericanOdds(' 120 '), 120);
});

test('calculator: results and friendly errors', () => {
  const r = odds.calculate('–115', '50');
  assert.ok(r.ok);
  assert.equal(r.profit.toFixed(2), '43.48');
  assert.equal(r.total.toFixed(2), '93.48');
  assert.match(r.sentence, /53\.5%/);
  const p = odds.calculate('+120', '100');
  assert.equal(p.profit, 120);
  assert.equal(odds.calculate('50', '10').ok, false);
  assert.match(odds.calculate('50', '10').error, /like −110 or \+120/);
  assert.equal(odds.calculate('-110', '0').ok, false);
  assert.equal(odds.calculate('-110', 'abc').ok, false);
});

test('calculator: absurd or sub-cent stakes get a friendly message', () => {
  ['1e308', 'Infinity', '1000000.01', '0.001', '0.009', '-5'].forEach((s) => {
    const r = odds.calculate('-110', s);
    assert.equal(r.ok, false, s);
    assert.match(r.error, /between \$0\.01 and \$1,000,000/, s);
  });
  assert.equal(odds.calculate('-110', '0.01').ok, true);
  assert.equal(odds.calculate('-110', '1,000,000').ok, true);
  assert.doesNotMatch(odds.calculate('+120', '1000000').sentence, /Infinity|NaN/);
});

test('grading: hit / miss / push', () => {
  assert.equal(grading.gradeVsLine(63, 62.5, 'over'), 'hit');
  assert.equal(grading.gradeVsLine(62, 62.5, 'over'), 'miss');
  assert.equal(grading.gradeVsLine(62, 62.5, 'under'), 'hit');
  assert.equal(grading.gradeVsLine(5, 5, 'over'), 'push');
  assert.equal(grading.gradeVsLine(5, 5, 'under'), 'push');
  assert.equal(grading.gradeVsLine(6, 5, 'over'), 'hit');
  assert.equal(grading.gradeVsLine(0, 5, 'over'), 'miss', 'zero is a real value');
  assert.equal(grading.gradeVsLine(0, 0.5, 'under'), 'hit');
  assert.equal(grading.gradeVsLine(null, 5, 'over'), 'no-data');
});

test('push only possible on whole-number lines', () => {
  for (let v = 0; v <= 100; v++) assert.notEqual(grading.gradeVsLine(v, 62.5, 'over'), 'push');
  assert.equal(grading.describeOutcomes(62.5, 'over', 'yards').push, null);
  const d = grading.describeOutcomes(5, 'over', 'catches');
  assert.equal(d.hit, '6 or more catches');
  assert.equal(d.miss, '4 or fewer catches');
  assert.match(d.push, /exactly 5 catches is a push/);
  assert.equal(grading.describeOutcomes(62.5, 'under', 'yards').hit, '62 or fewer yards');
});

test('historical record counts hits, misses, pushes; skips missing data and different roles', () => {
  const rows = [
    { value: 6, comparable_role: true }, { value: 5, comparable_role: true }, { value: 0, comparable_role: true },
    { value: 9, comparable_role: false }, { value: null, comparable_role: null }, { value: 7, comparable_role: null }
  ];
  const r = grading.historicalRecord(rows, 5, 'over');
  assert.deepEqual([r.hits, r.misses, r.pushes, r.games, r.noData, r.notComparable], [2, 1, 1, 4, 1, 1]);
  near(r.hitRate, 2 / 3); // pushes left out
  assert.equal(r.rows.length, 6, 'every row is still listed');
});

const game = { kickoff: '2026-12-06T13:00:00-05:00' };
const mk = (o) => Object.assign({ american_odds: -110, snapshot_type: 'current', captured_at: '2026-12-06T08:00:00-05:00' }, o);
const at = (s) => new Date(s);

test('freshness rule', () => {
  assert.equal(freshness.priceStatus(mk({}), game, at('2026-12-06T09:00:00-05:00')).fresh, true);
  // exactly 12 hours is still fresh, a bit more is stale
  assert.equal(freshness.priceStatus(mk({ captured_at: '2026-12-05T21:00:00-05:00' }), game, at('2026-12-06T09:00:00-05:00')).fresh, true);
  const stale = freshness.priceStatus(mk({ captured_at: '2026-12-05T20:00:00-05:00' }), game, at('2026-12-06T09:00:00-05:00'));
  assert.equal(stale.fresh, false);
  assert.match(stale.reason, /13 hours old/);
  assert.match(freshness.priceStatus(mk({ captured_at: '2026-12-06T13:05:00-05:00' }), game, at('2026-12-06T14:00:00-05:00')).reason, /after kickoff/);
  assert.match(freshness.priceStatus(mk({}), game, at('2026-12-06T13:30:00-05:00')).reason, /already started/);
  assert.match(freshness.priceStatus(mk({ american_odds: null }), game, at('2026-12-06T09:00:00-05:00')).reason, /No price/);
  assert.match(freshness.priceStatus(mk({ snapshot_type: 'closing' }), game, at('2026-12-06T09:00:00-05:00')).reason, /not a current price/);
  assert.match(freshness.priceStatus(mk({ snapshot_type: 'opening' }), game, at('2026-12-06T09:00:00-05:00')).reason, /not a current price/);
  assert.equal(freshness.priceStatus(mk({ captured_at: null }), game, at('2026-12-06T09:00:00-05:00')).fresh, false);
  assert.match(freshness.priceStatus(mk({}), game, at('2026-12-01T09:00:00-05:00')).reason, /later than now/);
});

test('reference time: only the built-in demo is frozen; anything pasted uses the clock', () => {
  const now = new Date('2026-11-27T12:00:00Z');
  const md = (status) => ({ metadata: { status, generated_at: '2026-12-06T09:00:00-05:00' } });
  assert.equal(freshness.referenceTime(md('demo'), now, true).toISOString(), '2026-12-06T14:00:00.000Z');
  // A pasted snapshot that merely claims "demo" must not get the frozen clock.
  assert.equal(freshness.referenceTime(md('demo'), now, false), now);
  assert.equal(freshness.referenceTime(md('demo'), now), now);
  assert.equal(freshness.referenceTime(md('imported'), now, true), now);
  assert.equal(freshness.referenceTime(md('imported'), now, false), now);
});

test('only "betmgm" is labeled BetMGM', () => {
  assert.equal(sportsbook.bookLabel('betmgm'), 'BetMGM');
  assert.equal(sportsbook.bookLabel(' BetMGM '), 'BetMGM');
  ['Other book', 'Consensus', 'draftkings', 'fanduel', 'caesars', '', null].forEach((b) => {
    assert.notEqual(sportsbook.bookLabel(b), 'BetMGM', String(b));
    assert.equal(sportsbook.isBetMGM(b), false);
  });
  assert.equal(sportsbook.bookLabel('Other book'), 'Other book');
});

test('BetMGM name matching ignores case, spaces, punctuation and a trailing "sportsbook"', () => {
  ['BetMGM', 'betmgm', 'BETMGM', 'Bet MGM', 'bet_mgm', 'Bet-MGM', 'BetMGM Sportsbook', 'betmgm_sportsbook', ' BetMGM. '].forEach((b) => {
    assert.equal(sportsbook.isBetMGM(b), true, b);
    assert.equal(sportsbook.bookLabel(b), 'BetMGM', b);
  });
  ['BetMGM Casino', 'not betmgm', 'betmgm2', 'mgm', 'Sportsbook', 'BetRivers', 'DraftKings Sportsbook'].forEach((b) => {
    assert.equal(sportsbook.isBetMGM(b), false, b);
    assert.notEqual(sportsbook.bookLabel(b), 'BetMGM', b);
  });
  assert.equal(sportsbook.MISSING_BETMGM, 'No BetMGM price in this snapshot.');
});

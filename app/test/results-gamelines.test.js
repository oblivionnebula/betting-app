// W2k: the Results tab "Game lines" card wording (app/src/results.js). Up/Down/Even money line, named by its week,
// and hidden when the build found no finished week with graded picks. Run: node --test
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const results = require('../src/results.js');

const base = (g) => ({ results: { forward: [], lookback: [], gamelines_lastweek: g } });
const week = (pnl) => ({ season: 2026, week: 12, bets: 25, pnl: pnl, spread: '4–2', total: '4–5', moneyline: '6–4' });
const text = (html) => html.replace(/<[^>]+>/g, '');

test('winning week: "Up $74", named by its week and season', () => {
  const t = text(results.renderResults(base(week(74))));
  assert.match(t, /Game lines: week 12/);
  assert.match(t, /week 12 games \(2026\)/);
  assert.match(t, /spread 4–2, total 4–5, moneyline 6–4\. Up \$74 at \$100 a bet\./);
  assert.doesNotMatch(t, /last week|Down|Even/);
});

test('losing week: "Down $498" (no minus sign)', () => {
  const t = text(results.renderResults(base(week(-498))));
  assert.match(t, /\. Down \$498 at \$100 a bet\./);
  assert.doesNotMatch(t, /\$-|−\$|Up \$/);
});

test('break-even week: "Even"', () => {
  const t = text(results.renderResults(base(week(0))));
  assert.match(t, /\. Even at \$100 a bet\./);
  assert.doesNotMatch(t, /Up \$|Down \$/);
});

test('no week (null, missing, or an old record without a week): card hidden', () => {
  [null, undefined, { spread: '3–5', total: '3–4', moneyline: '4–5', pnl: -498 }].forEach((g) => {
    const h = results.renderResults(base(g));
    assert.doesNotMatch(h, /Game lines/);
    assert.doesNotMatch(h, /at \$100 a bet/);
  });
});

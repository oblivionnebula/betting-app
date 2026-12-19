// Expected value (EV) math and a repeatable practice simulation, for the "Expected value" lesson (spec E3).
// Pure functions only (no page code): tested with node --test. Math comes from odds.js.
// The win % is always the user's own estimate, never a fact: every result sentence says so.
// Simulations play made-up bets with a seeded random generator, so the same seed always gives the same result.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./odds.js'));
  else { root.BL = root.BL || {}; root.BL.ev = factory(root.BL.odds); }
})(this, function (odds) {
  'use strict';

  var MINUS = '−';
  var SHIFT = 3; // "If you're off by 3 points"
  var PCT_ERROR = 'Your estimated win % needs to be a number from 1 to 99, like 55.';
  var SIM_SIZES = [100, 500, 1000];

  // Average result of one bet: chance it wins × profit − chance it loses × stake. p is 0..1.
  function expectedValue(o, stake, p) {
    return p * odds.profit(o, stake) - (1 - p) * stake;
  }

  // "55", "55%", "55.5" -> 0.55 / 0.555. Must be more than 0 and less than 100. Returns null otherwise.
  function parsePct(text) {
    var s = String(text == null ? '' : text).replace(/[%\s]/g, '');
    if (!/^\d+(\.\d+)?$/.test(s)) return null;
    var n = Number(s);
    return n > 0 && n < 100 ? n / 100 : null;
  }

  // Whole-dollar-and-cents money with commas and a sign: +$5.00, −$0.73, $0.00.
  function signedMoney(n) {
    var r = Math.round(n * 100) / 100;
    if (r === 0) return '$0.00';
    var parts = Math.abs(r).toFixed(2).split('.');
    return (r < 0 ? MINUS : '+') + '$' + parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',') + '.' + parts[1];
  }

  // The calculator: text inputs in, numbers and plain sentences (or one friendly error) out.
  function calculate(oddsText, stakeText, pctText) {
    var o = odds.parseAmericanOdds(oddsText);
    if (o === null) return { ok: false, error: odds.ODDS_ERROR };
    var stake = odds.parseStake(stakeText);
    if (stake === null) return { ok: false, error: odds.STAKE_ERROR };
    var p = parsePct(pctText);
    if (p === null) return { ok: false, error: PCT_ERROR };
    var be = odds.breakEven(o), perBet = expectedValue(o, stake, p);
    var lowP = Math.max(0, p - SHIFT / 100), highP = Math.min(1, p + SHIFT / 100);
    var low = expectedValue(o, stake, lowP), high = expectedValue(o, stake, highP);
    var pctTxt = Math.round(p * 1000) / 10 + '%', gap = Math.round((p - be) * 1000) / 10;
    var verdict = gap > 0 ? 'At your ' + pctTxt + ' guess, this bet is +EV: ' + gap.toFixed(1) + ' points above its ' + odds.formatPct(be) + ' break-even.'
      : gap < 0 ? 'At your ' + pctTxt + ' guess, this bet is −EV: ' + Math.abs(gap).toFixed(1) + ' points below its ' + odds.formatPct(be) + ' break-even.'
      : 'At your ' + pctTxt + ' guess, this bet is right at its ' + odds.formatPct(be) + ' break-even.';
    return {
      ok: true, odds: o, stake: stake, p: p, breakEven: be,
      perBet: perBet, per100: perBet * 100, low: low, high: high,
      verdict: verdict,
      uncertainty: 'Your % is an estimate. If you\'re off by 3 points, the EV becomes ' + signedMoney(low) + ' to ' + signedMoney(high) + ' per bet.'
    };
  }

  // Seeded random numbers 0..1 (mulberry32). Same seed -> same sequence, so tests are repeatable.
  function rng(seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // Longest run of losses in a list of results (true = win, false = loss).
  function worstLosingStreak(results) {
    var worst = 0, run = 0;
    results.forEach(function (won) { run = won ? 0 : run + 1; if (run > worst) worst = run; });
    return worst;
  }

  // Plays n made-up bets that each win with chance p. Returns the totals (no real money, nothing saved).
  function simulate(o, stake, p, n, seed) {
    var next = rng(seed), win = odds.profit(o, stake), results = [], wins = 0;
    for (var i = 0; i < n; i++) { var w = next() < p; results.push(w); if (w) wins++; }
    return { bets: n, wins: wins, losses: n - wins, winPct: n ? wins / n : 0,
      profit: wins * win - (n - wins) * stake, worstStreak: worstLosingStreak(results), seed: seed };
  }

  // Lesson 24 "Try it: estimate first" card (spec E18c). Fixed made-up game; prices invented. Nothing is saved.
  //   Team C −130: 130 ÷ 230 = 56.52%, $100 wins $76.92. Team D +110: 100 ÷ 210 = 47.62%, $100 wins $110.
  //   Sum 104.14%; vig out 54.27% / 45.73% → about 54% / 46%.
  var ESTIMATE_GAME = [{ team: 'Team C', odds: -130 }, { team: 'Team D', odds: 110 }];
  var ESTIMATE_ERROR = 'Type a whole number from 1 to 99, like 50.';

  // text = your chance that Team C wins, a whole number 1–99 ("55" or "55%"). Team D gets 100 − that.
  // Returns { ok: false, error } or { ok: true, pct, sides: [{ team, odds, pct, breakEven, gap (points), avgPer100 }],
  // above: the team whose break-even your number clears, or null (both can't: the two break-evens add up to more than 100%), fair: vig-out % per side }.
  function estimateFirst(text) {
    var s = String(text == null ? '' : text).trim().replace(/%$/, '');
    if (!/^\d{1,2}$/.test(s) || Number(s) < 1) return { ok: false, error: ESTIMATE_ERROR };
    var pct = Number(s), mine = [pct, 100 - pct];
    var bes = ESTIMATE_GAME.map(function (g) { return odds.breakEven(g.odds); }), sum = bes[0] + bes[1];
    var sides = ESTIMATE_GAME.map(function (g, i) {
      var p = mine[i] / 100;
      return { team: g.team, odds: g.odds, pct: mine[i], breakEven: bes[i], gap: (p - bes[i]) * 100, avgPer100: expectedValue(g.odds, 100, p) };
    });
    var above = sides.filter(function (x) { return x.gap > 0; })[0];
    return { ok: true, pct: pct, sides: sides, above: above ? above.team : null, fair: bes.map(function (b) { return b / sum * 100; }) };
  }

  return { SHIFT: SHIFT, PCT_ERROR: PCT_ERROR, SIM_SIZES: SIM_SIZES, expectedValue: expectedValue, parsePct: parsePct,
    signedMoney: signedMoney, calculate: calculate, rng: rng, worstLosingStreak: worstLosingStreak, simulate: simulate,
    ESTIMATE_GAME: ESTIMATE_GAME, ESTIMATE_ERROR: ESTIMATE_ERROR, estimateFirst: estimateFirst };
});

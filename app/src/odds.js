// American odds math: break-even, payouts, and display formatting.
// Works as a classic browser script (window.BL.odds) and in Node (require).
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else { root.BL = root.BL || {}; root.BL.odds = factory(); }
})(this, function () {
  'use strict';

  var MINUS = '−'; // typographic minus used for display
  var MIN_STAKE = 0.01, MAX_STAKE = 1000000; // calculator limits

  // Valid American odds are whole numbers at or beyond +/-100.
  // 0 and anything between -100 and +100 (exclusive) are not real prices.
  function isValidAmericanOdds(n) {
    return typeof n === 'number' && Number.isInteger(n) && Math.abs(n) >= 100;
  }

  // Accepts numbers or text like "-110", "−110" (minus sign), "–110" (en dash),
  // "+120" or "120". Returns the number, or null if it isn't valid odds.
  function parseAmericanOdds(input) {
    if (typeof input === 'number') return isValidAmericanOdds(input) ? input : null;
    if (typeof input !== 'string') return null;
    var s = input.trim().replace(/[−–—]/g, '-').replace(/\s+/g, '');
    if (!/^[+-]?\d+$/.test(s)) return null;
    var n = Number(s);
    return isValidAmericanOdds(n) ? n : null;
  }

  // Break-even probability (0..1): how often a bet at these odds must win
  // to come out even. -110 -> 0.5238, +120 -> 0.4545.
  function breakEven(odds) {
    if (!isValidAmericanOdds(odds)) throw new Error('Invalid American odds: ' + odds);
    return odds < 0 ? -odds / (-odds + 100) : 100 / (odds + 100);
  }

  // Profit (not including the stake back) if the bet wins.
  function profit(odds, stake) {
    if (!isValidAmericanOdds(odds)) throw new Error('Invalid American odds: ' + odds);
    return odds < 0 ? stake * 100 / -odds : stake * odds / 100;
  }

  function formatOdds(odds) {
    return odds < 0 ? MINUS + Math.abs(odds) : '+' + odds;
  }

  function formatPct(p, digits) {
    return (p * 100).toFixed(digits === undefined ? 1 : digits) + '%';
  }

  // Money with thousands commas, e.g. $1,909.09. Same rounding as toFixed(2); plain regex so the browser language can't change it.
  function formatMoney(n) {
    // NaN, Infinity and 1e+21 have no '.': no comma can match, and no '.undefined' is added, so they keep their old text.
    var parts = n.toFixed(2).split('.');
    return '$' + parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',') + (parts.length > 1 ? '.' + parts[1] : '');
  }

  var ODDS_ERROR = 'Odds need to look like −110 or +120: a minus or plus sign and a number of 100 or more.';
  var STAKE_ERROR = 'Stake needs to be an amount between $0.01 and $1,000,000, like 10 or 50.';

  // Shared stake rule ($0.01 to $1,000,000). Returns the number, or null.
  function parseStake(stakeText) {
    var stake = Number(String(stakeText).replace(/[$,\s]/g, ''));
    if (String(stakeText).trim() === '' || !isFinite(stake) || stake < MIN_STAKE || stake > MAX_STAKE) return null;
    return stake;
  }

  // The % calculator: text inputs in, plain results (or a friendly error) out.
  function calculate(oddsText, stakeText) {
    var o = parseAmericanOdds(oddsText);
    if (o === null) return { ok: false, error: ODDS_ERROR };
    var stake = parseStake(stakeText);
    if (stake === null) return { ok: false, error: STAKE_ERROR };
    var be = breakEven(o), win = profit(o, stake);
    return {
      ok: true, odds: o, stake: stake, breakEven: be, profit: win, total: stake + win,
      sentence: 'At ' + formatOdds(o) + ', you risk ' + formatMoney(stake) + ' to win ' + formatMoney(win) +
        '. To break even, bets like this need to win more than ' + formatPct(be) + ' of the time.'
    };
  }

  return {
    ODDS_ERROR: ODDS_ERROR,
    STAKE_ERROR: STAKE_ERROR,
    parseStake: parseStake,
    calculate: calculate,
    isValidAmericanOdds: isValidAmericanOdds,
    parseAmericanOdds: parseAmericanOdds,
    breakEven: breakEven,
    profit: profit,
    formatOdds: formatOdds,
    formatPct: formatPct,
    formatMoney: formatMoney
  };
});

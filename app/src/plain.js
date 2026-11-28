// Plain words for people brand new to sports (Nebula, 2026-11-28): "$10 wins $X" instead of odds,
// words instead of percentages, one plain question per prop. Pure functions, unit tested.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./odds.js'));
  else { root.BL = root.BL || {}; root.BL.plain = factory(root.BL.odds); }
})(this, function (odds) {
  'use strict';

  // $8.70, $42.50, $10, $1,250.50 (2 decimals, ".00" dropped).
  function money(n) {
    var parts = (Math.round(n * 100) / 100).toFixed(2).split('.');
    return '$' + parts[0].replace(/\B(?=(\d{3})+$)/g, ',') + (parts[1] === '00' ? '' : '.' + parts[1]);
  }
  // Profit on a $10 bet: −115 → "$8.70", +425 → "$42.50". Null for a missing or invalid price.
  function winOn10(o) {
    if (!odds.isValidAmericanOdds(o)) return null;
    return money(odds.profit(o, 10));
  }

  // From an implied / break-even probability (0..1). Never a promise, just the price in words.
  function chanceWord(p) {
    if (typeof p !== 'number' || !isFinite(p)) return '';
    if (p >= 0.70) return 'Very likely';
    if (p >= 0.55) return 'Likely';
    if (p >= 0.45) return 'Coin flip';
    if (p >= 0.30) return 'Less likely';
    if (p >= 0.15) return 'Long shot';
    return 'Big long shot';
  }
  function chanceOfOdds(o) { return odds.isValidAmericanOdds(o) ? chanceWord(odds.breakEven(o)) : ''; }

  // MODEL_PROVEN (Nebula, 2026-11-28): while false, every graded pick reads "Low" (the game-line model
  // lost its pre-registered backtest: 42.7%–47.7%). Flip to true ONLY when DECISIONS.md records a model
  // passing a pre-registered test. Even then, never "High".
  var MODEL_PROVEN = false;
  var CONFIDENCE = { A: 'Medium', B: 'Medium', C: 'Low', D: 'Very low', F: 'Very low', PASS: 'No pick' };
  var CONFIDENCE_NOTE = 'Low until a model passes our tests.';
  // proven defaults to MODEL_PROVEN; the argument exists so tests can check both states.
  function confidenceWord(grade, proven) {
    var word = CONFIDENCE[String(grade || '').toUpperCase()] || 'No pick';
    if (proven === undefined) proven = MODEL_PROVEN;
    return proven || word === 'No pick' ? word : 'Low';
  }

  // One plain question per prop. The line is rounded DOWN (42.5 → "more than 42"), which reads the same for a .5 line.
  function propQuestion(market, player, line) {
    var n = Math.floor(Number(line));
    if (market === 'player_anytime_td') return 'Will ' + player + ' score a touchdown?';
    if (line === null || line === undefined || !isFinite(n)) return null;
    if (market === 'player_reception_yds') return 'Will ' + player + ' catch for more than ' + n + ' yards?';
    if (market === 'player_receptions') return n < 1 ? 'Will ' + player + ' catch at least 1 pass?' : 'Will ' + player + ' catch more than ' + n + ' pass' + (n === 1 ? '' : 'es') + '?';
    if (market === 'player_pass_yds') return 'Will ' + player + ' throw for more than ' + n + ' yards?';
    if (market === 'player_rush_yds') return 'Will ' + player + ' run for more than ' + n + ' yards?';
    return null;
  }

  // Spread side in words. line = that team's line (−4.5 = favored by 4.5). "Broncos by 5+" / "Steelers win or lose by 4 or less".
  function spreadSide(name, line) {
    if (typeof line !== 'number' || !isFinite(line) || line === 0) return name + ' win';
    if (line < 0) return name + ' win by ' + (Math.floor(-line) + 1) + '+';
    var n = Math.ceil(line) - 1;
    return n < 1 ? name + ' win' : name + ' win or lose by ' + n + ' or less';
  }
  // How many points the favorite must win by: 4.5 → 5, 3 → 4.
  function winBy(spread) { return Math.floor(Math.abs(spread)) + 1; }

  // Short words, no more than n of them, "…" when cut.
  function shortText(text, n) {
    var w = String(text || '').trim().split(/\s+/).filter(Boolean);
    return w.length <= n ? w.join(' ') : w.slice(0, n).join(' ').replace(/[.,;:—–-]+$/, '') + '…';
  }

  // One short line, only when the weather is bad: "🌧️ Rain + wind — usually fewer points".
  function badWeatherLine(f) {
    if (!f) return '';
    var bits = [];
    if (f.rain) bits.push('Rain');
    if (f.wind) bits.push(bits.length ? 'wind' : 'Strong wind');
    if (f.cold) bits.push(bits.length ? 'cold' : 'Freezing cold');
    if (!bits.length) return '';
    return (f.rain ? '🌧️ ' : '') + bits.join(' + ') + ' — usually fewer points';
  }

  return { money: money, winOn10: winOn10, chanceWord: chanceWord, chanceOfOdds: chanceOfOdds, confidenceWord: confidenceWord,
    MODEL_PROVEN: MODEL_PROVEN, CONFIDENCE_NOTE: CONFIDENCE_NOTE,
    propQuestion: propQuestion, spreadSide: spreadSide, winBy: winBy, shortText: shortText, badWeatherLine: badWeatherLine };
});

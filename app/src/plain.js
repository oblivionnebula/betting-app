// Plain words for people brand new to sports (Nebula, 2026-11-28): "$100 wins $X" instead of odds,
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
  // Plain lines show $100 bets (Nebula, 2026-11-28: "$100 wins $205", not "$10 wins $20.50").
  var STAKE = 100;
  // Profit on a bet (default $100): −115 → "$86.96", +205 → "$205"; winOn(205, 10) → "$20.50". Null for a missing or invalid price.
  function winOn(o, stake) {
    if (!odds.isValidAmericanOdds(o)) return null;
    return money(odds.profit(o, stake === undefined ? STAKE : stake));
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

  // MODEL_PROVEN (Nebula, 2026-11-28): while false, every pick shows "Edge: not proven yet" (the game-line model
  // lost its pre-registered backtest: 42.7%–47.7%). Flip to true ONLY when DECISIONS.md records a model
  // passing a pre-registered test.
  var MODEL_PROVEN = false;
  // Old single "Our confidence" word from the grade. No longer shown on cards (replaced by the two lines below);
  // kept for backwards compatibility.
  var CONFIDENCE = { A: 'Medium', B: 'Medium', C: 'Low', D: 'Very low', F: 'Very low', PASS: 'No pick' };
  var CONFIDENCE_NOTE = 'Low until a model passes our tests.';
  // proven defaults to MODEL_PROVEN; the argument exists so tests can check both states.
  function confidenceWord(grade, proven) {
    var word = CONFIDENCE[String(grade || '').toUpperCase()] || 'No pick';
    if (proven === undefined) proven = MODEL_PROVEN;
    return proven || word === 'No pick' ? word : 'Low';
  }

  // ---- Two honest lines on every pick (Nebula, 2026-11-28) ----
  // Line 1 "Chance it hits": the market's own chance for this side with the sportsbook's cut removed (no-vig).
  // Line 2 "Edge: not proven yet": a likely winner can still be a bad price.
  // The market's chance for one side: both sides' implied % divided by their sum. With only this side's price,
  // its implied % (cut still in) and approx: true. Null when this side has no valid price.
  function noVigChance(o, other) {
    if (!odds.isValidAmericanOdds(o)) return null;
    var mine = odds.breakEven(o);
    if (!odds.isValidAmericanOdds(other)) return { p: mine, approx: true };
    return { p: mine / (mine + odds.breakEven(other)), approx: false };
  }
  // High ≥ 65%, Medium 50–65%, Low < 50% (Quant's calibration test, 2016–2025).
  function chanceBand(p) {
    if (typeof p !== 'number' || !isFinite(p)) return '';
    return p >= 0.65 ? 'High' : p >= 0.50 ? 'Medium' : 'Low';
  }
  var FRACTIONS = [[1, 5], [1, 4], [1, 3], [2, 5], [1, 2], [3, 5], [2, 3], [3, 4], [4, 5], [9, 10]];
  // Nearest simple fraction from the fixed list: 0.685 → "2 in 3".
  function aboutFraction(p) {
    if (typeof p !== 'number' || !isFinite(p)) return '';
    var best = FRACTIONS[0];
    FRACTIONS.forEach(function (f) { if (Math.abs(p - f[0] / f[1]) < Math.abs(p - best[0] / best[1])) best = f; });
    return best[0] + ' in ' + best[1];
  }
  // "Chance it hits: High — about 2 in 3". '' with no price.
  // When the rounded fraction sits in a different band than the real chance (47% → "1 in 2" is Medium), say
  // "a bit under" / "a bit over" so the word and the fraction never contradict each other (design pass 2026-11-28).
  function chanceLead(p) {
    var parts = aboutFraction(p).split(' in '), v = Number(parts[0]) / Number(parts[1]);
    return chanceBand(v) === chanceBand(p) ? 'about' : (p < v ? 'a bit under' : 'a bit over');
  }
  function chanceLine(c) {
    if (!c) return '';
    return 'Chance it hits: ' + chanceBand(c.p) + ' — ' + chanceLead(c.p) + ' ' + aboutFraction(c.p);
  }
  // Ten chips, lit to the chance (48% → 5 lit): the fraction you can see. Decorative copy of the sentence beside it.
  function chanceChips(p) {
    if (typeof p !== 'number' || !isFinite(p)) return '';
    var lit = Math.max(0, Math.min(10, Math.round(p * 10))), h = '';
    for (var i = 0; i < 10; i++) h += '<span class="chip-dot' + (i < lit ? ' on' : '') + '" style="--i:' + i + '"></span>';
    return '<span class="chance-chips" aria-hidden="true">' + h + '</span>';
  }
  // For "Show me more": the % and what was (and wasn't) tested. market: 'ml' | 'spread' | 'total' | 'prop'.
  // Only moneylines were checked (2,750 test games, no-vig prices); a one-sided price isn't the number that was checked.
  var COIN_FLIP_NOTE = 'Spreads, totals and props are close to a coin flip; not separately tested.';
  function chanceDetail(c, market) {
    if (!c) return '';
    var pct = (c.p * 100).toFixed(1) + '%';
    var t = c.approx
      ? 'Chance it hits: about ' + pct + ' (from this side\'s price only, so the sportsbook\'s cut is still in it).'
      : 'Chance it hits: ' + pct + ', from the market\'s price with the sportsbook\'s cut taken out' + (market === 'ml' ? ' (checked on 2,750 past games).' : '.');
    return market === 'ml' ? t : t + ' ' + COIN_FLIP_NOTE;
  }
  // '' once a model passes (wording for a proven edge is a later decision for Nebula).
  var EDGE_NOTE = 'A likely winner can still be a bad price. Edge means our chance beats the price\'s break-even.';
  function edgeLine(proven) {
    if (proven === undefined) proven = MODEL_PROVEN;
    return proven ? '' : 'Edge: not proven yet';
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

  return { money: money, STAKE: STAKE, winOn: winOn, chanceWord: chanceWord, chanceOfOdds: chanceOfOdds, chanceLead: chanceLead, chanceChips: chanceChips, confidenceWord: confidenceWord,
    MODEL_PROVEN: MODEL_PROVEN, CONFIDENCE_NOTE: CONFIDENCE_NOTE,
    noVigChance: noVigChance, chanceBand: chanceBand, aboutFraction: aboutFraction, chanceLine: chanceLine, chanceDetail: chanceDetail,
    COIN_FLIP_NOTE: COIN_FLIP_NOTE, EDGE_NOTE: EDGE_NOTE, edgeLine: edgeLine,
    propQuestion: propQuestion, spreadSide: spreadSide, winBy: winBy, shortText: shortText, badWeatherLine: badWeatherLine };
});

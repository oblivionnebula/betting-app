// Parlay math (practice only — nothing here places a bet).
// A parlay multiplies the decimal odds of every leg; every leg must win.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./odds.js'));
  else { root.BL = root.BL || {}; root.BL.parlay = factory(root.BL.odds); }
})(this, function (odds) {
  'use strict';

  var MIN_LEGS = 2, MAX_LEGS = 10;
  var DROPPED = { push: true, void: true }; // legs that tie or are cancelled drop out

  // -110 -> 1.9091 (get back $1.91 per $1, stake included). +120 -> 2.2.
  function toDecimal(american) {
    if (!odds.isValidAmericanOdds(american)) throw new Error('Invalid American odds: ' + american);
    return american < 0 ? 1 + 100 / -american : 1 + american / 100;
  }

  // Decimal back to American. Not rounded: two -110 legs give +264.46.
  function toAmerican(decimal) {
    if (!(decimal > 1) || !isFinite(decimal)) throw new Error('Invalid decimal odds: ' + decimal);
    return decimal >= 2 ? (decimal - 1) * 100 : -100 / (decimal - 1);
  }

  // Combined American odds for display, up to 2 decimals: +264.46, +1,228.33, −110.
  function formatAmerican(american) {
    var n = Math.round(american * 100) / 100;
    var text = Math.abs(n).toLocaleString('en-US', { maximumFractionDigits: 2 });
    return (n < 0 ? '−' : '+') + text;
  }

  // Money with thousands separators, e.g. $1,228.33 (handles very large parlays).
  function formatMoney(n) {
    return '$' + n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  // Chance that ALL n independent legs hit when each hits with probability p.
  function allLegsChance(p, n) {
    return Math.pow(p, n);
  }

  // legs: [{ odds: number, result?: 'pending'|'push'|'void', game?: string|null }]
  // Returns { ok, error } or the full result. kind: 'parlay' | 'single' | 'refund'.
  function calculateParlay(legs, stakeText) {
    if (!Array.isArray(legs) || legs.length < MIN_LEGS) return { ok: false, error: 'Add at least 2 legs to make a parlay.' };
    if (legs.length > MAX_LEGS) return { ok: false, error: 'A parlay here can have at most ' + MAX_LEGS + ' legs.' };
    for (var i = 0; i < legs.length; i++) {
      if (!odds.isValidAmericanOdds(legs[i].odds)) return { ok: false, error: 'Leg ' + (i + 1) + ': ' + odds.ODDS_ERROR };
    }
    var stake = odds.parseStake(stakeText);
    if (stake === null) return { ok: false, error: odds.STAKE_ERROR };

    var active = legs.filter(function (l) { return !DROPPED[l.result]; });
    var dropped = legs.length - active.length;
    if (active.length === 0) {
      return { ok: true, kind: 'refund', stake: stake, activeLegs: 0, droppedLegs: dropped, decimal: 1, american: null,
        breakEven: null, profit: 0, total: stake, sameGame: sameGameGroups(legs) };
    }
    var decimal = active.reduce(function (acc, l) { return acc * toDecimal(l.odds); }, 1);
    return {
      ok: true,
      kind: active.length === 1 ? 'single' : 'parlay',
      stake: stake,
      activeLegs: active.length,
      droppedLegs: dropped,
      decimal: decimal,
      american: toAmerican(decimal),
      breakEven: 1 / decimal, // combined break-even = 1 / combined decimal odds
      profit: stake * (decimal - 1),
      total: stake * decimal,
      sameGame: sameGameGroups(active)
    };
  }

  // Games that appear in 2+ legs (connected legs). Returns [{ game, count }].
  function sameGameGroups(legs) {
    var counts = {}, order = [];
    legs.forEach(function (l) {
      var g = typeof l.game === 'string' ? l.game.trim().toLowerCase() : '';
      if (!g) return;
      if (!counts[g]) { counts[g] = { game: l.game.trim(), count: 0 }; order.push(g); }
      counts[g].count++;
    });
    return order.map(function (g) { return counts[g]; }).filter(function (x) { return x.count >= 2; });
  }

  // Lesson 15 "Add a leg" demo (spec E15b): fixed made-up legs from six different games. Chances are made up.
  // Expected ladder (hand-checked in docs/specs/e15-parlay-classroom.md): 3 legs = 22.25%, 4.00909 (+300.91),
  // break-even 24.9%, average −$10.80 per $100; 6 legs = 2.78%, +2,689.50, break-even 3.6%, −$22.42.
  var CLASSROOM_LEGS = [
    { label: 'Team A to win', odds: -1000, chance: 0.89 },
    { label: 'Team C +3.5', odds: -110, chance: 0.50 },
    { label: 'Over 47.5 (Team E vs Team F)', odds: -110, chance: 0.50 },
    { label: 'Team G −3', odds: -110, chance: 0.50 },
    { label: 'Under 41.5 (Team I vs Team J)', odds: -110, chance: 0.50 },
    { label: 'Team K +6.5', odds: -110, chance: 0.50 }
  ];

  // legs: [{ odds, chance }] (separate games; 0 < chance < 1). One step per first-k legs, k = 1..n:
  // { legs, chance (all k hit), decimal, american, breakEven, avgPer100 (average result per $100 if the chances are right) }.
  function legLadder(legs) {
    if (!Array.isArray(legs) || legs.length < 1) return { ok: false, error: 'Add at least 1 leg.' };
    if (legs.length > MAX_LEGS) return { ok: false, error: 'A parlay here can have at most ' + MAX_LEGS + ' legs.' };
    for (var i = 0; i < legs.length; i++) {
      var l = legs[i] || {};
      if (!odds.isValidAmericanOdds(l.odds)) return { ok: false, error: 'Leg ' + (i + 1) + ': ' + odds.ODDS_ERROR };
      if (typeof l.chance !== 'number' || !(l.chance > 0 && l.chance < 1)) return { ok: false, error: 'Leg ' + (i + 1) + ': the chance must be more than 0% and less than 100%.' };
    }
    var chance = 1, decimal = 1, steps = [];
    legs.forEach(function (l, k) {
      chance *= l.chance;
      decimal *= toDecimal(l.odds);
      steps.push({ legs: k + 1, chance: chance, decimal: decimal, american: toAmerican(decimal), breakEven: 1 / decimal, avgPer100: (chance * decimal - 1) * 100 });
    });
    return { ok: true, steps: steps };
  }

  return {
    MIN_LEGS: MIN_LEGS, MAX_LEGS: MAX_LEGS, CLASSROOM_LEGS: CLASSROOM_LEGS,
    toDecimal: toDecimal, toAmerican: toAmerican, formatAmerican: formatAmerican, formatMoney: formatMoney,
    allLegsChance: allLegsChance, calculateParlay: calculateParlay, sameGameGroups: sameGameGroups, legLadder: legLadder
  };
});

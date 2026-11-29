// HTML for the Practice tab's parlay calculator and the four-leg example.
// Pure functions (no DOM) so tests can check the wording.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('./odds.js'), require('./parlay.js'), require('./render.js'));
  } else {
    root.BL = root.BL || {};
    root.BL.parlayView = factory(root.BL.odds, root.BL.parlay, root.BL.render);
  }
})(this, function (odds, parlay, render) {
  'use strict';
  var esc = render.esc, term = render.term;

  var ALL_LEGS_WARNING = 'Every leg must win — one miss and the whole parlay loses.';
  var CORRELATION_WARNING = 'These legs are connected: they come from the same game, so they don\'t behave like separate coin flips. ' +
    'If one happens, the other can become more (or less) likely, so the simple math above can be wrong. ' +
    'Sportsbooks know this and may price these combos differently or not allow them.';

  function oddsWithPct(o) {
    return term(o < 0 ? 'minus-odds' : 'plus-odds', odds.formatOdds(o), 'num odds') + ' ' +
      term('break-even', odds.formatPct(odds.breakEven(o)), 'num be');
  }

  // legs: [{ id, label, odds, game, result, note }]
  function renderLegs(legs) {
    if (!legs.length) {
      return '<p class="empty">No legs yet. Add one below, tap + next to a line on Learn → Games, or tap "Add to parlay" on a Best Props card.</p>';
    }
    return '<ol class="legs">' + legs.map(function (l, i) {
      var pushed = l.result === 'push';
      return '<li class="leg' + (pushed ? ' leg-pushed' : '') + '">' +
        '<p class="leg-title"><span class="muted">' + term('leg', 'Leg') + ' ' + (i + 1) + '</span> ' + esc(l.label) + '</p>' +
        '<p class="price">' + oddsWithPct(l.odds) + '</p>' +
        (l.game ? '<p class="small">Game: ' + esc(l.game) + '</p>' : '') +
        (l.note ? '<p class="small warn">' + esc(l.note) + '</p>' : '') +
        (pushed ? '<p class="small">Marked as a ' + term('push', 'push') + ': this leg drops out and the parlay is worked out with the rest.</p>' : '') +
        '<div class="leg-actions">' +
        '<button type="button" class="btn btn-secondary leg-push" data-leg="' + esc(l.id) + '" aria-pressed="' + pushed + '">' + (pushed ? 'Undo push' : 'Mark as push') + '</button>' +
        '<button type="button" class="btn btn-ghost leg-remove" data-leg="' + esc(l.id) + '" aria-label="Remove leg ' + (i + 1) + ': ' + esc(l.label) + '">Remove</button>' +
        '</div></li>';
    }).join('') + '</ol>';
  }

  function renderResult(legs, stakeText) {
    if (legs.length < parlay.MIN_LEGS) return '<p class="small">Add at least 2 legs to see the combined odds.</p>';
    var r = parlay.calculateParlay(legs, stakeText);
    if (!r.ok) return '<p class="import-msg error">' + esc(r.error) + '</p>';
    var h = '';
    if (r.kind === 'refund') {
      h += '<p>Every leg is a push, so the whole stake comes back: <span class="num">' + parlay.formatMoney(r.total) + '</span>.</p>';
    } else {
      if (r.droppedLegs) {
        h += '<p class="small">' + r.droppedLegs + ' leg(s) pushed and dropped out. ' +
          (r.kind === 'single' ? 'Only one leg is left, so this is now a single bet.' : 'The parlay now has ' + r.activeLegs + ' legs.') + '</p>';
      }
      h += '<dl class="calc-results">' +
        '<div><dt>' + term('combined-odds', 'Combined odds') + '</dt><dd class="num">' + parlay.formatAmerican(r.american) + '</dd></div>' +
        '<div><dt>Must win ' + render.helpQ('break-even') + '</dt><dd class="num be">' + odds.formatPct(r.breakEven, 2) + '</dd></div>' +
        '<div><dt>' + term('payout', 'Profit if all hit') + '</dt><dd class="num">' + parlay.formatMoney(r.profit) + '</dd></div>' +
        '<div><dt>Total back</dt><dd class="num">' + parlay.formatMoney(r.total) + '</dd></div></dl>';
      h += '<p>Risk <span class="num">' + parlay.formatMoney(r.stake) + '</span> to win <span class="num">' + parlay.formatMoney(r.profit) +
        '</span>. To break even, ' + (r.kind === 'single' ? 'this bet needs' : 'all ' + r.activeLegs + ' legs together need') +
        ' to win more than <span class="num">' + odds.formatPct(r.breakEven, 2) + '</span> of the time.</p>';
      if (r.kind === 'parlay') h += '<p class="warn" role="note">' + esc(ALL_LEGS_WARNING) + '</p>';
    }
    if (r.sameGame.length) {
      h += '<div class="warn-box" role="note"><p><b>' + term('correlation', 'Same-game legs') + '</b>: ' +
        r.sameGame.map(function (g) { return esc(g.game) + ' (' + g.count + ' legs)'; }).join(', ') + '</p>' +
        '<p>' + esc(CORRELATION_WARNING) + '</p></div>';
    }
    return h;
  }

  // The four-leg walkthrough. Numbers come from the same functions the calculator uses.
  function renderFourLegExample() {
    var legOdds = -110, n = 4;
    var legBe = odds.breakEven(legOdds);
    var r = parlay.calculateParlay([{ odds: legOdds }, { odds: legOdds }, { odds: legOdds }, { odds: legOdds }], '100');
    var at55 = parlay.allLegsChance(0.55, n), at50 = parlay.allLegsChance(0.5, n);
    var pct = function (p) { return '<span class="num">' + odds.formatPct(p, 2) + '</span>'; };
    var h = '<span class="tag-demo">EXAMPLE</span>';
    h += '<p>Imagine four separate bets, each at <span class="num">' + odds.formatOdds(legOdds) + '</span>. On its own, each one needs to win ' +
      pct(legBe) + ' of the time to break even.</p>';
    h += '<p>Join them into one four-leg ' + term('parlay', 'parlay') + ' and the price becomes <span class="num">' + parlay.formatAmerican(r.american) +
      '</span>: a $100 bet would pay <span class="num">' + parlay.formatMoney(r.profit) + '</span> profit. That sounds great, but now all four must win, ' +
      'so it needs to hit ' + pct(r.breakEven) + ' of the time to break even.</p>';
    h += '<table class="ex-table"><caption class="small">How often all four win</caption>' +
      '<thead><tr><th scope="col">If each leg wins</th><th scope="col">All four win</th><th scope="col">Needed</th></tr></thead><tbody>' +
      '<tr><td class="num">55%</td><td class="num hit">' + odds.formatPct(at55, 2) + '</td><td class="num">' + odds.formatPct(r.breakEven, 2) + '</td></tr>' +
      '<tr><td class="num">50%</td><td class="num miss">' + odds.formatPct(at50, 2) + '</td><td class="num">' + odds.formatPct(r.breakEven, 2) + '</td></tr>' +
      '</tbody></table>';
    h += '<p>Even if you\'re right and every leg is a bit better than a coin flip (55%), all four win only about ' +
      Math.round(at55 * 100) + ' times out of 100. You lose the whole bet the other ' + (100 - Math.round(at55 * 100)) + '.</p>';
    h += '<p>If each leg is really a coin flip (50%), all four win just ' + pct(at50) + ' of the time — less than the ' + pct(r.breakEven) +
      ' needed, because the sportsbook\'s cut is charged on every leg.</p>';
    h += render.learnBox('<p class="rule">Bigger payout, smaller chance. A parlay is only as good as every single leg.</p>' +
      '<p>This assumes the four legs are not connected (different games). Same-game legs can move together, and the simple math can be wrong.</p>', 'What this means');
    return h;
  }

  return {
    ALL_LEGS_WARNING: ALL_LEGS_WARNING, CORRELATION_WARNING: CORRELATION_WARNING,
    renderLegs: renderLegs, renderResult: renderResult, renderFourLegExample: renderFourLegExample
  };
});

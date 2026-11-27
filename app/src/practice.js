// Browser wiring for the Practice tab: parlay legs, stake, results, four-leg example.
// Practice only: legs live in memory on this page and nothing is ever placed as a bet.
(function () {
  'use strict';
  var BL = window.BL;
  var $ = function (sel) { return document.querySelector(sel); };

  var state = { legs: [], nextId: 1 };

  function update() {
    $('#legs').innerHTML = BL.parlayView.renderLegs(state.legs);
    $('#parlay-out').innerHTML = BL.parlayView.renderResult(state.legs, $('#parlay-stake').value);
    $('#parlay-clear').hidden = state.legs.length === 0;
  }

  function say(text, isError) {
    var box = $('#leg-msg');
    box.className = 'import-msg' + (isError ? ' error' : '');
    box.textContent = text;
  }

  // Returns an error message, or null if the leg was added.
  function addLeg(leg) {
    if (state.legs.length >= BL.parlay.MAX_LEGS) return 'A parlay here can have at most ' + BL.parlay.MAX_LEGS + ' legs.';
    if (leg.marketId && state.legs.some(function (l) { return l.marketId === leg.marketId; })) return 'Already in your parlay.';
    leg.id = 'leg' + state.nextId++;
    leg.result = 'pending';
    state.legs.push(leg);
    update();
    return null;
  }

  function addFromCard(btn) {
    var msg = btn.parentNode.querySelector('.parlay-msg');
    var err = addLeg({
      marketId: btn.getAttribute('data-market'),
      label: btn.getAttribute('data-label'),
      odds: Number(btn.getAttribute('data-odds')),
      game: btn.getAttribute('data-game') || null,
      note: btn.getAttribute('data-note') || null
    });
    msg.textContent = err || 'Added. ' + state.legs.length + ' leg(s) in your practice parlay (Practice tab).';
  }

  function addManual(e) {
    e.preventDefault();
    var o = BL.odds.parseAmericanOdds($('#leg-odds').value);
    if (o === null) { say(BL.odds.ODDS_ERROR, true); $('#leg-odds').focus(); return; }
    var label = $('#leg-label').value.trim() || 'Leg ' + (state.legs.length + 1);
    var err = addLeg({ marketId: null, label: label, odds: o, game: $('#leg-game').value.trim() || null, note: null });
    if (err) { say(err, true); return; }
    say('Leg added.', false);
    $('#leg-label').value = ''; $('#leg-odds').value = '';
    $('#leg-label').focus();
  }

  function legIndex(id) {
    for (var i = 0; i < state.legs.length; i++) if (state.legs[i].id === id) return i;
    return -1;
  }

  function onClick(e) {
    var t = e.target.closest('button');
    if (!t) return;
    if (t.matches('.add-leg')) return addFromCard(t);
    if (t.matches('.leg-push')) {
      var leg = state.legs[legIndex(t.getAttribute('data-leg'))];
      leg.result = leg.result === 'push' ? 'pending' : 'push';
      update();
      var again = document.querySelector('.leg-push[data-leg="' + leg.id + '"]');
      if (again) again.focus();
      return;
    }
    if (t.matches('.leg-remove')) {
      var i = legIndex(t.getAttribute('data-leg'));
      state.legs.splice(i, 1);
      update();
      say('Leg removed.', false);
      // Keep keyboard focus somewhere sensible after the button disappears.
      var removes = document.querySelectorAll('.leg-remove');
      (removes[Math.min(i, removes.length - 1)] || $('#leg-label')).focus();
      return;
    }
    if (t.id === 'parlay-clear') {
      state.legs = [];
      update();
      say('All legs cleared.', false);
      $('#leg-label').focus();
      return;
    }
    if (t.id === 'example-toggle') {
      var open = t.getAttribute('aria-expanded') === 'true';
      t.setAttribute('aria-expanded', String(!open));
      t.textContent = open ? 'Show the four-leg example' : 'Hide the four-leg example';
      $('#four-leg-example').hidden = open;
    }
  }

  function init() {
    document.addEventListener('click', onClick);
    $('#leg-form').addEventListener('submit', addManual);
    $('#parlay-stake').addEventListener('input', update);
    $('#four-leg-example').innerHTML = BL.parlayView.renderFourLegExample();
    update();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();

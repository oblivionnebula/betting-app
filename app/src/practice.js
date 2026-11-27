// Browser wiring for the parlay calculator (Calculators tab): legs, stake, results, four-leg example.
// Practice only: the legs are the shared practice slip (BL.slipStore, slip.js) and nothing is ever placed as a bet.
(function () {
  'use strict';
  var BL = window.BL;
  var $ = function (sel) { return document.querySelector(sel); };
  var store = BL.slipStore;

  function update() {
    $('#legs').innerHTML = BL.parlayView.renderLegs(store.legs);
    $('#parlay-out').innerHTML = BL.parlayView.renderResult(store.legs, $('#parlay-stake').value);
    $('#parlay-clear').hidden = store.legs.length === 0;
  }

  function say(text, isError) {
    var box = $('#leg-msg');
    box.className = 'import-msg' + (isError ? ' error' : '');
    box.textContent = text;
  }

  function addFromCard(btn) {
    var msg = btn.parentNode.querySelector('.parlay-msg');
    var conflict = btn.getAttribute('data-conflict');
    var err = store.add(BL.slip.propLeg({
      key: btn.getAttribute('data-market'),
      conflictKey: conflict ? 'prop|' + conflict : null,
      side: btn.getAttribute('data-side') || null,
      label: btn.getAttribute('data-label'),
      odds: Number(btn.getAttribute('data-odds')),
      game: btn.getAttribute('data-game') || null,
      kickoff: btn.getAttribute('data-kickoff') || null,
      note: btn.getAttribute('data-note') || null
    }));
    msg.textContent = err || 'Added. ' + store.legs.length + ' leg(s) in your practice slip (tap Slip at the bottom).';
  }

  function addManual(e) {
    e.preventDefault();
    var o = BL.odds.parseAmericanOdds($('#leg-odds').value);
    if (o === null) { say(BL.odds.ODDS_ERROR, true); $('#leg-odds').focus(); return; }
    var label = $('#leg-label').value.trim() || 'Leg ' + (store.legs.length + 1);
    var err = store.add(BL.slip.propLeg({ label: label, odds: o, game: $('#leg-game').value.trim() || null }));
    if (err) { say(err, true); return; }
    say('Leg added.', false);
    $('#leg-label').value = ''; $('#leg-odds').value = '';
    $('#leg-label').focus();
  }

  function onClick(e) {
    var t = e.target.closest('button');
    if (!t) return;
    if (t.matches('.add-leg')) return addFromCard(t);
    if (t.matches('.leg-push')) {
      var id = t.getAttribute('data-leg');
      store.togglePush(id);
      var again = document.querySelector('.leg-push[data-leg="' + id + '"]');
      if (again) again.focus();
      return;
    }
    if (t.matches('.leg-remove')) {
      var i = store.remove(t.getAttribute('data-leg'));
      say('Leg removed.', false);
      // Keep keyboard focus somewhere sensible after the button disappears.
      var removes = document.querySelectorAll('.leg-remove');
      (removes[Math.min(i, removes.length - 1)] || $('#leg-label')).focus();
      return;
    }
    if (t.id === 'parlay-clear') {
      store.clear();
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
    store.onChange(update);
    update();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();

// Fills the Games, Results and Backtest tabs from window.BL_DATA, starts automatic weather,
// and shows the 21+ check on first visit.
(function () {
  'use strict';
  if (typeof document === 'undefined') return;
  var data = window.BL_DATA;
  function $(id) { return document.getElementById(id); }
  function remember(key, val) { try { if (val === undefined) return window.localStorage.getItem(key); window.localStorage.setItem(key, val); } catch (e) { return null; } }
  function init() {
    if (data) {
      $('games-list').innerHTML = window.BL.games.renderGames(data);
      $('results-list').innerHTML = window.BL.results.renderResults(data);
      $('backtest-list').innerHTML = window.BL.results.renderBacktests(data);
      window.BL.games.startWeather(data, document);
    }
    // The demo-data banner belongs to the Props tab only; the other tabs use real data.
    Array.prototype.forEach.call(document.querySelectorAll('.tab'), function (t) {
      t.addEventListener('click', function () { $('status').hidden = !(t.getAttribute('data-tab') === 'props' || t.getAttribute('data-tab') === 'practice'); });
    });
    var gate = $('age-gate');
    if (remember('bl-age-ok') !== 'yes') {
      gate.hidden = false; document.body.classList.add('sheet-open'); $('age-yes').focus();
    }
    $('age-yes').addEventListener('click', function () { remember('bl-age-ok', 'yes'); gate.hidden = true; document.body.classList.remove('sheet-open'); });
    $('age-no').addEventListener('click', function () { $('age-msg').textContent = 'Sorry, this app is only for adults 21 and older.'; });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();

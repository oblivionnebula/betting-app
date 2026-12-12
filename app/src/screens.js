// Fills the Games, Results, Backtest, UFC and Our Slip tabs from window.BL_DATA, starts automatic weather,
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
      $('lab-body').innerHTML = window.BL.results.renderLab(data);
      window.BL.games.startWeather(data, document);
      if (window.BL.live) window.BL.live.start(data, document); // live score + weather written by Claude (published app only)
      if (window.BL.picks) window.BL.picks.start(data, document); // Learn > Our Picks (opens first when there are picks)
      if (window.BL.news) window.BL.news.start(data, document); // NFL news written by Claude (published app only)
    }
    if (window.BL.lessonView) window.BL.learnNav = window.BL.lessonView.start(document); // Learn > Start here (Betting 101), works without data; kept so Glossary search can open a lesson (E13)
    if (window.BL.compare) window.BL.compare.start(document); // Calculators > Compare two prices (practice only)
    if (window.BL.ufc) window.BL.ufc.start(window.BL_UFC || [], document); // UFC tab (market favorites, read-only)
    try { if (window.BL.ourSlip) window.BL.ourSlip.start(document); } catch (e) { /* Our Slip must never break the app */ }
    // The Lab tab is just for Nebula: it appears only after opening the app with #lab at the end of the link.
    // (Hidden, not secret: this is a plain file, so don't put anything private in it.)
    function labOn() { $('tab-lab').hidden = false; }
    if (window.location.hash === '#lab') { remember('bl-lab', 'yes'); }
    if (remember('bl-lab') === 'yes') labOn();
    window.addEventListener('hashchange', function () { if (window.location.hash === '#lab') { remember('bl-lab', 'yes'); labOn(); } });
    document.addEventListener('click', function (e) {
      if (e.target.id === 'lab-hide') { remember('bl-lab', 'no'); $('tab-lab').hidden = true; window.BL.ui && window.BL.ui.selectTab ? window.BL.ui.selectTab('learn') : document.querySelector('.tab[data-tab="learn"]').click(); }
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

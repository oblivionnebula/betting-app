// Sportsbook labels. Only a price whose sportsbook is "betmgm" is ever shown
// as BetMGM; every other book appears under its own name.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else { root.BL = root.BL || {}; root.BL.sportsbook = factory(); }
})(this, function () {
  'use strict';

  var MISSING_BETMGM = 'No BetMGM price in this snapshot.';

  // Case, spaces and punctuation don't matter, and a trailing "sportsbook" is allowed:
  // "BetMGM", "betmgm", "bet_mgm", "BetMGM Sportsbook" all count. Nothing else does.
  function isBetMGM(name) {
    if (typeof name !== 'string') return false;
    var n = name.toLowerCase().replace(/[^a-z0-9]/g, '').replace(/sportsbook$/, '');
    return n === 'betmgm';
  }

  function bookLabel(name) {
    if (isBetMGM(name)) return 'BetMGM';
    var s = typeof name === 'string' ? name.trim() : '';
    return s || 'Unknown book';
  }

  return { isBetMGM: isBetMGM, bookLabel: bookLabel, MISSING_BETMGM: MISSING_BETMGM };
});

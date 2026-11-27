// Sportsbook labels. Only a price whose sportsbook is "betmgm" is ever shown
// as BetMGM; every other book appears under its own name.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else { root.BL = root.BL || {}; root.BL.sportsbook = factory(); }
})(this, function () {
  'use strict';

  var MISSING_BETMGM = 'No BetMGM price in this snapshot.';

  function isBetMGM(name) {
    return typeof name === 'string' && name.trim().toLowerCase() === 'betmgm';
  }

  function bookLabel(name) {
    if (isBetMGM(name)) return 'BetMGM';
    var s = typeof name === 'string' ? name.trim() : '';
    return s || 'Unknown book';
  }

  return { isBetMGM: isBetMGM, bookLabel: bookLabel, MISSING_BETMGM: MISSING_BETMGM };
});

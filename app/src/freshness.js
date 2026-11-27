// Freshness rule (proposal, for Nebula's review — see docs/freshness-rule.md).
// A price is only judged if it is a current price, captured before kickoff,
// and no more than STALE_AFTER_HOURS old at the reference time.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else { root.BL = root.BL || {}; root.BL.freshness = factory(); }
})(this, function () {
  'use strict';

  var STALE_AFTER_HOURS = 12;
  var PAST_TYPES = { opening: 'an opening', closing: 'a closing', historical: 'a historical' };

  // Only the BUILT-IN demo (the "Load demo" button) is frozen at its generated_at
  // time, so the examples stay stable. Anything pasted or imported is always
  // judged against the device clock (now), even if it says "status": "demo".
  function referenceTime(snapshot, now, builtInDemo) {
    if (builtInDemo === true && snapshot.metadata.status === 'demo') return new Date(snapshot.metadata.generated_at);
    return now instanceof Date ? now : new Date();
  }

  // Returns { fresh, reason, ageHours }.
  function priceStatus(market, game, refTime) {
    var ref = refTime.getTime();
    if (market.american_odds === null) return { fresh: false, reason: 'No price in this snapshot', ageHours: null };
    if (PAST_TYPES[market.snapshot_type]) {
      return { fresh: false, reason: 'This is ' + PAST_TYPES[market.snapshot_type] + ' price from the past, not a current price', ageHours: null };
    }
    if (!market.captured_at) return { fresh: false, reason: 'Unknown when this price was captured', ageHours: null };
    var captured = Date.parse(market.captured_at);
    var kickoff = Date.parse(game.kickoff);
    if (captured >= kickoff) return { fresh: false, reason: 'Price was captured after kickoff', ageHours: null };
    if (ref >= kickoff) return { fresh: false, reason: 'The game has already started', ageHours: null };
    // A capture time well after "now" means the data or the device clock is off.
    if (captured - ref > 3600000) return { fresh: false, reason: 'Capture time is later than now, so it can\'t be checked', ageHours: null };
    var ageHours = Math.max(0, (ref - captured) / 3600000);
    if (ageHours > STALE_AFTER_HOURS) {
      return { fresh: false, reason: 'Price is ' + Math.round(ageHours) + ' hours old (limit ' + STALE_AFTER_HOURS + ')', ageHours: ageHours };
    }
    return { fresh: true, reason: null, ageHours: ageHours };
  }

  return { STALE_AFTER_HOURS: STALE_AFTER_HOURS, referenceTime: referenceTime, priceStatus: priceStatus };
});

// Builds the Best Props cards from a valid snapshot: verdict + ranking.
// Ranking never uses historical hit rate as a probability.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('./odds.js'), require('./grading.js'), require('./freshness.js'), require('./sportsbook.js'), require('./schema.js'));
  } else {
    root.BL = root.BL || {};
    root.BL.cards = factory(root.BL.odds, root.BL.grading, root.BL.freshness, root.BL.sportsbook, root.BL.schema);
  }
})(this, function (odds, grading, freshness, sportsbook, schema) {
  'use strict';

  var MAX_CARDS = 3;
  var MIN_GAMES = 5; // fewer comparable past games than this = too thin to judge

  function byId(list) {
    var o = {};
    list.forEach(function (x) { o[x.id] = x; });
    return o;
  }

  // Returns { verdict: 'look'|'pass', reason }.
  function decideVerdict(c) {
    if (c.market.american_odds === null) return { verdict: 'pass', reason: 'No price in this snapshot' };
    if (!c.isBetMGM) return { verdict: 'pass', reason: 'No BetMGM price — only ' + c.bookLabel + '\'s price' };
    if (!c.price.fresh) return { verdict: 'pass', reason: c.price.reason };
    if (c.record.games < MIN_GAMES) return { verdict: 'pass', reason: 'Too few comparable past games (' + c.record.games + ' of ' + MIN_GAMES + ' needed)' };
    if (c.edge !== null && c.edge <= 0) return { verdict: 'pass', reason: 'The price is too high for the projection' };
    return { verdict: 'look', reason: null };
  }

  function buildCard(snapshot, a, games, markets, ref) {
    var market = markets[a.market_id];
    var game = games[market.game_id];
    var info = schema.propInfo(market.prop_type);
    var hasPrice = market.american_odds !== null;
    var be = hasPrice ? odds.breakEven(market.american_odds) : null;

    var rows = snapshot.evidence
      .filter(function (e) { return e.player_id === market.player_id && e.stat_type === market.prop_type; })
      .sort(function (x, y) { return x.game_date < y.game_date ? 1 : -1; });

    var others = snapshot.markets.filter(function (m) {
      return m.id !== market.id && m.game_id === market.game_id && m.player_id === market.player_id &&
        m.prop_type === market.prop_type && m.side === market.side && m.line === market.line;
    }).map(function (m) {
      return {
        market: m,
        bookLabel: sportsbook.bookLabel(m.sportsbook),
        breakEven: m.american_odds === null ? null : odds.breakEven(m.american_odds),
        price: freshness.priceStatus(m, game, ref)
      };
    });

    var c = {
      id: market.id,
      analysis: a,
      market: market,
      game: game,
      prop: info,
      breakEven: be,
      isBetMGM: sportsbook.isBetMGM(market.sportsbook),
      bookLabel: sportsbook.bookLabel(market.sportsbook),
      price: freshness.priceStatus(market, game, ref),
      record: grading.historicalRecord(rows, market.line, market.side),
      outcomes: grading.describeOutcomes(market.line, market.side, info.unit),
      otherPrices: others,
      projection: a.projection,
      edge: null
    };
    // An edge is only shown when a projection exists AND the price can be judged.
    if (c.projection && be !== null && c.isBetMGM && c.price.fresh) c.edge = c.projection.probability - be;
    var v = decideVerdict(c);
    c.verdict = v.verdict;
    c.passReason = v.reason;
    return c;
  }

  // Worth a look first; among those, a positive projected edge ranks above
  // no projection. Pass last. Original order breaks ties. Hit rate is ignored.
  function rankCards(cards) {
    return cards.map(function (c, i) { return { c: c, i: i }; }).sort(function (x, y) {
      var vx = x.c.verdict === 'look' ? 0 : 1, vy = y.c.verdict === 'look' ? 0 : 1;
      if (vx !== vy) return vx - vy;
      var ex = x.c.edge === null ? -Infinity : x.c.edge, ey = y.c.edge === null ? -Infinity : y.c.edge;
      if (ex !== ey) return ey - ex;
      return x.i - y.i;
    }).map(function (w) { return w.c; });
  }

  // opts.builtInDemo: true only for the demo bundled in the app (see freshness.referenceTime).
  function buildCards(snapshot, now, opts) {
    var ref = freshness.referenceTime(snapshot, now, !!(opts && opts.builtInDemo));
    var games = byId(snapshot.games), markets = byId(snapshot.markets);
    var cards = snapshot.analysis.map(function (a) { return buildCard(snapshot, a, games, markets, ref); });
    return rankCards(cards).slice(0, MAX_CARDS);
  }

  return { MAX_CARDS: MAX_CARDS, MIN_GAMES: MIN_GAMES, buildCards: buildCards, rankCards: rankCards, decideVerdict: decideVerdict };
});

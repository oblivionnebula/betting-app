// Learn > Our Picks: this week's top practice picks, best Evidence score first, each with only the news for that game.
// The picks are exactly the ones outlined on the Games cards (games.js lean/grade, game-line model v1). Nothing new is modeled here.
// Practice only: "+ Add to slip" uses the same practice slip as the Games cards (slip-ui.js). News text goes on screen with textContent only (news.js).
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./odds.js'), require('./render.js'), require('./slip.js'), require('./games.js'), require('./news.js'), require('./live.js'));
  else { root.BL = root.BL || {}; root.BL.picks = factory(root.BL.odds, root.BL.render, root.BL.slip, root.BL.games, root.BL.news, root.BL.live); }
})(this, function (odds, render, slip, games, news, live) {
  'use strict';
  var esc = render.esc, term = render.term;
  var MARKETS = [{ k: 'spread', slip: 'spread' }, { k: 'total', slip: 'total' }, { k: 'ml', slip: 'moneyline' }];
  var MAX = 5, NEWS_PER_GAME = 3, GAME_MS = 270 * 60000; // a game counts as live for 4 h 30 after kickoff (same as weather)
  var RESULT = { won: 'Won', lost: 'Lost', push: 'Push' };

  // ---- Pure helpers (unit tested) ----
  function weekOf(g) {
    if (typeof g.week === 'number') return g.week;
    var m = /^\d{4}_(\d{2})_/.exec(String(g.id || ''));
    return m ? Number(m[1]) : null;
  }
  // Over = a final score is known, or kickoff was more than 4 h 30 ago.
  function isOver(g, now, finalFor) {
    if (finalFor && finalFor(g.id)) return true;
    var k = Date.parse(g.kickoff);
    return !isNaN(k) && now > k + GAME_MS;
  }
  // This week = the earliest week that still has a game not over. If every game is over: the latest week.
  function currentWeek(list, now, finalFor) {
    var open = list.filter(function (g) { return !isOver(g, now, finalFor); }).map(weekOf).filter(function (w) { return w !== null; });
    if (open.length) return Math.min.apply(null, open);
    var all = list.map(weekOf).filter(function (w) { return w !== null; });
    return all.length ? Math.max.apply(null, all) : null;
  }
  // Every outlined pick (same rule as the Games cards).
  function allPicks(list) {
    var out = [];
    list.forEach(function (g) {
      MARKETS.forEach(function (m, i) {
        var l = games.lean(g, m.k);
        if (l && typeof l.score === 'number') out.push({ g: g, market: m.k, slipMarket: m.slip, side: l.side, score: l.score, grade: games.grade(l.score), order: i });
      });
    });
    return out;
  }
  // This week's picks, highest Evidence score first (ties: earlier kickoff, then spread, total, moneyline). Top n (default 5).
  function topPicks(list, now, finalFor, n) {
    list = list || [];
    var wk = currentWeek(list, now, finalFor);
    return allPicks(list.filter(function (g) { return weekOf(g) === wk; })).sort(function (a, b) {
      if (a.score !== b.score) return b.score - a.score;
      var ka = Date.parse(a.g.kickoff) || 0, kb = Date.parse(b.g.kickoff) || 0;
      if (ka !== kb) return ka - kb;
      return a.order - b.order;
    }).slice(0, n || MAX);
  }
  function nickname(name) { var w = String(name || '').trim().split(/\s+/); return w[w.length - 1] || ''; }
  // "Steelers to win", "Over 37.5 total points", "Broncos −4.5".
  function pickText(p) {
    var g = p.g, name = nickname(p.side === 'HOME' ? g.homeName : g.awayName);
    if (p.market === 'ml') return name + ' to win';
    if (p.market === 'spread') return name + ' ' + games.signed(p.side === 'HOME' ? -g.spread : g.spread);
    return (p.side === 'OVER' ? 'Over ' : 'Under ') + g.total + ' total points';
  }
  function leg(p) { return slip.lineLeg(p.g, p.slipMarket, p.side); }
  // The market's view from the price: the implied % (= break-even %). Never called a chance to win.
  function marketText(o) {
    return 'The betting market gives this about ' + Math.round(odds.breakEven(o) * 100) + '% (from the ' + odds.formatOdds(o) + ' price).';
  }
  // 'won' | 'lost' | 'push', or null with no final score. Same grading as practice tickets.
  function resultOf(p, final) {
    var g = p.g, line = p.market === 'spread' ? (p.side === 'HOME' ? -g.spread : g.spread) : p.market === 'total' ? g.total : null;
    return slip.gradeLeg({ market: p.slipMarket, side: p.side, line: line }, final);
  }
  // How this kind of pick did in testing, from the app's backtests (Game-line model v1). '' when there's no record.
  function testedText(market, backtests) {
    var t = (backtests || []).filter(function (b) { return b.name === games.TESTED[market]; })[0];
    if (!t || !(t.won + t.lost)) return '';
    return 'In testing, this kind of pick went ' + t.won + '–' + t.lost + ' (' + (t.won / (t.won + t.lost) * 100).toFixed(1) + '%)' +
      (t.needed ? '. It needs ' + t.needed + '% to break even' : '') + '.';
  }

  // ---- DOM ----
  function whenText(iso) {
    return new Date(iso).toLocaleString(undefined, { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
  }
  function finalFor(data) {
    var byId = {};
    (data.upcoming || []).forEach(function (g) { byId[g.id] = g; });
    return function (id) {
      var f = live && live.finalScore ? live.finalScore(id) : null;
      if (f) return f;
      var g = byId[id];
      return g && g.final && typeof g.final.away === 'number' && typeof g.final.home === 'number' ? g.final : null;
    };
  }

  function cardHtml(p, data, now, ff) {
    var g = p.g, final = ff(g.id), over = isOver(g, now, ff), l = leg(p), store = typeof window !== 'undefined' && window.BL ? window.BL.slipStore : null;
    var h = '<article class="card pick-card" data-pick-game="' + esc(g.id) + '">';
    h += '<p class="small pick-when">' + esc(whenText(g.kickoff)) + (!over && games.isPlaying(g, now) ? ' · <span class="chip chip-look">Live</span>' : '') + '</p>';
    h += '<h3 class="pick-game">' + esc(g.awayName) + ' <span class="muted">@</span> ' + esc(g.homeName) + '</h3>';
    h += '<p class="pick-line"><span class="pick-badge">Our pick</span><b>' + esc(pickText(p)) + '</b></p>';
    h += '<p class="small pick-grade">' + term('evidence-score', 'Grade ' + p.grade + ' · Evidence score ' + p.score + '/100') + '</p>';
    if (final) {
      var r = resultOf(p, final);
      h += '<p class="pick-result"><span class="chip st-' + r + '">' + RESULT[r] + '</span> <span class="num">Final: ' + esc(g.away) + ' ' + final.away + ', ' + esc(g.home) + ' ' + final.home + '</span></p>';
    } else if (over) {
      h += '<p class="small muted pick-result">Game over. The result shows here when the final score comes in.</p>';
    } else if (l) {
      h += render.learnBox('<p>' + esc(marketText(l.odds)) + '</p>', 'What the market thinks');
    }
    var tested = testedText(p.market, data.backtests);
    if (tested) h += '<p class="tested">' + esc(tested) + ' Not proven yet, so practice only.</p>';
    if (!final && !over && l) {
      h += '<button type="button" class="slip-add pick-add' + (store && store.has(l.key) ? ' is-in' : '') + '" data-slip-game="' + esc(g.id) + '" data-slip-market="' + p.slipMarket +
        '" data-slip-side="' + p.side + '" aria-label="Add to slip: ' + esc(l.label) + '">+ Add to slip</button>';
    }
    h += '<div class="pick-news"><p class="news-label">News for this game</p><div class="pick-news-list" data-away="' + esc(g.away) + '" data-home="' + esc(g.home) + '"></div></div>';
    return h + '</article>';
  }

  // Fills (or refills) every "News for this game" block from the latest stories (news.js).
  function drawNews(doc, now) {
    var list = news && news.stories ? news.stories() : [];
    doc.querySelectorAll('.pick-news-list').forEach(function (box) {
      box.textContent = '';
      var mine = news.forGame(list, box.getAttribute('data-away'), box.getAttribute('data-home')).slice(0, NEWS_PER_GAME);
      if (!mine.length) { var p = doc.createElement('p'); p.className = 'small muted pick-nonews'; p.textContent = 'No big news for these teams.'; box.appendChild(p); return; }
      mine.forEach(function (s) { box.appendChild(news.compactCard(doc, s, now)); });
    });
  }

  function render_(doc, data, now) {
    var body = doc.getElementById('picks-body');
    if (!body) return [];
    var ff = finalFor(data), picks = topPicks(data.upcoming || [], now, ff);
    var h = render.learnBox('<p>These are practice picks from our model. It\'s not proven yet. Use them to learn, not to bet.</p>' +
      '<p>Best ' + term('evidence-score', 'Evidence score') + ' first. Each pick shows how that kind of pick did in testing.</p>', 'Learning moment', 'picks-honest');
    if (!picks.length) h += '<p class="muted">No picks this week yet.</p>';
    picks.forEach(function (p) { h += cardHtml(p, data, now, ff); });
    body.innerHTML = h; // our own data, escaped; news goes in below with textContent only
    drawNews(doc, now);
    return picks;
  }

  // Our Picks comes first and opens by default when there are picks; otherwise its segment stays hidden and Games stays the default.
  function start(data, doc) {
    if (!data || !doc.getElementById('picks-body')) return;
    var picks = [];
    try { picks = render_(doc, data, Date.now()); } catch (e) { return; }
    var seg = doc.querySelector('.seg[data-tab="picks"]');
    if (!picks.length || !seg) return;
    seg.hidden = false;
    var learnOpen = doc.querySelector('.tab[data-tab="learn"][aria-current="page"]');
    if (learnOpen && window.BL.ui && window.BL.ui.selectTab) window.BL.ui.selectTab('picks');
    doc.addEventListener('bl-news', function () { try { drawNews(doc, Date.now()); } catch (e) { /* never break the app */ } });
    doc.addEventListener('bl-finals', function () { try { render_(doc, data, Date.now()); } catch (e) { /* never break the app */ } });
  }

  return { start: start, topPicks: topPicks, allPicks: allPicks, currentWeek: currentWeek, weekOf: weekOf, isOver: isOver, pickText: pickText, nickname: nickname,
    marketText: marketText, resultOf: resultOf, testedText: testedText, MAX: MAX };
});

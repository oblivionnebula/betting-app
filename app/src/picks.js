// Learn > Our Picks. First "Most likely" (Nebula, 2026-11-29): this week's moneyline favorites by the market's no-vig chance,
// graded by how often favorites at that price won in 2016–2025 (data.mostLikely, scripts/most_likely.py).
// Then our model's practice picks, strongest model lean (score) first, each with only the news for that game.
// The picks are exactly the ones outlined on the Games cards (games.js lean/grade, game-line model v1). Nothing new is modeled here.
// Practice only: the "+" on each tile uses the same practice slip as the Games cards (slip-ui.js). News text goes on screen with textContent only (news.js).
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./odds.js'), require('./render.js'), require('./slip.js'), require('./games.js'), require('./news.js'), require('./live.js'), require('./plain.js'), require('./teams.js'));
  else { root.BL = root.BL || {}; root.BL.picks = factory(root.BL.odds, root.BL.render, root.BL.slip, root.BL.games, root.BL.news, root.BL.live, root.BL.plain, root.BL.teams); }
})(this, function (odds, render, slip, games, news, live, plain, teams) {
  'use strict';
  var esc = render.esc, term = render.term;
  var MARKETS = [{ k: 'spread', slip: 'spread' }, { k: 'total', slip: 'total' }, { k: 'ml', slip: 'moneyline' }];
  var MAX = 5, NEWS_PER_GAME = 3, REASON_WORDS = 12, GAME_MS = 270 * 60000; // a game counts as live for 4 h 30 after kickoff (same as weather)
  var HONEST = 'Practice picks. Not proven yet — learn with them, don\'t bet with them.';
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
  // This week's picks, highest model lean score first (ties: earlier kickoff, then spread, total, moneyline). Top n (default 5).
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
  // ---- Most likely (Nebula, 2026-11-29) ----
  // The history bucket for a favorite's price (data.mostLikely.buckets, not "All favorites"). Null when none fits.
  function bucketFor(price, buckets) {
    if (typeof price !== 'number' || !isFinite(price)) return null;
    return (buckets || []).filter(function (b) {
      return b.label !== 'All favorites' && typeof b.max === 'number' && price <= b.max && (b.min === null || b.min === undefined || price >= b.min);
    })[0] || null;
  }
  // This week's games that haven't kicked off: the moneyline favorite (higher no-vig chance), highest chance first, top n (default 5).
  // Equal prices (no favorite) and prices with no history bucket are left out.
  function mostLikely(list, now, finalFor, buckets, n) {
    list = list || [];
    var wk = currentWeek(list, now, finalFor), out = [];
    list.forEach(function (g) {
      var k = Date.parse(g.kickoff);
      if (weekOf(g) !== wk || isNaN(k) || now >= k || (finalFor && finalFor(g.id))) return;
      if (!odds.isValidAmericanOdds(g.awayML) || !odds.isValidAmericanOdds(g.homeML) || g.awayML === g.homeML) return;
      var side = g.homeML < g.awayML ? 'HOME' : 'AWAY', price = side === 'HOME' ? g.homeML : g.awayML;
      var c = plain.noVigChance(price, side === 'HOME' ? g.awayML : g.homeML), b = bucketFor(price, buckets);
      if (c && b) out.push({ g: g, side: side, price: price, p: c.p, bucket: b });
    });
    return out.sort(function (a, b) { return b.p - a.p || (Date.parse(a.g.kickoff) - Date.parse(b.g.kickoff)); }).slice(0, n || MAX);
  }
  // "Hits about 81% of the time" / "Money: about −$1.56 per $100 bet over time".
  function hitText(b) { return 'Hits about ' + Math.round(b.winPct) + '% of the time'; }
  function moneyText(b) { return 'Money: about ' + (b.per100 < 0 ? '−' : '+') + plain.money(Math.abs(b.per100)) + ' per $100 bet over time'; }
  function likelyCardHtml(m) {
    return '<article class="card ml-card" data-ml-game="' + esc(m.g.id) + '">' + games.gameHead(m.g) + games.questionRow(m.g, 'ml', m.side) +
      '<p class="ml-hit"><span class="small muted">In past games at this price</span><b>' + esc(hitText(m.bucket)) + '</b></p>' +
      '<p class="small ml-money">' + esc(moneyText(m.bucket)) + '</p></article>';
  }

  function nickname(name) { var w = String(name || '').trim().split(/\s+/); return w[w.length - 1] || ''; }
  // "Steelers to win", "Over 37.5 total points", "Broncos −4.5".
  function pickText(p) {
    var g = p.g, name = nickname(p.side === 'HOME' ? g.homeName : g.awayName);
    if (p.market === 'ml') return name + ' to win';
    if (p.market === 'spread') return name + ' ' + games.signed(p.side === 'HOME' ? -g.spread : g.spread);
    return (p.side === 'OVER' ? 'Over ' : 'Under ') + g.total + ' total points';
  }
  // The way a sportsbook writes it: "Over 35.5", "PIT −4.5", "PIT moneyline −150".
  function bookText(p) {
    var g = p.g, code = p.side === 'HOME' ? g.home : g.away;
    if (p.market === 'ml') { var o = p.side === 'HOME' ? g.homeML : g.awayML; return code + ' moneyline' + (typeof o === 'number' ? ' ' + odds.formatOdds(o) : ''); }
    if (p.market === 'spread') return code + ' ' + games.signed(lineOf(p));
    return (p.side === 'OVER' ? 'Over ' : 'Under ') + g.total;
  }
  function lineOf(p) { var g = p.g; return p.side === 'HOME' ? -g.spread : g.spread; }
  // One short reason (12 words max) from the model's own numbers. The full why is in Show me more.
  function pickReason(p) {
    var g = p.g, L = g.leans || {}, name = nickname(p.side === 'HOME' ? g.homeName : g.awayName), t;
    if (p.market === 'total' && typeof L.projTotal === 'number') t = 'We expect about ' + Math.round(L.projTotal) + ' points, ' + (p.side === 'OVER' ? 'more' : 'fewer') + ' than the ' + g.total + ' line.';
    else if (p.market === 'ml') t = 'We think the ' + name + ' win more often than the price says.';
    else if (p.market === 'spread') t = lineOf(p) < 0 ? 'We think the ' + name + ' win by more than expected.' : 'We think this game is closer than the line says.';
    else t = '';
    return plain.shortText(t, REASON_WORDS);
  }
  function leg(p) { return slip.lineLeg(p.g, p.slipMarket, p.side); }
  var OTHER = { HOME: 'AWAY', AWAY: 'HOME', OVER: 'UNDER', UNDER: 'OVER' };
  // The market's chance for this pick's side, from both sides' prices (plain.noVigChance). Null with no price.
  function chanceOf(p) {
    var mine = leg(p), other = slip.lineLeg(p.g, p.slipMarket, OTHER[p.side]);
    return mine ? plain.noVigChance(mine.odds, other ? other.odds : null) : null;
  }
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


  // ---- Research ("Why this pick", Nebula 2026-11-29): reasons for and against + each team's last 5 games ----
  var VERDICT = { holds: '\u2705 Holds up', shaky: '\u26A0\uFE0F Shaky', skip: '\u274C Skip it' };
  function verdictText(r) { return r && VERDICT[r.verdict] ? VERDICT[r.verdict] : ''; }
  // One finished game in plain words: "W 40–23 vs TEN · 63 pts, Over" (market decides the extra).
  function gameLine(x, market) {
    var t = x.res + ' ' + x.us + '\u2013' + x.them + ' ' + (x.home ? 'vs ' : '@ ') + x.opp;
    if (market === 'total' && x.ou) t += ' \u00B7 ' + x.total + ' pts, ' + ({ O: 'Over', U: 'Under', P: 'Push' })[x.ou] + ' ' + x.totalLine;
    if (market === 'spread' && x.ats) t += ' \u00B7 ' + ({ W: 'covered', L: 'didn\'t cover', P: 'push' })[x.ats];
    return t;
  }
  function formSummary(f, market) {
    var t = f.record + ' \u00B7 last 5: scores ' + f.ppg5 + ', allows ' + f.oppg5 + ' a game';
    if (market === 'total') t += ' \u00B7 Over in ' + f.overs5 + ' of 5';
    if (market === 'spread') t += ' \u00B7 covered ' + f.covers5 + ' of 5';
    return t;
  }
  function listHtml(items, cls) {
    return '<ul class="' + cls + '">' + items.map(function (b) { return '<li>' + esc(b) + '</li>'; }).join('') + '</ul>';
  }
  function researchHtml(p) {
    var g = p.g, r = g.research, f = g.form || {}, h = '';
    var pros = r && r.for ? (r.for[p.market] || []) : [];
    if (pros.length) h += '<p class="why-head">Why we like it</p>' + listHtml(pros, 'why-list why-for');
    if (r && r.against && r.against.length) h += '<p class="why-head">Why it could lose</p>' + listHtml(r.against, 'why-list why-against');
    [['away', g.awayName], ['home', g.homeName]].forEach(function (s) {
      var t = f[s[0]];
      if (!t || !t.last5 || !t.last5.length) return;
      h += '<p class="why-head">' + esc(nickname(s[1])) + ' \u2014 last 5 games</p><p class="small muted">' + esc(formSummary(t, p.market)) + '</p>';
      h += listHtml(t.last5.map(function (x) { return gameLine(x, p.market); }), 'why-list why-games num');
    });
    if (f.away || f.home) h += '<p class="small muted">Scores and lines: nflverse (free, open data). Newest game first.</p>';
    var src = r && r.sources ? r.sources.filter(function (s) { return s && s.name; }) : [];
    if (src.length) h += '<p class="small muted why-src">News checked: ' + src.map(function (s) { return esc(s.name); }).join(' \u00B7 ') + '</p>';
    else if (r) h += '<p class="small muted why-src">News for this game not checked yet.</p>';
    return h;
  }

  // ---- DOM ----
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

  // Looks like a Games card (Nebula, 2026-11-29): the same header and the one question row for this pick, drawn by games.js
  // (OUR PICK tile + plain tile, each with "+"). Under it only a short grade line; everything else is in Show me more.
  function cardHtml(p, data, now, ff) {
    var g = p.g, final = ff(g.id), over = isOver(g, now, ff), l = leg(p);
    var h = '<article class="card pick-card" data-pick-game="' + esc(g.id) + '" data-pick-market="' + p.market + '">' + games.gameHead(g);
    if (!over && games.isPlaying(g, now)) h += '<p class="pick-status"><span class="chip chip-look">Live</span></p>';
    if (final) {
      var r = resultOf(p, final);
      h += '<p class="pick-result"><span class="chip st-' + r + '">' + RESULT[r] + '</span> <span class="num">Final: ' + teams.badgeHtml(g.away, { text: true }) + ' ' + final.away + ', ' + teams.badgeHtml(g.home, { text: true }) + ' ' + final.home + '</span></p>';
    }
    h += games.questionRow(g, p.market);
    h += '<p class="small pick-grade">' + term('model-lean', 'Grade ' + p.grade) + '</p>';
    var vt = verdictText(g.research);
    if (vt) h += '<p class="pick-verdict v-' + esc(g.research.verdict) + '"><b>Research check: ' + esc(vt) + '</b>' + (g.research.verdict_why ? ' \u2014 ' + esc(g.research.verdict_why) : '') + '</p>';
    // Details only: the game, the pick and its grade are already on the card above.
    var d = researchHtml(p);
    d += '<p class="pick-line">Sportsbook way: <b class="num">' + esc(bookText(p)) + '</b></p>';
    var c = chanceOf(p);
    if (c) d += '<p class="pick-conf pick-chance">Chance it hits: <b>' + esc(plain.chanceBand(c.p)) + '</b> — about ' + esc(plain.aboutFraction(c.p)) + '</p>';
    var why = pickReason(p);
    if (why) d += '<p class="pick-reason">' + esc(why) + '</p>';
    if (!final && over) d += '<p class="small muted pick-result">Game over. The result shows here when the final score comes in.</p>';
    else if (!final && l) d += render.learnBox('<p>' + esc(marketText(l.odds)) + '</p>', 'What the market thinks');
    if (c) d += '<p class="small pick-chance-more">' + esc(plain.chanceDetail(c, p.market)) + '</p>';
    var tested = testedText(p.market, data.backtests);
    if (tested) d += '<p class="tested">' + esc(tested) + ' Not proven yet, so practice only.</p>';
    d += '<div class="pick-news"><p class="news-label">News for this game</p><div class="pick-news-list" data-away="' + esc(g.away) + '" data-home="' + esc(g.home) + '"></div></div>';
    h += render.moreHtml(render.moreId('pk-' + g.id + '-' + p.market), d);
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
    var likely = mostLikely(data.upcoming || [], now, ff, data.mostLikely ? data.mostLikely.buckets : []);
    var h = '<p class="learn learn-line picks-honest" role="note">\uD83E\uDDE0 ' + esc(HONEST) + '</p>';
    if (likely.length) {
      h += '<h2 class="day-head picks-section" id="ml-head">Most likely</h2>';
      likely.forEach(function (m) { h += likelyCardHtml(m); });
      h += '<h2 class="day-head picks-section" id="model-head">Our model\'s picks (still testing)</h2>';
    }
    h += render.moreHtml(render.moreId('picks-head'), '<p class="small">Strongest ' + term('model-lean', 'model lean') + ' first. Each pick shows how that kind of pick did in testing.</p>');
    if (!picks.length) h += '<p class="muted">No picks this week yet.</p>';
    picks.forEach(function (p) { h += cardHtml(p, data, now, ff); });
    body.innerHTML = h; // our own data, escaped; news goes in below with textContent only
    // Solid lime = already in the slip, same as Games (slip-ui.js keeps this in step after each add/remove).
    var store = typeof window !== 'undefined' && window.BL ? window.BL.slipStore : null;
    if (store) body.querySelectorAll('.slip-add').forEach(function (b) {
      b.classList.toggle('is-in', store.has(b.getAttribute('data-slip-game') + '|' + b.getAttribute('data-slip-market') + '|' + b.getAttribute('data-slip-side')));
    });
    drawNews(doc, now);
    return picks.concat(likely);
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

  return { start: start, topPicks: topPicks, mostLikely: mostLikely, bucketFor: bucketFor, hitText: hitText, moneyText: moneyText, allPicks: allPicks, currentWeek: currentWeek, weekOf: weekOf, isOver: isOver, pickText: pickText, bookText: bookText, nickname: nickname,
    marketText: marketText, chanceOf: chanceOf, pickReason: pickReason, HONEST: HONEST, resultOf: resultOf, testedText: testedText, MAX: MAX, gameLine: gameLine, formSummary: formSummary, researchHtml: researchHtml, verdictText: verdictText };
});

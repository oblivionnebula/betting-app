// Games tab: real games with spread, total and moneyline (consensus lines from free nflverse data),
// each price with its break-even %, plus automatic live weather from Open-Meteo for outdoor stadiums.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./odds'), require('./render'), require('./slip'), require('./plain'), require('./teams'));
  else { root.BL = root.BL || {}; root.BL.games = factory(root.BL.odds, root.BL.render, root.BL.slip, root.BL.plain, root.BL.teams); }
})(this, function (odds, render, slip, plain, teams) {
  'use strict';
  var esc = render.esc, term = render.term;
  var WEATHER_HOST = 'https://api.open-meteo.com/v1/forecast';

  function price(o) {
    if (o === null || o === undefined || !odds.isValidAmericanOdds(o)) return '<span class="muted">—</span>';
    return term(o < 0 ? 'minus-odds' : 'plus-odds', odds.formatOdds(o), 'num odds') + ' ' +
      term('break-even', odds.formatPct(odds.breakEven(o)), 'num be');
  }
  // One side of a plain row: "Steelers · $100 wins $205 +". Tapping it adds that line to the practice slip (slip-ui.js).
  // Only lines with a valid price get a button.
  // isLikely: Our Picks' "Most likely" tile (Nebula, 2026-11-29), same outline and tag style with "MOST LIKELY" instead of "OUR PICK".
  function sideBtn(g, market, side, text, o, isPick, isLikely) {
    var leg = slip ? slip.lineLeg(g, market, side) : null, win = plain.winOn(o), book = bookLine(g, market, side);
    var inner = '<span class="side-name">' + esc(text) + '</span>' + (win ? '<span class="side-win">$100 wins <b class="num">' + esc(win) + '</b></span>' : '<span class="side-win muted">No price yet</span>') +
      (book ? '<span class="side-book num">' + esc(book) + '</span>' : '');
    if (!leg || !win) return '<span class="side-add is-off">' + inner + '</span>';
    // Our practice pick: lime outline + "OUR PICK" tag (Nebula, 2026-11-28). Lime fill (.is-in) still means "in your slip".
    var cls = isLikely ? ' is-likely' : isPick ? ' is-pick' : '', tag = isLikely ? 'Most likely' : isPick ? 'Our pick' : '';
    return '<button type="button" class="slip-add side-add' + cls + '" data-slip-game="' + esc(g.id) + '" data-slip-market="' + market + '" data-slip-side="' + side + '"' +
      ' aria-label="' + (tag ? (isLikely ? 'Most likely. ' : 'Our practice pick. ') : '') + 'Add ' + esc(leg.label) + ' to slip">' + (tag ? '<span class="pick-tag" aria-hidden="true">' + tag + '</span>' : '') + inner + '<span class="side-plus" aria-hidden="true">+</span></button>';
  }
  function signed(n) { return n > 0 ? '+' + n : n < 0 ? odds.formatOdds(n).replace(/\d.*$/, '') + Math.abs(n) : 'PK'; }
  // The same bet the way a sportsbook app writes it (Nebula, 2026-11-28): "DEN −248", "DEN −4.5  −118", "O 37.5  −101".
  // Built only from the line and American odds in the data. '' when there is nothing to show.
  function bookLine(g, market, side) {
    function px(o) { return odds.isValidAmericanOdds(o) ? odds.formatOdds(o) : ''; }
    function join(a, b) { return b ? a + '  ' + b : a; }
    var home = side === 'HOME';
    if (market === 'moneyline') { var m = px(home ? g.homeML : g.awayML); return m ? (home ? g.home : g.away) + ' ' + m : ''; }
    if (market === 'spread') {
      if (g.spread === null || g.spread === undefined) return '';
      return join((home ? g.home : g.away) + ' ' + signed(home ? -g.spread : g.spread), px(home ? g.homeSpreadOdds : g.awaySpreadOdds));
    }
    if (market === 'total') {
      if (g.total === null || g.total === undefined) return '';
      return join((side === 'OVER' ? 'O ' : 'U ') + g.total, px(side === 'OVER' ? g.overOdds : g.underOdds));
    }
    return '';
  }
  // The moneyline legend's $10 version, using the underdog's price: "Same bet with $10: $10 wins $20.50." '' if no price.
  function tenLine(g) {
    var dog = odds.isValidAmericanOdds(g.homeML) && (!odds.isValidAmericanOdds(g.awayML) || g.homeML > g.awayML) ? g.homeML : g.awayML;
    var w = plain.winOn(dog, 10);
    return w ? '<p class="book-legend">Same bet with $10: $10 wins <span class="num">' + esc(w) + '</span>.</p>' : '';
  }
  function qTag(key, text) { return ' ' + term(key, text, 'q-tag'); }

  // ---- Our practice picks (game-line model v1, unproven) ----
  var TESTED = { spread: 'Game-line model v1: spread', total: 'Game-line model v1: total', ml: 'Game-line model v1: moneyline' };
  var testedRecords = {};
  function lean(g, market) { return g.leans && g.leans[market] && g.leans[market].side ? g.leans[market] : null; }
  function grade(score) { return score >= 70 ? 'B' : 'C'; } // capped at B until a rule is proven
  function pct1(x) { return (x * 100).toFixed(0) + '%'; }
  function pts(x) { return Math.abs(Math.round(x * 10) / 10); }
  function nameOf(g, side) { return side === 'HOME' ? g.homeName : g.awayName; }
  function badge() { return '<span class="pick-badge">Our practice pick</span>'; }
  function row(isPick, left, right) {
    return '<div class="bet-row' + (isPick ? ' pick' : '') + '"><span class="bet-team">' + (isPick ? badge() : '') + left + '</span><span>' + right + '</span></div>';
  }
  function tested(market) {
    var t = testedRecords[market];
    if (!t) return '';
    var n = t.won + t.lost;
    return '<p class="tested">In testing this rule went <span class="num">' + t.won + '–' + t.lost + '</span> (<span class="num">' + (t.won / n * 100).toFixed(1) + '%</span>)' +
      (t.needed ? '; it needs <span class="num">' + t.needed + '%</span>' : '') + '. Not proven yet, so practice only.</p>';
  }
  function whyBox(g, market, text) {
    var l = lean(g, market);
    if (!l) return '<div class="lean lean-pass"><p><span class="chip chip-wait">' + term('pass', 'Pass') + '</span> ' + text + '</p></div>';
    return '<div class="lean"><p class="lean-head"><b>Why</b> <span class="small">' + term('model-lean', 'Grade ' + grade(l.score) + ' · ' + l.score + '/100') + '</span></p><p>' + text + '</p>' +
      (g.leans.qbChange && market !== 'total' ? '<p class="small">A starting ' + term('qb', 'QB') + ' change is in our number (a backup costs about 3 points).</p>' : '') +
      tested(market) + '</div>';
  }

  // nflverse spread_line = points the HOME team is favored by (negative = away favored).
  function spreadRows(g) {
    if (g.spread === null || g.spread === undefined) return '<p class="small muted">Spread not posted yet.</p>';
    var homeLine = -g.spread, awayLine = g.spread, l = lean(g, 'spread');
    var h = row(l && l.side === 'AWAY', esc(g.awayName) + ' <span class="num">' + signed(awayLine) + '</span>', price(g.awaySpreadOdds)) +
      row(l && l.side === 'HOME', esc(g.homeName) + ' <span class="num">' + signed(homeLine) + '</span>', price(g.homeSpreadOdds));
    if (!g.leans) return h;
    var pm = g.leans.projMargin, ours = (pm >= 0 ? g.homeName : g.awayName) + ' by ' + pts(pm), line = (g.spread >= 0 ? g.homeName : g.awayName) + ' by ' + pts(g.spread);
    var text = l
      ? 'We have <b>' + esc(ours) + '</b>. The line says ' + esc(line) + '. That\'s a <span class="num">' + pts(l.edge) + '</span>-point gap, so <b>' + esc(nameOf(g, l.side)) + ' ' + signed(l.side === 'HOME' ? homeLine : awayLine) + '</b> is the better side.'
      : 'We have ' + esc(ours) + '; the line says ' + esc(line) + '. That\'s within 3 points, so there\'s no ' + term('edge', 'edge') + ' worth taking.';
    return h + whyBox(g, 'spread', text);
  }
  function totalRows(g) {
    if (g.total === null || g.total === undefined) return '<p class="small muted">Total not posted yet.</p>';
    var l = lean(g, 'total');
    var h = row(l && l.side === 'OVER', 'Over <span class="num">' + g.total + '</span>', price(g.overOdds)) +
      row(l && l.side === 'UNDER', 'Under <span class="num">' + g.total + '</span>', price(g.underOdds));
    if (!g.leans || g.leans.projTotal === null || g.leans.projTotal === undefined) return h;
    var pt = g.leans.projTotal;
    var text = l
      ? 'We project <b class="num">' + pt + '</b> total points vs the line of <span class="num">' + g.total + '</span>: <span class="num">' + pts(l.edge) + '</span> ' + (l.edge > 0 ? 'more' : 'fewer') + ', so <b>' + (l.side === 'OVER' ? 'Over' : 'Under') + ' ' + g.total + '</b>.'
      : 'We project <span class="num">' + pt + '</span> points vs the line of <span class="num">' + g.total + '</span>. Too close to call (we need a 3.5-point gap).';
    return h + whyBox(g, 'total', text);
  }
  function mlRows(g) {
    if (!g.awayML || !g.homeML) return '<p class="small muted">Moneyline not posted yet.</p>';
    var fav = g.awayML < g.homeML ? 'away' : 'home', l = lean(g, 'ml');
    function tag(side) { return side === fav ? ' <span class="small">(' + term('favorite', 'favorite') + ')</span>' : ' <span class="small">(' + term('underdog', 'underdog') + ')</span>'; }
    var h = row(l && l.side === 'AWAY', esc(g.awayName) + tag('away'), price(g.awayML)) +
      row(l && l.side === 'HOME', esc(g.homeName) + tag('home'), price(g.homeML));
    if (!g.leans || g.leans.modelHomeWin === null || g.leans.modelHomeWin === undefined) return h;
    var mh = g.leans.modelHomeWin, fh = g.leans.marketHomeWin;
    var text;
    if (l) {
      var m = l.side === 'HOME' ? mh : 1 - mh, k = l.side === 'HOME' ? fh : 1 - fh;
      text = 'We give <b>' + esc(nameOf(g, l.side)) + '</b> a <b class="num">' + pct1(m) + '</b> chance to win. The price says <span class="num">' + pct1(k) + '</span> (with the sportsbook\'s ' + term('juice', 'cut') + ' taken out). That\'s <span class="num">' + Math.round((m - k) * 100) + '</span> points better than the price.';
    } else {
      text = 'Our win chance for ' + esc(g.homeName) + ' (<span class="num">' + pct1(mh) + '</span>) is within 5 points of the price\'s (<span class="num">' + pct1(fh) + '</span>). No edge.';
    }
    return h + whyBox(g, 'ml', text);
  }
  function picksStrip(g) {
    if (!g.leans) return '';
    function pill(label, l, text) {
      return '<span class="pill' + (l ? ' pill-on' : '') + '"><span class="pill-k">' + label + '</span> ' + (l ? text : 'Pass') + '</span>';
    }
    var s = lean(g, 'spread'), t = lean(g, 'total'), m = lean(g, 'ml');
    return '<div class="picks-strip" aria-label="Our practice picks">' +
      pill('Spread', s, s ? esc(s.side === 'HOME' ? g.home : g.away) + ' <span class="num">' + signed(s.side === 'HOME' ? -g.spread : g.spread) + '</span>' : '') +
      pill('Total', t, t ? (t.side === 'OVER' ? 'Over' : 'Under') + ' <span class="num">' + g.total + '</span>' : '') +
      pill('Moneyline', m, m ? esc(m.side === 'HOME' ? g.home : g.away) + ' <span class="num">' + odds.formatOdds(m.side === 'HOME' ? g.homeML : g.awayML) + '</span>' : '') + '</div>';
  }

  function isIndoors(g) { return g.roof === 'dome' || g.roof === 'closed'; }

  function nick(name) { var w = String(name || '').trim().split(/\s+/); return w[w.length - 1] || ''; }
  function isPickSide(g, market, side) { var l = lean(g, market); return !!(l && l.side === side); }
  // One plain question row with its two tiles. market: 'ml' | 'spread' | 'total'. '' when that line isn't posted.
  // Shared with Our Picks (picks.js) so both screens draw the same tiles (Nebula, 2026-11-29).
  // likelySide ('HOME' | 'AWAY', moneyline only): tag that tile MOST LIKELY and show no OUR PICK tag in this row.
  function questionRow(g, market, likelySide) {
    var a = nick(g.awayName), hn = nick(g.homeName);
    function q(label, left, right) { return '<div class="plain-row"><p class="q-label">' + label + '</p><div class="q-sides">' + left + right + '</div></div>'; }
    if (market === 'ml') {
      if (!(g.awayML && g.homeML)) return '';
      var lk = !!likelySide;
      return q('Who wins?' + qTag('moneyline', 'Moneyline'), sideBtn(g, 'moneyline', 'AWAY', a, g.awayML, !lk && isPickSide(g, 'ml', 'AWAY'), likelySide === 'AWAY'),
        sideBtn(g, 'moneyline', 'HOME', hn, g.homeML, !lk && isPickSide(g, 'ml', 'HOME'), likelySide === 'HOME'));
    }
    if (market === 'spread') {
      if (g.spread === null || g.spread === undefined) return '';
      return q((g.spread === 0 ? 'Who wins?' : 'Win by ' + plain.winBy(g.spread) + '+?') + qTag('spread', 'Spread'),
        sideBtn(g, 'spread', 'AWAY', plain.spreadSide(a, g.spread), g.awaySpreadOdds, isPickSide(g, 'spread', 'AWAY')),
        sideBtn(g, 'spread', 'HOME', plain.spreadSide(hn, -g.spread), g.homeSpreadOdds, isPickSide(g, 'spread', 'HOME')));
    }
    if (market === 'total') {
      if (g.total === null || g.total === undefined) return '';
      return q('Total points: more or less than <span class="num">' + esc(g.total) + '</span>?' + qTag('total', 'Total (Over/Under)'),
        sideBtn(g, 'total', 'OVER', 'More', g.overOdds, isPickSide(g, 'total', 'OVER')), sideBtn(g, 'total', 'UNDER', 'Less', g.underOdds, isPickSide(g, 'total', 'UNDER')));
    }
    return '';
  }
  // The three plain questions. Odds, %, grades and the why live in Show me more.
  function plainRows(g) { return questionRow(g, 'ml') + questionRow(g, 'spread') + questionRow(g, 'total'); }
  // Team-colour edge + "Broncos @ Steelers · Fri, Nov 27 · 12:00 PM PST" title (also used by Our Picks).
  function gameHead(g) {
    return teams.edgeHtml(g.away, g.home) + '<h2 class="game-title">' + teams.badgeHtml(g.away) + esc(nick(g.awayName)) + ' <span class="muted">@</span> ' + teams.badgeHtml(g.home) + esc(nick(g.homeName)) + ' <span class="game-when">· ' + esc(render.kickoffText(g.kickoff)) + '</span></h2>';
  }

  function gameCard(g) {
    var h = '<article class="card game-card" data-game="' + esc(g.id) + '">' + gameHead(g);
    if (g.final) {
      h += '<p class="final num">Final: ' + teams.badgeHtml(g.away) + esc(g.awayName) + ' ' + g.final.away + ', ' + teams.badgeHtml(g.home) + esc(g.homeName) + ' ' + g.final.home + '</p>';
    }
    h += '<p class="wx-short" data-wx-short="' + esc(g.id) + '" hidden></p>';
    h += plainRows(g);
    // Everything the card showed before, unchanged, behind "Show me more".
    var d = render.learnBox('<p class="book-legend">' + term('minus-odds', '−', 'num') + ' means favorite: risk more to win $100. ' +
      term('plus-odds', '+', 'num') + ' means underdog: $100 wins this much.</p>' + tenLine(g), 'What this means', 'learn-line');
    d += '<div class="card-top"><span class="small">' + esc(render.kickoffText(g.kickoff)) + (g.divisional ? ' · <span class="chip chip-look">Rivals</span>' : '') + '</span></div>';
    d += '<p class="small">' + teams.badgeHtml(g.away) + esc(g.awayName) + ' @ ' + teams.badgeHtml(g.home) + esc(g.homeName) + '</p>';
    if (g.awayQB || g.homeQB) d += '<p class="small">Starting ' + term('qb', 'QBs') + ': ' + esc(g.awayQB || '?') + ' · ' + esc(g.homeQB || '?') + '</p>';
    d += picksStrip(g);
    d += '<div class="weather" data-weather="' + esc(g.id) + '">' + (isIndoors(g) ? '<span class="small">Indoors (' + esc(g.stadium || 'dome') + '), so weather doesn\'t matter.</span>' : '<span class="small muted">Loading the stadium forecast…</span>') + '</div>';
    d += '<h3 class="eyebrow">' + term('spread', 'Spread') + '</h3>' + spreadRows(g);
    d += '<h3 class="eyebrow">' + term('total', 'Total (over/under)') + '</h3>' + totalRows(g);
    d += '<h3 class="eyebrow">' + term('moneyline', 'Moneyline') + '</h3>' + mlRows(g);
    h += render.moreHtml(render.moreId('g-' + g.id), d);
    h += '</article>';
    return h;
  }

  function renderGames(data) {
    (data.backtests || []).forEach(function (b) { Object.keys(TESTED).forEach(function (k) { if (b.name === TESTED[k]) testedRecords[k] = b; }); });
    var h = '<p class="intro">Tap a side to practice. Green outline = our pick.</p>';
    h += render.moreHtml(render.moreId('games-head'), '<div class="honest"><p><b>Our picks are outlined in green</b>, with the why under each one. They come from our first game model, which has <b>not</b> beaten the sportsbooks in testing yet. Use them to practice and learn, not to bet real money.</p></div>' +
      render.learnBox('<p>' + term('consensus', 'Consensus lines') + ' from free public data, not BetMGM. The % under each price = how often that side must win to ' + term('break-even', 'break even') + '.</p>', 'What this means'));
    var day = '';
    data.upcoming.forEach(function (g) {
      var d = render.kickoffDay(g.kickoff);
      if (d !== day) { day = d; h += '<h2 class="day-head">' + esc(d) + '</h2>'; }
      h += gameCard(g);
    });
    h += '<h2 class="day-head">Last week\'s finals</h2>';
    h += '<ul class="finals">' + data.lastweek.slice().reverse().map(function (g) {
      return '<li><span>' + teams.badgeHtml(g.away) + esc(g.awayName) + ' <span class="num">' + g.final.away + '</span> @ ' + teams.badgeHtml(g.home) + esc(g.homeName) + ' <span class="num">' + g.final.home + '</span></span></li>';
    }).join('') + '</ul>';
    return h;
  }

  // ---- Weather (Open-Meteo, free, no key) ----
  function describeWeather(w) {
    var bits = [], warn = [];
    bits.push(Math.round(w.temp) + '°F');
    var wind = Math.round(w.wind), gust = Math.round(w.gust || 0);
    bits.push(wind < 8 ? 'light wind (' + wind + ' mph)' : 'wind ' + wind + ' mph' + (gust > wind + 5 ? ', gusts ' + gust : ''));
    if (w.rainChance >= 50) bits.push('rain likely (' + w.rainChance + '%)'); else if (w.rainChance >= 20) bits.push('some chance of rain (' + w.rainChance + '%)'); else bits.push('dry');
    if (wind >= 15 || gust >= 25) warn.push('Strong wind usually hurts passing and long kicks.');
    if (w.rainChance >= 50) warn.push('Rain makes the ball slippery: more running, fewer big passing plays.');
    if (w.temp <= 32) warn.push('Freezing cold usually means lower scoring.');
    return { text: bits.join(', '), warn: warn };
  }
  // Same limits as the warnings above.
  function weatherFlags(w) { return { rain: w.rainChance >= 50, wind: Math.round(w.wind) >= 15 || Math.round(w.gust || 0) >= 25, cold: w.temp <= 32 }; }
  function weatherHtml(w, fetchedAt, roof, playing) {
    var d = describeWeather(w);
    var h = '<span class="small">' + term('weather', playing ? 'Forecast now' : 'Kickoff forecast') + ': <strong>' + esc(d.text) + '</strong>' + (roof === 'unknown' ? ' (retractable roof: may be closed)' : '') + '</span>';
    if (d.warn.length) h += '<span class="small miss"> ' + esc(d.warn.join(' ')) + '</span>';
    h += '<span class="small muted"> · updated ' + esc(fetchedAt.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })) + '</span>';
    return h;
  }
  function pickHour(json, kickoffIso) {
    var target = new Date(kickoffIso).getTime(), best = -1, bestDiff = Infinity;
    json.hourly.time.forEach(function (t, i) { var diff = Math.abs(new Date(t + 'Z').getTime() - target); if (diff < bestDiff) { bestDiff = diff; best = i; } });
    if (best < 0 || bestDiff > 3 * 3600 * 1000) return null;
    var H = json.hourly;
    return { temp: H.temperature_2m[best], wind: H.wind_speed_10m[best], gust: H.wind_gusts_10m[best], rainChance: H.precipitation_probability[best] };
  }
  function weatherUrl(g) {
    return WEATHER_HOST + '?latitude=' + g.lat + '&longitude=' + g.lon +
      '&hourly=temperature_2m,precipitation_probability,wind_speed_10m,wind_gusts_10m&temperature_unit=fahrenheit&wind_speed_unit=mph&timezone=GMT&forecast_days=16';
  }
  // During a game (kickoff to 4 h 30 after): refresh every 10 minutes and use the current hour. Otherwise every 30 minutes.
  function isPlaying(g, now) { var k = new Date(g.kickoff).getTime(); return !isNaN(k) && now >= k && now <= k + 270 * 60000; }
  function weatherDelay(games, now) {
    return (games || []).some(function (g) { return !isIndoors(g) && isPlaying(g, now); }) ? 10 * 60 * 1000 : 30 * 60 * 1000;
  }
  var latest = {}; // newest forecast per game id, for the live strip (live.js)
  function latestWeather(id) { return latest[id] || null; }
  function loadWeather(data, doc) {
    if (typeof fetch !== 'function') return;
    data.upcoming.forEach(function (g) {
      var el = doc.querySelector('[data-weather="' + g.id + '"]');
      if (!el || isIndoors(g) || g.lat === undefined || g.lat === null) return;
      var days = (new Date(g.kickoff).getTime() - Date.now()) / 86400000;
      if (days > 15) { el.innerHTML = '<span class="small muted">The forecast appears about 2 weeks before kickoff.</span>'; return; }
      if (days < -0.25) { el.innerHTML = ''; return; }
      fetch(weatherUrl(g)).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).then(function (json) {
        var playing = isPlaying(g, Date.now());
        var w = pickHour(json, playing ? new Date().toISOString() : g.kickoff);
        if (w) { latest[g.id] = w; try { doc.dispatchEvent(new Event('bl-weather')); } catch (e) { /* older browser */ } }
        var short = doc.querySelector('[data-wx-short="' + g.id + '"]'), line = w ? plain.badWeatherLine(weatherFlags(w)) : '';
        if (short) { short.textContent = line; short.hidden = !line; }
        el.innerHTML = w ? weatherHtml(w, new Date(), g.roof, playing) : '<span class="small muted">Forecast not available yet. It will refresh automatically.</span>';
      }).catch(function () { el.innerHTML = '<span class="small muted wx-fail">Live forecast couldn\'t load here (no internet, or a preview that blocks it). It loads by itself when the app is opened in a regular browser, and keeps retrying every 30 minutes.</span>'; });
    });
  }
  function startWeather(data, doc) {
    (function again() {
      loadWeather(data, doc);
      setTimeout(again, weatherDelay(data.upcoming, Date.now())); // 30 minutes, or 10 during a game
    })();
  }

  // lean/grade/TESTED are shared with Our Picks (picks.js) so both screens mark the same picks the same way.
  return { lean: lean, grade: grade, TESTED: TESTED, signed: signed, bookLine: bookLine,isPlaying: isPlaying, renderGames: renderGames, gameCard: gameCard, describeWeather: describeWeather, weatherFlags: weatherFlags, plainRows: plainRows, questionRow: questionRow, gameHead: gameHead, pickHour: pickHour, weatherUrl: weatherUrl, startWeather: startWeather, weatherDelay: weatherDelay, latestWeather: latestWeather, WEATHER_HOST: WEATHER_HOST };
});

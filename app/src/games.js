// Games tab: real games with spread, total and moneyline (consensus lines from free nflverse data),
// each price with its break-even %, plus automatic live weather from Open-Meteo for outdoor stadiums.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./odds'), require('./render'));
  else { root.BL = root.BL || {}; root.BL.games = factory(root.BL.odds, root.BL.render); }
})(this, function (odds, render) {
  'use strict';
  var esc = render.esc, term = render.term;
  var WEATHER_HOST = 'https://api.open-meteo.com/v1/forecast';

  function price(o) {
    if (o === null || o === undefined || !odds.isValidAmericanOdds(o)) return '<span class="muted">—</span>';
    return term(o < 0 ? 'minus-odds' : 'plus-odds', odds.formatOdds(o), 'num odds') + ' ' +
      term('break-even', odds.formatPct(odds.breakEven(o)), 'num be');
  }
  function signed(n) { return n > 0 ? '+' + n : n < 0 ? odds.formatOdds(n).replace(/\d.*$/, '') + Math.abs(n) : 'PK'; }

  // nflverse spread_line = points the HOME team is favored by (negative = away favored).
  function spreadRows(g) {
    if (g.spread === null || g.spread === undefined) return '<p class="small muted">Spread not posted yet.</p>';
    var homeLine = -g.spread, awayLine = g.spread;
    return '<div class="bet-row"><span class="bet-team">' + esc(g.awayName) + ' <span class="num">' + signed(awayLine) + '</span></span><span>' + price(g.awaySpreadOdds) + '</span></div>' +
      '<div class="bet-row"><span class="bet-team">' + esc(g.homeName) + ' <span class="num">' + signed(homeLine) + '</span></span><span>' + price(g.homeSpreadOdds) + '</span></div>';
  }
  function totalRows(g) {
    if (g.total === null || g.total === undefined) return '<p class="small muted">Total not posted yet.</p>';
    return '<div class="bet-row"><span class="bet-team">Over <span class="num">' + g.total + '</span></span><span>' + price(g.overOdds) + '</span></div>' +
      '<div class="bet-row"><span class="bet-team">Under <span class="num">' + g.total + '</span></span><span>' + price(g.underOdds) + '</span></div>';
  }
  function mlRows(g) {
    if (!g.awayML || !g.homeML) return '<p class="small muted">Moneyline not posted yet.</p>';
    var fav = g.awayML < g.homeML ? 'away' : 'home';
    function tag(side) { return side === fav ? ' <span class="small">(' + term('favorite', 'favorite') + ')</span>' : ' <span class="small">(' + term('underdog', 'underdog') + ')</span>'; }
    return '<div class="bet-row"><span class="bet-team">' + esc(g.awayName) + tag('away') + '</span><span>' + price(g.awayML) + '</span></div>' +
      '<div class="bet-row"><span class="bet-team">' + esc(g.homeName) + tag('home') + '</span><span>' + price(g.homeML) + '</span></div>';
  }

  function whenText(iso) {
    var d = new Date(iso);
    return d.toLocaleString(undefined, { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
  }
  function isIndoors(g) { return g.roof === 'dome' || g.roof === 'closed'; }

  function gameCard(g) {
    var h = '<article class="card game-card" data-game="' + esc(g.id) + '">';
    h += '<div class="card-top"><span class="small">' + esc(whenText(g.kickoff)) + (g.divisional ? ' · <span class="chip chip-look">Rivals</span>' : '') + '</span></div>';
    h += '<h2 class="game-title">' + esc(g.awayName) + ' <span class="muted">@</span> ' + esc(g.homeName) + '</h2>';
    if (g.awayQB || g.homeQB) h += '<p class="small">Starting ' + term('qb', 'QBs') + ': ' + esc(g.awayQB || '?') + ' · ' + esc(g.homeQB || '?') + '</p>';
    if (g.final) {
      h += '<p class="final num">Final: ' + esc(g.awayName) + ' ' + g.final.away + ', ' + esc(g.homeName) + ' ' + g.final.home + '</p>';
    }
    h += '<div class="weather" data-weather="' + esc(g.id) + '">' + (isIndoors(g) ? '<span class="small">Indoors (' + esc(g.stadium || 'dome') + '), so weather doesn\'t matter.</span>' : '<span class="small muted">Loading the stadium forecast…</span>') + '</div>';
    h += '<h3 class="eyebrow">' + term('spread', 'Spread') + '</h3>' + spreadRows(g);
    h += '<h3 class="eyebrow">' + term('total', 'Total (over/under)') + '</h3>' + totalRows(g);
    h += '<h3 class="eyebrow">' + term('moneyline', 'Moneyline') + '</h3>' + mlRows(g);
    h += '</article>';
    return h;
  }

  function renderGames(data) {
    var h = '<p class="small">' + term('consensus', 'Consensus lines') + ' from free public data, not BetMGM. Blue % = how often that side must win to ' + term('break-even', 'break even') + '.</p>';
    var day = '';
    data.upcoming.forEach(function (g) {
      var d = new Date(g.kickoff).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });
      if (d !== day) { day = d; h += '<h2 class="day-head">' + esc(d) + '</h2>'; }
      h += gameCard(g);
    });
    h += '<h2 class="day-head">Last week\'s finals</h2>';
    h += '<ul class="finals">' + data.lastweek.slice().reverse().map(function (g) {
      return '<li><span>' + esc(g.awayName) + ' <span class="num">' + g.final.away + '</span> @ ' + esc(g.homeName) + ' <span class="num">' + g.final.home + '</span></span></li>';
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
  function weatherHtml(w, fetchedAt, roof) {
    var d = describeWeather(w);
    var h = '<span class="small">' + term('weather', 'Kickoff forecast') + ': <strong>' + esc(d.text) + '</strong>' + (roof === 'unknown' ? ' (retractable roof: may be closed)' : '') + '</span>';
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
  function loadWeather(data, doc) {
    if (typeof fetch !== 'function') return;
    data.upcoming.forEach(function (g) {
      var el = doc.querySelector('[data-weather="' + g.id + '"]');
      if (!el || isIndoors(g) || g.lat === undefined || g.lat === null) return;
      var days = (new Date(g.kickoff).getTime() - Date.now()) / 86400000;
      if (days > 15) { el.innerHTML = '<span class="small muted">The forecast appears about 2 weeks before kickoff.</span>'; return; }
      if (days < -0.25) { el.innerHTML = ''; return; }
      fetch(weatherUrl(g)).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).then(function (json) {
        var w = pickHour(json, g.kickoff);
        el.innerHTML = w ? weatherHtml(w, new Date(), g.roof) : '<span class="small muted">Forecast not available yet. It will refresh automatically.</span>';
      }).catch(function () { el.innerHTML = '<span class="small muted">Live forecast couldn\'t load here (no internet, or a preview that blocks it). It loads by itself when the app is opened in a regular browser, and keeps retrying every 30 minutes.</span>'; });
    });
  }
  function startWeather(data, doc) {
    loadWeather(data, doc);
    setInterval(function () { loadWeather(data, doc); }, 30 * 60 * 1000); // refresh every 30 minutes
  }

  return { renderGames: renderGames, gameCard: gameCard, describeWeather: describeWeather, pickHour: pickHour, weatherUrl: weatherUrl, startWeather: startWeather, WEATHER_HOST: WEATHER_HOST };
});

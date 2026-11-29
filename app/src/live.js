// Live score + weather during games. Claude writes them into the published app's shared database
// (collection "live", one document per game id, e.g. 2026_12_DEN_PIT); the app only displays them.
// No database (downloaded file, signed out, older viewer): nothing new shows and everything else works.
// Public site (no database): the free ESPN scoreboard (no key) instead, every 30 s around games, else every 10 min.
// Values from the database or ESPN are untrusted: they go on screen with textContent only.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./teams.js'));
  else { root.BL = root.BL || {}; root.BL.live = factory(root.BL.teams); }
})(this, function (teams) {
  'use strict';
  var STALE_MIN = 20;
  var STATUS = { pre: 'NOT STARTED', live: 'LIVE', half: 'HALF', final: 'FINAL' };
  var ESPN_URL = 'https://site.api.espn.com/apis/site/v2/sports/football/nfl/scoreboard';
  var FAST_MS = 30 * 1000, SLOW_MS = 10 * 60 * 1000;
  // ESPN team codes that differ from ours (nflverse). Everything else is the same.
  var ESPN_TEAM = { WSH: 'WAS', LAR: 'LA', JAC: 'JAX', LVR: 'LV' };

  // ---- Pure helpers (unit tested) ----
  function num(x) { return typeof x === 'number' && isFinite(x) ? x : null; }
  function str(x) { return typeof x === 'string' ? x.trim() : ''; }
  function safeUrl(u) { return typeof u === 'string' && /^https:\/\/[^\s]+$/i.test(u) ? u : null; }
  function minutesSince(iso, now) {
    var t = typeof iso === 'string' ? Date.parse(iso) : NaN;
    return isNaN(t) ? null : Math.max(0, Math.floor((now - t) / 60000));
  }
  function agoText(iso, now) {
    var m = minutesSince(iso, now);
    if (m === null) return '';
    if (m < 1) return 'just now';
    if (m < 60) return m + ' min ago';
    var h = Math.floor(m / 60);
    return h < 24 ? h + ' hr ago' : Math.floor(h / 24) + ' day' + (h >= 48 ? 's' : '') + ' ago';
  }
  function isStale(doc, now) {
    if (!doc || (doc.status !== 'live' && doc.status !== 'half')) return false;
    var m = minutesSince(doc.updated_at, now);
    return m === null || m > STALE_MIN;
  }
  // "42°F · light rain (65%) · wind 14 mph, gusts 28"
  function weatherSentence(w) {
    if (!w || typeof w !== 'object') return '';
    var bits = [], t = num(w.temp_f), wind = num(w.wind_mph), gust = num(w.gust_mph), rain = num(w.rain_chance_pct), s = str(w.summary);
    if (t !== null) bits.push(Math.round(t) + '°F');
    if (s) { s = s.charAt(0).toLowerCase() + s.slice(1); bits.push(rain !== null ? s + ' (' + Math.round(rain) + '%)' : s); }
    else if (rain !== null) bits.push('rain chance ' + Math.round(rain) + '%');
    if (wind !== null) bits.push('wind ' + Math.round(wind) + ' mph' + (gust !== null && gust > wind ? ', gusts ' + Math.round(gust) : ''));
    else if (gust !== null) bits.push('gusts ' + Math.round(gust) + ' mph');
    return bits.join(' · ');
  }
  // Same plain-words warnings (and rose colour) as the Open-Meteo forecast in games.js. Indoors: weather doesn't matter.
  function badWeatherNotes(w, indoors) {
    if (!w || typeof w !== 'object' || indoors) return [];
    var notes = [], t = num(w.temp_f), wind = num(w.wind_mph), gust = num(w.gust_mph), rain = num(w.rain_chance_pct);
    if ((wind !== null && wind >= 15) || (gust !== null && gust >= 25)) notes.push('Strong wind usually hurts passing and long kicks.');
    if (rain !== null && rain >= 60) notes.push('Rain makes the ball slippery: more running, fewer big passing plays.');
    if (t !== null && t <= 32) notes.push('Freezing cold usually means lower scoring.');
    return notes;
  }
  function isBadWeather(w, indoors) { return badWeatherNotes(w, indoors).length > 0; }
  function clean(raw) {
    if (!raw || typeof raw !== 'object') return null;
    var status = str(raw.status).toLowerCase();
    return {
      status: STATUS[status] ? status : '', away_score: num(raw.away_score), home_score: num(raw.home_score),
      period: str(raw.period), clock: str(raw.clock), updated_at: raw.updated_at,
      score_source: str(raw.score_source), score_source_url: safeUrl(raw.score_source_url),
      weather: raw.weather && typeof raw.weather === 'object' ? raw.weather : null,
      feed: raw.feed === 'espn' ? 'espn' : '',
    };
  }

  // ---- ESPN scoreboard (public site). Never throws; anything odd is skipped. ----
  function espnTeam(a) { var c = str(a).toUpperCase(); return ESPN_TEAM[c] || c; }
  function quarter(n) { return n >= 5 ? (n === 5 ? 'OT' : (n - 4) + 'OT') : 'Q' + n; }
  function scoreOf(x) {
    if (x && typeof x === 'object') x = x.value;
    if (typeof x === 'string' && x.trim() !== '') x = Number(x);
    return num(x);
  }
  // One ESPN event -> the same shape as a database "live" doc.
  function espnDoc(ev, comp, away, home, fetchedAt) {
    var st = (comp.status && typeof comp.status === 'object' ? comp.status : ev.status) || {};
    var type = st.type && typeof st.type === 'object' ? st.type : {};
    var state = str(type.state).toLowerCase(), detail = str(type.shortDetail), name = str(type.name), n = num(st.period);
    var d = { feed: 'espn', updated_at: fetchedAt, score_source: 'ESPN', status: '', away_score: null, home_score: null, period: '', clock: '' };
    if (state === 'pre') { d.status = 'pre'; return d; }
    if (state !== 'in' && state !== 'post') return null;
    d.away_score = scoreOf(away.score); d.home_score = scoreOf(home.score);
    if (state === 'post') { d.status = 'final'; d.period = /OT/i.test(detail) ? 'Final/OT' : 'Final'; return d; }
    if (/half/i.test(detail) || name === 'STATUS_HALFTIME') { d.status = 'half'; d.period = 'Halftime'; return d; }
    d.status = 'live';
    if (/^end of/i.test(detail) || name === 'STATUS_END_PERIOD') { d.period = n ? 'End of ' + quarter(n) : detail; return d; }
    d.period = n ? quarter(n) : detail;
    var c = str(st.displayClock);
    if (n && c) d.clock = c + ' left';
    return d;
  }
  // { game id: doc } for the app's games found in the scoreboard JSON.
  function mapScoreboard(json, games, fetchedAt) {
    var out = {};
    if (!json || typeof json !== 'object' || !Array.isArray(json.events) || !Array.isArray(games)) return out;
    var top = { year: num(json.season && json.season.year), type: num(json.season && json.season.type), week: num(json.week && json.week.number) };
    var byId = {};
    games.forEach(function (g) { byId[g.id] = g; });
    json.events.forEach(function (ev) {
      try {
        var comp = ev && Array.isArray(ev.competitions) ? ev.competitions[0] : null;
        if (!comp || !Array.isArray(comp.competitors)) return;
        var away = null, home = null;
        comp.competitors.forEach(function (c) {
          var side = c && typeof c === 'object' ? str(c.homeAway).toLowerCase() : '';
          if (side === 'home') home = c; else if (side === 'away') away = c;
        });
        if (!away || !home) return;
        var a = espnTeam(away.team && away.team.abbreviation), h = espnTeam(home.team && home.team.abbreviation);
        var year = num(ev.season && ev.season.year) || top.year, type = num(ev.season && ev.season.type) || top.type, week = num(ev.week && ev.week.number) || top.week;
        var g = year && week && type !== 3 ? byId[year + '_' + (week < 10 ? '0' : '') + week + '_' + a + '_' + h] : null;
        if (!g) { // no week (or playoffs): same teams, same season, only if there is exactly one such game
          var same = games.filter(function (x) { return x.away === a && x.home === h && (!year || String(x.id).indexOf(year + '_') === 0); });
          g = same.length === 1 ? same[0] : null;
        }
        if (!g) return;
        var d = espnDoc(ev, comp, away, home, fetchedAt);
        if (d) out[g.id] = d;
      } catch (e) { /* skip this event */ }
    });
    return out;
  }
  // 30 s while any game is between 30 min before kickoff and 4 h 30 after it, otherwise 10 min.
  function pollDelay(games, now) {
    return (games || []).some(function (g) {
      var k = Date.parse(g.kickoff);
      return !isNaN(k) && now >= k - 30 * 60000 && now <= k + 270 * 60000;
    }) ? FAST_MS : SLOW_MS;
  }
  // Runs run() now, then again after delay() each time it finishes. Stops while the tab is hidden; runs at once when shown.
  function makePoller(run, delay, doc, timers) {
    timers = timers || { set: function (f, ms) { return setTimeout(f, ms); }, clear: function (t) { clearTimeout(t); } };
    var t = null, busy = false;
    function schedule() { if (t !== null || doc.hidden) return; t = timers.set(tick, delay()); }
    function tick() {
      t = null;
      if (doc.hidden || busy) return;
      busy = true;
      var p;
      try { p = Promise.resolve(run()); } catch (e) { p = Promise.resolve(); }
      p.catch(function () {}).then(function () { busy = false; schedule(); });
    }
    doc.addEventListener('visibilitychange', function () {
      if (doc.hidden) { if (t !== null) { timers.clear(t); t = null; } } else if (t === null && !busy) tick();
    });
    tick();
  }

  // ---- DOM ----
  function el(doc, tag, cls, text) {
    var e = doc.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined && text !== null) e.textContent = String(text);
    return e;
  }
  function sourceLink(doc, name, url) {
    var label = name || 'source';
    if (!url) return name ? el(doc, 'span', '', label) : null;
    var a = el(doc, 'a', 'live-src', label);
    a.href = url; a.target = '_blank'; a.rel = 'noopener noreferrer';
    return a;
  }
  function scoreText(d, g) {
    if (d.away_score === null && d.home_score === null) return '';
    return g.away + ' ' + (d.away_score === null ? '–' : d.away_score) + ' – ' + (d.home_score === null ? '–' : d.home_score) + ' ' + g.home;
  }
  // Score with team badges: [DEN] 17 – 21 [PIT]. The badges hold the codes as text, so it still reads "DEN 17 – 21 PIT".
  function scoreEl(doc, cls, d, g) {
    var sc = scoreText(d, g), box = el(doc, 'span', cls);
    if (!sc) { box.textContent = g.away + ' @ ' + g.home; return box; }
    var a = teams && teams.badgeEl(doc, g.away, { text: true }), h = teams && teams.badgeEl(doc, g.home, { text: true });
    if (!a || !h) { box.textContent = sc; return box; }
    box.appendChild(a);
    box.appendChild(doc.createTextNode(sc.slice(g.away.length, sc.length - g.home.length)));
    box.appendChild(h);
    return box;
  }
  function periodText(d) { return [d.period, d.clock].filter(Boolean).join(' · '); }

  function buildStrip(doc, d, g, now, opts) {
    opts = opts || {};
    var box = el(doc, 'div', 'live-strip');
    var top = el(doc, 'div', 'live-top');
    if (d.status) top.appendChild(el(doc, 'span', 'live-pill' + (d.status === 'live' ? ' is-live' : ''), STATUS[d.status]));
    var sc = scoreText(d, g);
    if (sc) top.appendChild(scoreEl(doc, 'live-score num', d, g));
    if (top.childNodes.length) box.appendChild(top);
    var p = periodText(d);
    if (p) box.appendChild(el(doc, 'p', d.feed ? 'live-period live-big num' : 'live-period small num', p));
    // Weather and sources are details: they go in the card's "Show me more" (render below).
    var extra = el(doc, 'div', 'live-extra');
    var w = d.weather, ws = weatherSentence(w);
    if (ws) {
      var wl = el(doc, 'p', 'live-wx small');
      wl.appendChild(doc.createTextNode(w.forecast ? 'Forecast: ' : 'Weather now: '));
      wl.appendChild(el(doc, 'strong', '', ws));
      var notes = badWeatherNotes(w, g.indoors);
      if (notes.length) wl.appendChild(el(doc, 'span', 'miss', ' ' + notes.join(' ')));
      extra.appendChild(wl);
    }
    var foot = el(doc, 'p', 'live-foot small muted');
    if (d.feed) foot.appendChild(doc.createTextNode('Live · updates every ' + (opts.fast ? '30s' : '10 min') + ' · source ESPN'));
    else {
      var ago = agoText(d.updated_at, now);
      foot.appendChild(doc.createTextNode('Updated ' + (ago ? ago + ' ' : '') + 'by Claude'));
      var src = sourceLink(doc, d.score_source, d.score_source_url);
      if (src) { foot.appendChild(doc.createTextNode(' · ')); foot.appendChild(src); }
    }
    if (ws && w) {
      var wsrc = sourceLink(doc, str(w.source), safeUrl(w.source_url));
      if (wsrc) { foot.appendChild(doc.createTextNode(' · Weather: ')); foot.appendChild(wsrc); }
    }
    extra.appendChild(foot);
    if (opts.error) box.appendChild(el(doc, 'p', 'live-retry small muted', 'Couldn\'t refresh — retrying'));
    if (isStale(d, now)) box.appendChild(el(doc, 'p', 'live-stale warn', 'May be out of date'));
    return { box: box, extra: extra, hasWeather: !!ws };
  }

  function render(doc, games, docs, now, opts) {
    var playing = [];
    games.forEach(function (g) {
      var card = doc.querySelector('.game-card[data-game="' + g.id + '"]');
      if (!card) return;
      var old = card.querySelector(':scope > .live-strip'), oldX = card.querySelector('.live-extra');
      if (old) old.remove();
      if (oldX) oldX.remove();
      var d = clean(docs[g.id]);
      card.classList.remove('live-wx', 'live-fc');
      if (!d) return;
      var s = buildStrip(doc, d, g, now, opts);
      card.insertBefore(s.box, card.firstChild);
      var more = card.querySelector(':scope > .more');
      if (more) more.insertBefore(s.extra, more.firstChild); else s.box.appendChild(s.extra);
      if (s.hasWeather) card.classList.add(d.weather.forecast ? 'live-fc' : 'live-wx'); // live-fc: the forecast moved into the strip
      if (d.status === 'live' || d.status === 'half') playing.push({ g: g, d: d, card: card });
    });
    var row = doc.getElementById('live-now');
    if (!row) return;
    row.textContent = '';
    row.hidden = playing.length === 0;
    if (!playing.length) return;
    row.appendChild(el(doc, 'h3', 'eyebrow', 'Live now'));
    playing.forEach(function (x) {
      var b = el(doc, 'button', 'live-now-item');
      b.type = 'button';
      b.appendChild(el(doc, 'span', 'live-pill' + (x.d.status === 'live' ? ' is-live' : ''), STATUS[x.d.status]));
      b.appendChild(scoreEl(doc, 'num', x.d, x.g));
      var p = periodText(x.d);
      if (p) b.appendChild(el(doc, 'span', 'small num', p));
      b.addEventListener('click', function () { x.card.scrollIntoView({ behavior: 'smooth', block: 'start' }); });
      row.appendChild(b);
    });
  }

  // Final scores seen so far (database or ESPN), for grading practice tickets. Only status "final" counts.
  var finals = {};
  function noteFinals(doc, docs) {
    var changed = false;
    Object.keys(docs).forEach(function (id) {
      var d = clean(docs[id]);
      if (!d || d.status !== 'final' || d.away_score === null || d.home_score === null) return;
      var f = finals[id];
      if (f && f.away === d.away_score && f.home === d.home_score) return;
      finals[id] = { away: d.away_score, home: d.home_score };
      changed = true;
    });
    if (changed) { try { doc.dispatchEvent(new Event('bl-finals')); } catch (e) { /* older browser */ } }
  }
  function finalScore(id) { return finals[id] ? { away: finals[id].away, home: finals[id].home } : null; }

  // The shared database, asked for once and shared with news.js. Null when there isn't one.
  var dbPromise;
  function getDb() {
    if (dbPromise !== undefined) return dbPromise;
    var p = null;
    try { p = typeof window !== 'undefined' && window.claude && typeof window.claude.use === 'function' ? window.claude.use('db') : null; } catch (e) { p = null; }
    dbPromise = p && typeof p.then === 'function' ? p : null;
    return dbPromise;
  }

  // Subscribes once. Never blocks first paint: the db promise can take up to ~10 s, or resolve null.
  function start(data, doc) {
    var screen = doc.getElementById('games-list');
    if (!screen || !data || !data.upcoming) return;
    var row = el(doc, 'div', 'live-now');
    row.id = 'live-now'; row.hidden = true; row.setAttribute('aria-label', 'Games being played now');
    screen.parentNode.insertBefore(row, screen);
    var games = data.upcoming.map(function (g) {
      return { id: g.id, away: g.away, home: g.home, indoors: g.roof === 'dome' || g.roof === 'closed' };
    });
    var docs = {};
    function draw() { try { render(doc, games, docs, Date.now()); } catch (e) { /* never break the app */ } }
    var p = getDb();
    if (!p) { startPublic(data, doc, games); return; }
    p.then(function (db) {
      if (!db) return;
      db.collection('live').onSnapshot(function (snap) {
        docs = {};
        snap.docs.forEach(function (s) { if (s.exists) docs[s.id] = s.data(); });
        noteFinals(doc, docs);
        draw();
      }, function () { /* terminal error: keep what's shown; "May be out of date" appears by itself */ });
      setInterval(draw, 60 * 1000); // keeps "x min ago" and the out-of-date note current
    }).catch(function () {});
  }

  // Public site: ESPN scores + the Open-Meteo forecast that games.js already fetches (shown in the strip when there's a strip).
  function startPublic(data, doc, games) {
    if (typeof fetch !== 'function' || !games.length) return;
    var timed = data.upcoming.map(function (g) { return { kickoff: g.kickoff }; });
    var docs = {}, failed = false;
    function forecast(id) {
      var gm = typeof window !== 'undefined' && window.BL && window.BL.games;
      var w = gm && gm.latestWeather ? gm.latestWeather(id) : null;
      return w ? { temp_f: w.temp, wind_mph: w.wind, gust_mph: w.gust, rain_chance_pct: w.rainChance, source: 'Open-Meteo', forecast: true } : null;
    }
    function draw() {
      try {
        var merged = {};
        Object.keys(docs).forEach(function (id) {
          merged[id] = docs[id].weather ? docs[id] : Object.assign({}, docs[id], { weather: forecast(id) });
        });
        render(doc, games, merged, Date.now(), { fast: pollDelay(timed, Date.now()) === FAST_MS, error: failed });
      } catch (e) { /* never break the app */ }
    }
    function run() {
      return fetch(ESPN_URL, { cache: 'no-store' }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).then(function (json) {
        var fresh = mapScoreboard(json, games, new Date().toISOString());
        Object.keys(fresh).forEach(function (id) { docs[id] = fresh[id]; }); // games missing from this answer keep their last values
        noteFinals(doc, docs);
        failed = false; draw();
      }).catch(function () { failed = true; draw(); });
    }
    makePoller(run, function () { return pollDelay(timed, Date.now()); }, doc);
    doc.addEventListener('bl-weather', draw);
    setInterval(draw, 60 * 1000);
  }

  return { start: start, finalScore: finalScore, noteFinals: noteFinals, ESPN_URL: ESPN_URL, mapScoreboard: mapScoreboard, espnTeam: espnTeam, pollDelay: pollDelay, makePoller: makePoller, FAST_MS: FAST_MS, SLOW_MS: SLOW_MS, getDb: getDb, weatherSentence: weatherSentence, agoText: agoText, isStale: isStale, isBadWeather: isBadWeather, badWeatherNotes: badWeatherNotes, safeUrl: safeUrl, STALE_MIN: STALE_MIN };
});

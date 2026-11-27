// Live score + weather during games. Claude writes them into the published app's shared database
// (collection "live", one document per game id, e.g. 2026_12_DEN_PIT); the app only displays them.
// No database (downloaded file, signed out, older viewer): nothing new shows and everything else works.
// Values from the database are untrusted: they go on screen with textContent only.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else { root.BL = root.BL || {}; root.BL.live = factory(); }
})(this, function () {
  'use strict';
  var STALE_MIN = 20;
  var STATUS = { pre: 'NOT STARTED', live: 'LIVE', half: 'HALF', final: 'FINAL' };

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
    };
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
  function periodText(d) { return [d.period, d.clock].filter(Boolean).join(' · '); }

  function buildStrip(doc, d, g, now) {
    var box = el(doc, 'div', 'live-strip');
    var top = el(doc, 'div', 'live-top');
    if (d.status) top.appendChild(el(doc, 'span', 'live-pill' + (d.status === 'live' ? ' is-live' : ''), STATUS[d.status]));
    var sc = scoreText(d, g);
    if (sc) top.appendChild(el(doc, 'span', 'live-score num', sc));
    if (top.childNodes.length) box.appendChild(top);
    var p = periodText(d);
    if (p) box.appendChild(el(doc, 'p', 'live-period small num', p));
    var w = d.weather, ws = weatherSentence(w);
    if (ws) {
      var wl = el(doc, 'p', 'live-wx small');
      wl.appendChild(doc.createTextNode('Weather now: '));
      wl.appendChild(el(doc, 'strong', '', ws));
      var notes = badWeatherNotes(w, g.indoors);
      if (notes.length) wl.appendChild(el(doc, 'span', 'miss', ' ' + notes.join(' ')));
      box.appendChild(wl);
    }
    var foot = el(doc, 'p', 'live-foot small muted');
    var ago = agoText(d.updated_at, now);
    foot.appendChild(doc.createTextNode('Updated ' + (ago ? ago + ' ' : '') + 'by Claude'));
    var src = sourceLink(doc, d.score_source, d.score_source_url);
    if (src) { foot.appendChild(doc.createTextNode(' · ')); foot.appendChild(src); }
    if (ws && w) {
      var wsrc = sourceLink(doc, str(w.source), safeUrl(w.source_url));
      if (wsrc) { foot.appendChild(doc.createTextNode(' · Weather: ')); foot.appendChild(wsrc); }
    }
    box.appendChild(foot);
    if (isStale(d, now)) box.appendChild(el(doc, 'p', 'live-stale warn', 'May be out of date'));
    return { box: box, hasWeather: !!ws };
  }

  function render(doc, games, docs, now) {
    var playing = [];
    games.forEach(function (g) {
      var card = doc.querySelector('.game-card[data-game="' + g.id + '"]');
      if (!card) return;
      var old = card.querySelector(':scope > .live-strip');
      if (old) old.remove();
      var d = clean(docs[g.id]);
      card.classList.remove('live-wx');
      if (!d) return;
      var s = buildStrip(doc, d, g, now);
      card.insertBefore(s.box, card.firstChild);
      if (s.hasWeather) card.classList.add('live-wx');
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
      b.appendChild(el(doc, 'span', 'num', scoreText(x.d, x.g) || (x.g.away + ' @ ' + x.g.home)));
      var p = periodText(x.d);
      if (p) b.appendChild(el(doc, 'span', 'small num', p));
      b.addEventListener('click', function () { x.card.scrollIntoView({ behavior: 'smooth', block: 'start' }); });
      row.appendChild(b);
    });
  }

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
    if (!p) return;
    p.then(function (db) {
      if (!db) return;
      db.collection('live').onSnapshot(function (snap) {
        docs = {};
        snap.docs.forEach(function (s) { if (s.exists) docs[s.id] = s.data(); });
        draw();
      }, function () { /* terminal error: keep what's shown; "May be out of date" appears by itself */ });
      setInterval(draw, 60 * 1000); // keeps "x min ago" and the out-of-date note current
    }).catch(function () {});
  }

  return { start: start, getDb: getDb, weatherSentence: weatherSentence, agoText: agoText, isStale: isStale, isBadWeather: isBadWeather, badWeatherNotes: badWeatherNotes, safeUrl: safeUrl, STALE_MIN: STALE_MIN };
});

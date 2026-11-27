// NFL news and which teams it affects. Claude writes stories into the published app's shared database
// (collection "news", one document per story, id = short slug); the app only displays them.
// No database (public site, downloaded file): reads ./news.json from the same site every 10 min; if there is none, News stays hidden.
// Values from the database are untrusted: they go on screen with textContent only, links only if they are https links.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./live.js'), require('./render.js'));
  else { root.BL = root.BL || {}; root.BL.news = factory(root.BL.live, root.BL.render); }
})(this, function (live, view) {
  'use strict';
  var CATEGORIES = { injury: 'Injury', qb: 'QB', trade: 'Trade', coaching: 'Coaching', suspension: 'Suspension', weather: 'Weather', other: 'Other' };
  var ROSE = { injury: 1, suspension: 1 }, BLUE = { qb: 1, coaching: 1, trade: 1 };
  var NEWS_URL = './news.json'; // same site only

  // ---- Pure helpers (unit tested) ----
  function str(x) { return typeof x === 'string' ? x.trim() : ''; }
  function time(iso) { var t = typeof iso === 'string' ? Date.parse(iso) : NaN; return isNaN(t) ? null : t; }
  function teamCode(x) { var c = str(x).toUpperCase(); return /^[A-Z]{2,3}$/.test(c) ? c : ''; }

  function clean(raw, id) {
    if (!raw || typeof raw !== 'object') return null;
    var cat = str(raw.category).toLowerCase(), seen = {};
    var teams = (Array.isArray(raw.teams) ? raw.teams : []).map(function (t) {
      return t && typeof t === 'object' ? { code: teamCode(t.code), effect: str(t.effect) } : null;
    }).filter(function (t) { if (!t || !t.code || seen[t.code]) return false; seen[t.code] = 1; return true; });
    var s = { id: String(id || ''), headline: str(raw.headline), summary: str(raw.summary), category: cat ? (CATEGORIES[cat] ? cat : 'other') : '',
      teams: teams, published_at: raw.published_at, updated_at: raw.updated_at, source: str(raw.source), source_url: live.safeUrl(raw.source_url),
      rank: typeof raw.rank === 'number' && isFinite(raw.rank) ? raw.rank : null };
    return s.headline || s.summary || teams.length ? s : null;
  }
  // Most important first (rank 1), stories without a rank after; ties: newest published first.
  function sortStories(list) {
    return list.slice().sort(function (a, b) {
      var ra = a.rank === null ? Infinity : a.rank, rb = b.rank === null ? Infinity : b.rank;
      if (ra !== rb) return ra < rb ? -1 : 1;
      return (time(b.published_at) || 0) - (time(a.published_at) || 0);
    });
  }
  function mentions(s, codes) { return s.teams.some(function (t) { return codes.indexOf(t.code) >= 0; }); }
  // codes: [] or null = all stories.
  function filterStories(list, codes) { return codes && codes.length ? list.filter(function (s) { return mentions(s, codes); }) : list.slice(); }
  // Team codes that appear in any story, A–Z.
  function teamChips(list) {
    var seen = {};
    list.forEach(function (s) { s.teams.forEach(function (t) { seen[t.code] = 1; }); });
    return Object.keys(seen).sort();
  }
  function countForGame(list, away, home) { return filterStories(list, [away, home]).length; }
  function newestUpdated(list) {
    var best = null, bestT = -Infinity;
    list.forEach(function (s) { var t = time(s.updated_at); if (t !== null && t > bestT) { bestT = t; best = s.updated_at; } });
    return best;
  }
  // news.json: an array of story objects (same fields as the database docs, plus an optional id). Null if it isn't one.
  function fromJson(arr) {
    if (!Array.isArray(arr)) return null;
    return arr.map(function (raw, i) { return clean(raw, raw && typeof raw === 'object' && raw.id ? raw.id : 'story-' + (i + 1)); }).filter(Boolean);
  }
  function gameLinkText(n, away, home) { return n + ' news item' + (n === 1 ? '' : 's') + ' for ' + away + ' / ' + home; }

  // ---- DOM ----
  function el(doc, tag, cls, text) {
    var e = doc.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined && text !== null) e.textContent = String(text);
    return e;
  }
  function pillClass(cat) { return 'news-cat' + (ROSE[cat] ? ' is-rose' : BLUE[cat] ? ' is-blue' : ''); }

  function storyCard(doc, s, now) {
    var card = el(doc, 'article', 'card news-card');
    if (s.category) card.appendChild(el(doc, 'span', pillClass(s.category), CATEGORIES[s.category]));
    if (s.headline) card.appendChild(el(doc, 'h3', 'news-head', s.headline));
    if (s.summary) card.appendChild(el(doc, 'p', 'news-sum', s.summary));
    if (s.teams.length) {
      card.appendChild(el(doc, 'p', 'news-who small', 'Who it affects:'));
      var ul = el(doc, 'ul', 'news-teams');
      s.teams.forEach(function (t) {
        var li = el(doc, 'li');
        li.appendChild(el(doc, 'span', 'num news-code', t.code));
        if (t.effect) li.appendChild(el(doc, 'span', '', t.effect));
        ul.appendChild(li);
      });
      card.appendChild(ul);
    }
    var bits = [], ago = live.agoText(s.published_at, now);
    var foot = el(doc, 'p', 'news-foot small muted');
    if (ago) bits.push(doc.createTextNode('Published ' + ago));
    if (s.source_url) {
      var a = el(doc, 'a', '', s.source || 'source');
      a.href = s.source_url; a.target = '_blank'; a.rel = 'noopener noreferrer';
      bits.push(a);
    } else if (s.source) bits.push(doc.createTextNode(s.source));
    bits.forEach(function (b, i) { if (i) foot.appendChild(doc.createTextNode(' · ')); foot.appendChild(b); });
    if (bits.length) card.appendChild(foot);
    return card;
  }

  function render(doc, state, now) {
    var body = doc.getElementById('news-body');
    if (!body) return;
    var stories = state.stories;
    body.textContent = '';
    var upd = newestUpdated(stories), ago = upd ? live.agoText(upd, now) : '';
    body.appendChild(el(doc, 'p', 'small muted news-updated', 'Updated by Claude' + (ago ? ' · ' + ago : '')));
    var chips = teamChips(stories);
    state.filter = state.filter.filter(function (c) { return chips.indexOf(c) >= 0; });
    if (chips.length) {
      var row = el(doc, 'div', 'news-chips');
      row.setAttribute('role', 'group'); row.setAttribute('aria-label', 'Filter news by team');
      ['ALL'].concat(chips).forEach(function (c) {
        var b = el(doc, 'button', 'news-chip' + (c === 'ALL' ? '' : ' num'), c === 'ALL' ? 'All' : c);
        b.type = 'button';
        var on = c === 'ALL' ? state.filter.length === 0 : state.filter.indexOf(c) >= 0;
        b.setAttribute('aria-pressed', String(on));
        b.addEventListener('click', function () { state.filter = c === 'ALL' ? [] : [c]; render(doc, state, Date.now()); });
        row.appendChild(b);
      });
      body.appendChild(row);
    }
    var shown = sortStories(filterStories(stories, state.filter));
    if (!stories.length) body.appendChild(el(doc, 'p', 'muted news-empty', 'No news loaded yet. Claude refreshes this during the day.'));
    shown.forEach(function (s) { body.appendChild(storyCard(doc, s, now)); });
    var honest = el(doc, 'div', 'learn news-honest');
    honest.setAttribute('role', 'note');
    honest.appendChild(el(doc, 'p', 'learn-label', '\uD83E\uDDE0 Learning moment'));
    var p = el(doc, 'p');
    p.innerHTML = 'News is for learning. It\'s already in the ' + view.term('line', 'betting lines') + ' by the time you read it.'; // fixed text, no db values
    honest.appendChild(p);
    body.appendChild(honest);
  }

  // "N news items for DEN / PIT" on each game card that has news.
  function renderGameLinks(doc, state, games) {
    games.forEach(function (g) {
      var card = doc.querySelector('.game-card[data-game="' + g.id + '"]');
      if (!card) return;
      var old = card.querySelector(':scope > .news-link');
      if (old) old.remove();
      var n = countForGame(state.stories, g.away, g.home);
      if (!n) return;
      var b = el(doc, 'button', 'news-link', gameLinkText(n, g.away, g.home));
      b.type = 'button';
      b.addEventListener('click', function () {
        state.filter = [g.away, g.home];
        render(doc, state, Date.now());
        var seg = doc.querySelector('.seg[data-tab="news"]');
        if (seg) seg.click();
      });
      var title = card.querySelector(':scope > .game-title');
      card.insertBefore(b, title ? title.nextSibling : null);
    });
  }

  // Subscribes once. Never blocks first paint.
  function start(data, doc) {
    if (!doc.getElementById('news-body') || !live || !live.getDb) return;
    var p = live.getDb();
    var games = data && data.upcoming ? data.upcoming.map(function (g) { return { id: g.id, away: g.away, home: g.home }; }) : [];
    var state = { stories: [], filter: [] };
    function draw() { try { render(doc, state, Date.now()); renderGameLinks(doc, state, games); } catch (e) { /* never break the app */ } }
    if (!p) { startPublic(doc, state, draw); return; }
    p.then(function (db) {
      if (!db) return;
      var seg = doc.querySelector('.seg[data-tab="news"]');
      if (seg) seg.hidden = false;
      draw();
      db.collection('news').onSnapshot(function (snap) {
        var list = [];
        snap.docs.forEach(function (s) { if (s.exists) { var c = clean(s.data(), s.id); if (c) list.push(c); } });
        state.stories = list;
        draw();
      }, function () { /* terminal error: keep what's shown */ });
      setInterval(draw, 60 * 1000); // keeps "x min ago" current
    }).catch(function () {});
  }

  function startPublic(doc, state, draw) {
    if (typeof fetch !== 'function') return;
    var seg = doc.querySelector('.seg[data-tab="news"]');
    function hide() {
      state.stories = [];
      draw();
      if (!seg || seg.hidden) return;
      if (seg.getAttribute('aria-current') === 'page') { var games = doc.querySelector('.seg[data-tab="games"]'); if (games) games.click(); }
      seg.hidden = true;
    }
    function load() {
      fetch(NEWS_URL, { cache: 'no-store' }).then(function (r) {
        if (r.status === 404) { hide(); return; }
        if (!r.ok) return; // keep what's shown
        return r.json().then(function (json) {
          var list = fromJson(json);
          if (!list) return;
          state.stories = list;
          if (seg) seg.hidden = false;
          draw();
        });
      }).catch(function () { /* offline or opened as a file: keep what's shown */ });
    }
    load();
    setInterval(load, 10 * 60 * 1000);
    setInterval(function () { if (seg && !seg.hidden) draw(); }, 60 * 1000); // keeps "x min ago" current
  }

  return { start: start, clean: clean, fromJson: fromJson, NEWS_URL: NEWS_URL, sortStories: sortStories, filterStories: filterStories, teamChips: teamChips,
    countForGame: countForGame, newestUpdated: newestUpdated, gameLinkText: gameLinkText, CATEGORIES: CATEGORIES };
});

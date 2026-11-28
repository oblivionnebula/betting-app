// NFL news and which teams it affects. Claude writes stories into the published app's shared database
// (collection "news", one document per story, id = short slug); the app only displays them.
// No database (public site, downloaded file): reads ./news.json from the same site every 10 min; if there is none, News stays hidden.
// Values from the database are untrusted: they go on screen with textContent only, links only if they are https links.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./live.js'), require('./render.js'), require('./teams.js'));
  else { root.BL = root.BL || {}; root.BL.news = factory(root.BL.live, root.BL.render, root.BL.teams); }
})(this, function (live, view, teams) {
  'use strict';
  var CATEGORIES = { injury: 'Injury', qb: 'QB', trade: 'Trade', coaching: 'Coaching', suspension: 'Suspension', weather: 'Weather', other: 'Other' };
  var ROSE = { injury: 1, suspension: 1 }, BLUE = { qb: 1, coaching: 1, trade: 1 };
  var NEWS_URL = './news.json'; // same site only
  var MAX_SHOWN = 8; // News tab: at most this many stories, big ones first
  var MAX_BULLETS = 6;

  // ---- Pure helpers (unit tested) ----
  function str(x) { return typeof x === 'string' ? x.trim() : ''; }
  function time(iso) { var t = typeof iso === 'string' ? Date.parse(iso) : NaN; return isNaN(t) ? null : t; }
  function teamCode(x) { var c = str(x).toUpperCase(); return /^[A-Z]{2,3}$/.test(c) ? c : ''; }
  function bullets(x) { return (Array.isArray(x) ? x : []).map(str).filter(Boolean).slice(0, MAX_BULLETS); }

  function clean(raw, id) {
    if (!raw || typeof raw !== 'object') return null;
    var cat = str(raw.category).toLowerCase(), seen = {};
    var teams = (Array.isArray(raw.teams) ? raw.teams : []).map(function (t) {
      return t && typeof t === 'object' ? { code: teamCode(t.code), effect: str(t.effect) } : null;
    }).filter(function (t) { if (!t || !t.code || seen[t.code]) return false; seen[t.code] = 1; return true; });
    var s = { id: String(id || ''), headline: str(raw.headline), summary: str(raw.summary), category: cat ? (CATEGORIES[cat] ? cat : 'other') : '',
      teams: teams, published_at: raw.published_at, updated_at: raw.updated_at, source: str(raw.source), source_url: live.safeUrl(raw.source_url),
      rank: typeof raw.rank === 'number' && isFinite(raw.rank) ? raw.rank : null,
      // v2 (bullets for beginners): who, what happened, what it means for your slip, big or medium.
      who: str(raw.who), what: bullets(raw.what), slip_impact: bullets(raw.slip_impact), importance: str(raw.importance).toLowerCase() === 'big' ? 'big' : str(raw.importance).toLowerCase() === 'medium' ? 'medium' : '' };
    return s.headline || s.summary || teams.length || isV2(s) ? s : null;
  }
  // v2 card when any of the new fields came in; otherwise the old card with the summary paragraph.
  function isV2(s) { return !!(s && (s.who || (s.what && s.what.length) || (s.slip_impact && s.slip_impact.length))); }
  // Big stories first, then most important (rank 1), stories without a rank after; ties: newest published first.
  function sortStories(list) {
    return list.slice().sort(function (a, b) {
      var ba = a.importance === 'big' ? 0 : 1, bb = b.importance === 'big' ? 0 : 1;
      if (ba !== bb) return ba - bb;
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
  // Stories that list either team of a game, most important first (Our Picks).
  function forGame(list, away, home) { return sortStories(filterStories(list, [away, home])); }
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
  // A team code as a team-color badge (the code stays as the text). Falls back to plain text.
  function codeBadge(doc, code, cls) { return teams.badgeEl(doc, code, { text: true }) || el(doc, 'b', cls || 'num', code); }
  // "Mason Rudolph" (a name) gets an initials avatar in his team's colors; "Their starting QB" doesn't.
  function looksLikeName(x) { return /^[A-Z][A-Za-z.'-]*( [A-Z][A-Za-z.'-]*){1,3}$/.test(x); }
  function pillClass(cat) { return 'news-cat' + (ROSE[cat] ? ' is-rose' : BLUE[cat] ? ' is-blue' : ''); }

  function bulletList(doc, items, cls) {
    var ul = el(doc, 'ul', cls);
    items.forEach(function (t) { ul.appendChild(el(doc, 'li', '', t)); });
    return ul;
  }
  function footer(doc, s, now, prefix) {
    var bits = [], ago = live.agoText(s.published_at, now);
    var foot = el(doc, 'p', 'news-foot small muted');
    if (s.source_url) {
      var a = el(doc, 'a', '', s.source || 'source');
      a.href = s.source_url; a.target = '_blank'; a.rel = 'noopener noreferrer';
      bits.push(a);
    } else if (s.source) bits.push(doc.createTextNode(s.source));
    if (ago) bits.push(doc.createTextNode(prefix + ago));
    bits.forEach(function (b, i) { if (i) foot.appendChild(doc.createTextNode(' · ')); foot.appendChild(b); });
    return bits.length ? foot : null;
  }
  function slipBox(doc, items) {
    var box = el(doc, 'div', 'learn news-slip');
    box.setAttribute('role', 'note');
    box.appendChild(el(doc, 'p', 'learn-label', '\uD83E\uDDE0 What it means for your slip'));
    box.appendChild(bulletList(doc, items, 'news-bullets'));
    return box;
  }
  // Team codes only (DEN · PIT), right on the card. What it means for each team is in Show me more.
  function teamCodes(doc, s) {
    var ul = el(doc, 'ul', 'news-tchips');
    ul.setAttribute('aria-label', 'Teams it affects');
    s.teams.forEach(function (t) { ul.appendChild(el(doc, 'li', 'news-tchip')).appendChild(codeBadge(doc, t.code)); });
    return ul;
  }
  function teamEffects(doc, s) {
    var withFx = s.teams.filter(function (t) { return t.effect; });
    if (!withFx.length) return null;
    var ul = el(doc, 'ul', 'news-effects');
    withFx.forEach(function (t) {
      var li = el(doc, 'li');
      li.appendChild(codeBadge(doc, t.code));
      li.appendChild(doc.createTextNode(' · '));
      li.appendChild(el(doc, 'span', 'small', t.effect));
      ul.appendChild(li);
    });
    return ul;
  }
  // Card = headline + one "So what?" line (+ team codes). Everything else under "Show me more" (Nebula, 2026-11-28).
  function storyCardV2(doc, s, now) {
    var card = el(doc, 'article', 'card news-card news-v2');
    if (s.headline) card.appendChild(el(doc, 'h3', 'news-head', s.headline));
    if (s.slip_impact.length) card.appendChild(el(doc, 'p', 'news-sowhat', 'So what? ' + s.slip_impact[0]));
    if (s.teams.length) card.appendChild(teamCodes(doc, s));
    var m = view.moreNodes(doc, view.moreId('n-' + s.id)), d = m.box;
    var top = el(doc, 'div', 'news-top');
    if (s.category) top.appendChild(el(doc, 'span', pillClass(s.category), CATEGORIES[s.category]));
    if (s.importance === 'big') top.appendChild(el(doc, 'span', 'news-big', 'BIG'));
    if (top.childNodes.length) d.appendChild(top);
    if (s.who) {
      var who = el(doc, 'p', 'news-wholine');
      who.appendChild(el(doc, 'span', 'muted', '\uD83D\uDC64 Who '));
      if (looksLikeName(s.who)) who.appendChild(teams.avatarEl(doc, s.who, s.teams.length ? s.teams[0].code : ''));
      who.appendChild(doc.createTextNode(s.who));
      d.appendChild(who);
    }
    if (s.what.length) {
      d.appendChild(el(doc, 'p', 'news-label', 'What happened'));
      d.appendChild(bulletList(doc, s.what, 'news-bullets'));
    }
    if (s.slip_impact.length) d.appendChild(slipBox(doc, s.slip_impact));
    var fx = teamEffects(doc, s);
    if (fx) d.appendChild(fx);
    var foot = footer(doc, s, now, '');
    if (foot) d.appendChild(foot);
    card.appendChild(m.button); card.appendChild(d);
    return card;
  }
  // Compact form for Our Picks: headline + what it means for your slip.
  function compactCard(doc, s, now) {
    var card = el(doc, 'div', 'news-compact');
    if (s.headline) card.appendChild(el(doc, 'p', 'news-chead', s.headline));
    if (s.slip_impact.length) card.appendChild(bulletList(doc, s.slip_impact, 'news-bullets'));
    var foot = footer(doc, s, now, '');
    if (foot) card.appendChild(foot);
    return card;
  }

  function storyCard(doc, s, now) {
    if (isV2(s)) return storyCardV2(doc, s, now);
    var card = el(doc, 'article', 'card news-card');
    if (s.headline) card.appendChild(el(doc, 'h3', 'news-head', s.headline));
    if (s.teams.length) card.appendChild(teamCodes(doc, s));
    var m = view.moreNodes(doc, view.moreId('n-' + s.id)), d = m.box;
    if (s.category) d.appendChild(el(doc, 'span', pillClass(s.category), CATEGORIES[s.category]));
    if (s.summary) d.appendChild(el(doc, 'p', 'news-sum', s.summary));
    if (s.teams.length) {
      d.appendChild(el(doc, 'p', 'news-who small', 'Who it affects:'));
      var ul = el(doc, 'ul', 'news-teams');
      s.teams.forEach(function (t) {
        var li = el(doc, 'li');
        li.appendChild(codeBadge(doc, t.code, 'num news-code'));
        if (t.effect) li.appendChild(el(doc, 'span', '', t.effect));
        ul.appendChild(li);
      });
      d.appendChild(ul);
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
    if (bits.length) d.appendChild(foot);
    card.appendChild(m.button); card.appendChild(d);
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
        var b = el(doc, 'button', 'news-chip' + (c === 'ALL' ? '' : ' num'), c === 'ALL' ? 'All' : null);
        if (c !== 'ALL') { // two-color team dot + the code as the button's own text
          b.appendChild(teams.dotEl(doc, c)); b.appendChild(doc.createTextNode(c)); b.setAttribute('aria-label', teams.get(c).name + ' (' + c + ')');
        }
        b.type = 'button';
        var on = c === 'ALL' ? state.filter.length === 0 : state.filter.indexOf(c) >= 0;
        b.setAttribute('aria-pressed', String(on));
        b.addEventListener('click', function () { state.filter = c === 'ALL' ? [] : [c]; render(doc, state, Date.now()); });
        row.appendChild(b);
      });
      body.appendChild(row);
    }
    var shown = sortStories(filterStories(stories, state.filter)).slice(0, MAX_SHOWN);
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

  var latest = []; // newest cleaned stories, for Our Picks (picks.js)
  function stories() { return latest; }

  // Subscribes once. Never blocks first paint.
  function start(data, doc) {
    if (!doc.getElementById('news-body') || !live || !live.getDb) return;
    var p = live.getDb();
    var games = data && data.upcoming ? data.upcoming.map(function (g) { return { id: g.id, away: g.away, home: g.home }; }) : [];
    var state = { stories: [], filter: [] };
    function draw() {
      latest = state.stories;
      try { render(doc, state, Date.now()); renderGameLinks(doc, state, games); } catch (e) { /* never break the app */ }
      try { doc.dispatchEvent(new Event('bl-news')); } catch (e) { /* older browser */ } // Our Picks redraws its news blocks
    }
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
    countForGame: countForGame, forGame: forGame, isV2: isV2, storyCard: storyCard, compactCard: compactCard, stories: stories, MAX_SHOWN: MAX_SHOWN, newestUpdated: newestUpdated, gameLinkText: gameLinkText, CATEGORIES: CATEGORIES };
});

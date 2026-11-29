// Turns card view-models and glossary entries into HTML strings.
// Pure functions (no DOM), so tests can check what the screen will say.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('./odds.js'), require('./glossary.js'), require('./sportsbook.js'));
  } else {
    root.BL = root.BL || {};
    root.BL.render = factory(root.BL.odds, root.BL.glossary, root.BL.sportsbook);
  }
})(this, function (odds, glossary, sportsbook) {
  'use strict';

  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  // An underlined help word. A real <button> so keyboards can reach it.
  function term(key, text, cls) {
    return '<button type="button" class="term' + (cls ? ' ' + cls : '') + '" data-term="' + key + '">' + esc(text) + '</button>';
  }

  // The visible "?" — only used for Break-even and Pass (DESIGN.md).
  function helpQ(key) {
    var name = glossary.TERMS[key].term;
    return '<button type="button" class="q" data-term="' + key + '" aria-label="What does ' + esc(name) + ' mean?">?</button>';
  }

  function formatWhen(iso, tz) {
    var opts = { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZoneName: 'short' };
    if (tz) opts.timeZone = tz;
    try { return new Intl.DateTimeFormat('en-US', opts).format(new Date(iso)); } catch (e) { return iso; }
  }

  // Every game time in the app, in Pacific time with the zone (Nebula is in Las Vegas): "Sun, Nov 29 · 1:25 PM PST".
  // The zone comes from Intl, so summer dates say PDT.
  var PACIFIC = 'America/Los_Angeles';
  function ptParts(iso, opts) {
    var d = new Date(iso), out = {};
    if (isNaN(d.getTime())) return null;
    try {
      new Intl.DateTimeFormat('en-US', Object.assign({ timeZone: PACIFIC }, opts)).formatToParts(d).forEach(function (x) { out[x.type] = x.value; });
    } catch (e) { return null; }
    return out;
  }
  function kickoffText(iso) {
    var p = ptParts(iso, { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZoneName: 'short' });
    if (!p) return '';
    return p.weekday + ', ' + p.month + ' ' + p.day + ' · ' + p.hour + ':' + p.minute + ' ' + p.dayPeriod + ' ' + p.timeZoneName;
  }
  // The day a game is played, in Pacific time: "Sunday, November 29" (Games day headings).
  function kickoffDay(iso) {
    var p = ptParts(iso, { weekday: 'long', month: 'long', day: 'numeric' });
    return p ? p.weekday + ', ' + p.month + ' ' + p.day : '';
  }

  function formatDay(dateOnly) {
    return new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' }).format(new Date(dateOnly + 'T12:00:00Z'));
  }

  function sideWord(side) { return side === 'over' ? 'Over' : 'Under'; }

  function priceHtml(o, be) {
    if (o === null) return '<span class="num muted">No price</span>';
    return term(o < 0 ? 'minus-odds' : 'plus-odds', odds.formatOdds(o), 'num odds') +
      ' ' + term('break-even', odds.formatPct(be), 'num be');
  }

  // A learning moment (DESIGN.md, Nebula 2026-11-27): off-white box, 🧠 label. bodyHtml must already be escaped.
  function learnBox(bodyHtml, label, cls) {
    return '<div class="learn' + (cls ? ' ' + cls : '') + '" role="note"><p class="learn-label">\uD83E\uDDE0 ' + esc(label || 'Learning moment') + '</p>' + bodyHtml + '</div>';
  }

  // "Show me more ▾" (Nebula, 2026-11-28): the card shows the plain version; every detail sits behind this tap.
  // Which ones are open is remembered for this visit only, so redraws (news, live scores) don't close them.
  var MORE = 'Show me more ▾', LESS = 'Show less ▴', opened = {};
  function moreId(s) { return 'more-' + String(s).replace(/[^A-Za-z0-9_-]/g, '-'); }
  function isOpen(id) { return opened[id] === true; }
  function setOpen(id, open) { opened[id] = !!open; }
  // label (optional): the closed-state text instead of "Show me more ▾", e.g. "Why? Show me more ▾".
  function moreHtml(id, bodyHtml, label) {
    var open = isOpen(id);
    return '<button type="button" class="more-btn" aria-expanded="' + open + '" aria-controls="' + esc(id) + '"' + (label ? ' data-more="' + esc(label) + '"' : '') + '>' + esc(open ? LESS : (label || MORE)) + '</button>' +
      '<div class="more" id="' + esc(id) + '"' + (open ? '' : ' hidden') + '>' + bodyHtml + '</div>';
  }
  // Same thing built with DOM nodes (news.js puts untrusted text in with textContent only). Returns { button, box }.
  function moreNodes(doc, id) {
    var open = isOpen(id), b = doc.createElement('button'), box = doc.createElement('div');
    b.type = 'button'; b.className = 'more-btn'; b.setAttribute('aria-expanded', String(open)); b.setAttribute('aria-controls', id);
    b.textContent = open ? LESS : MORE;
    box.className = 'more'; box.id = id; box.hidden = !open;
    return { button: b, box: box };
  }
  // Called by ui.js when a "Show me more" button is tapped.
  function toggleMore(btn, doc) {
    var id = btn.getAttribute('aria-controls'), open = btn.getAttribute('aria-expanded') !== 'true', box = doc.getElementById(id);
    setOpen(id, open);
    btn.setAttribute('aria-expanded', String(open));
    btn.textContent = open ? LESS : (btn.getAttribute('data-more') || MORE);
    if (box) box.hidden = !open;
  }

  // Data-status bar shown at the top of every screen.
  // opts.builtInDemo: the bundled demo (frozen clock). Pasted data always uses the device clock.
  function renderStatus(snapshot, opts) {
    var clockNote = '<span class="status-meta">Price freshness is checked against this device\'s clock.</span>';
    var builtIn = !!(opts && opts.builtInDemo);
    var m = snapshot.metadata;
    var tz = snapshot.games.length ? snapshot.games[0].timezone || null : null; // show in the games' timezone
    var made = formatWhen(m.generated_at, tz);
    if (m.status === 'demo') {
      return '<div class="status status-demo" role="note">' +
        '<span class="status-tag">' + term('demo-data', 'DEMO DATA', 'on-tag') + '</span>' +
        '<span>Example players, teams and prices. Not real.</span>' +
        '<span class="status-meta">' + term('snapshot', 'Snapshot') + ' as of <span class="num">' + esc(made) + '</span> · Source: ' + esc(m.source) + '</span>' +
        (builtIn ? '' : clockNote) + '</div>';
    }
    return '<div class="status" role="note">' +
      '<span class="status-tag">IMPORTED ' + term('snapshot', 'SNAPSHOT', 'on-tag') + '</span>' +
      '<span class="status-meta">Made <span class="num">' + esc(made) + '</span> · Source: ' + esc(m.source) + '</span>' +
      clockNote + '</div>';
  }

  function renderCard(c, snapshot) {
    var mk = c.market, g = c.game, tz = g.timezone || null, id = esc(c.id);
    var isDemo = snapshot.metadata.status === 'demo';
    var chip = c.verdict === 'look'
      ? '<span class="chip chip-look">' + term('worth-a-look', 'Worth a look', 'on-chip') + '</span>'
      : '<span class="chip chip-pass">' + term('pass', 'Pass', 'on-chip') + '</span>' + helpQ('pass');
    var h = '<article class="card" id="card-' + id + '" aria-labelledby="name-' + id + '">';
    h += '<div class="card-top"><div class="chip-row">' + chip + '</div>' + (isDemo ? '<span class="tag-demo">DEMO</span>' : '') + '</div>';
    if (c.verdict === 'pass') h += '<p class="pass-reason">' + esc(c.passReason) + '</p>';
    h += '<h2 class="player" id="name-' + id + '">' + esc(mk.player_name) + '</h2>';
    h += '<p class="meta">' + esc(g.away) + ' @ ' + esc(g.home) + ' · Kickoff <span class="num">' + esc(kickoffText(g.kickoff)) + '</span></p>';
    h += '<p class="market">' + term(c.prop.term, c.prop.label) + ' · ' + term('over-under', sideWord(mk.side)) + ' ' +
      term('line', String(mk.line), 'num big') + '</p>';
    h += '<div class="price">' + priceHtml(mk.american_odds, c.breakEven) + ' <span class="book">' + term('sportsbook', c.bookLabel) + '</span></div>';
    if (!c.isBetMGM) h += '<p class="warn">' + esc(sportsbook.MISSING_BETMGM) + '</p>';
    h += '<p class="small">' + term('capture-time', 'Captured') + ' <span class="num">' + (mk.captured_at ? esc(formatWhen(mk.captured_at, tz)) : 'unknown') + '</span>' +
      ' · Source: ' + esc(mk.source_ref || 'not given') + ' · Type: ' + esc(mk.snapshot_type || 'unknown') + '</p>';
    h += '<dl class="case"><div><dt>Could hit</dt><dd>' + esc(c.analysis.rationale) + '</dd></div>' +
      '<div><dt>Could miss</dt><dd>' + esc(c.analysis.counterargument) + '</dd></div></dl>';
    h += '<button type="button" class="expand" aria-expanded="false" aria-controls="detail-' + id + '">Show price &amp; evidence</button>';
    h += '<div class="detail" id="detail-' + id + '" hidden>' + renderDetail(c) + '</div>';
    h += renderAddToParlay(c);
    h += '<div class="takeaway"><p class="label">Say it on camera</p>' +
      '<p class="quote" id="tk-' + id + '">' + esc(c.analysis.takeaway) + '</p>' +
      '<div class="copy-row"><button type="button" class="btn btn-primary copy" data-copy="tk-' + id + '">Copy</button>' +
      '<span class="copied" role="status" aria-live="polite"></span></div></div>';
    return h + '</article>';
  }

  // "Add to parlay" (Practice tab). Needs a valid price; leg details travel as data attributes.
  function renderAddToParlay(c) {
    var mk = c.market;
    if (mk.american_odds === null) {
      return '<p class="small parlay-cant">Can\'t add to a practice parlay: there is no price in this snapshot.</p>';
    }
    var label = mk.player_name + ' ' + sideWord(mk.side) + ' ' + mk.line + ' ' + c.prop.label.toLowerCase();
    return '<div class="parlay-row"><button type="button" class="btn btn-secondary add-leg" data-market="' + esc(mk.id) + '"' +
      ' data-label="' + esc(label) + '" data-odds="' + mk.american_odds + '" data-game="' + esc(c.game.away + ' @ ' + c.game.home) + '"' +
      ' data-side="' + esc(mk.side) + '" data-conflict="' + esc([mk.game_id, mk.player_id, mk.prop_type, mk.line].join('|')) + '"' +
      ' data-kickoff="' + esc(c.game.kickoff || '') + '"' +
      ' data-note="' + esc(c.verdict === 'pass' ? 'This card is a Pass: ' + c.passReason + '.' : '') + '">Add to parlay</button>' +
      '<span class="parlay-msg" role="status" aria-live="polite"></span></div>';
  }

  function renderDetail(c) {
    var mk = c.market, u = c.prop.unit, side = sideWord(mk.side);
    var h = '';

    // 1. What needs to happen
    h += '<section><h3>What needs to happen</h3><ul class="plain">';
    h += '<li><b class="hit">Hit</b> (' + term('hit-miss', 'wins') + '): ' + esc(c.outcomes.hit) + '.</li>';
    h += '<li><b class="miss">Miss</b> (loses): ' + esc(c.outcomes.miss) + '.</li>';
    h += c.outcomes.push
      ? '<li><b>' + term('push', 'Push') + '</b>: ' + esc(c.outcomes.push) + '.</li>'
      : '<li>This is a ' + term('half-point', '.5 line') + ', so it can\'t ' + term('push', 'push') + ' (tie).</li>';
    h += '</ul></section>';

    // 2. Price and break-even (a price threshold, not a prediction)
    h += '<section><h3>The price</h3>';
    if (mk.american_odds === null) {
      h += '<p>No price in this snapshot, so there is nothing to judge.</p>';
    } else {
      h += '<p class="be-line"><span>' + term('break-even', 'Break-even') + '</span>' + helpQ('break-even') +
        ' <span class="num be-big">' + odds.formatPct(c.breakEven) + '</span></p>';
      h += learnBox('<p>This is a price threshold. At <span class="num">' + odds.formatOdds(mk.american_odds) + '</span> the bet has to hit more than <span class="num">' +
        odds.formatPct(c.breakEven) + '</span> of the time just to come out even. ' +
        (c.outcomes.push
          ? 'A push gives the stake back, so pushes count as neither a hit nor a miss.'
          : 'This line can\'t push, so every game is a hit or a miss.') + '</p>', 'What this means');
    }
    if (!c.isBetMGM) h += '<p class="warn">' + esc(sportsbook.MISSING_BETMGM) + ' This price is from ' + esc(c.bookLabel) + '.</p>';
    if (!c.price.fresh) h += '<p class="warn">' + esc(c.price.reason) + '.</p>';
    if (c.otherPrices.length) {
      h += '<p class="small">Other prices for the same line:</p><ul class="plain">';
      c.otherPrices.forEach(function (op) {
        h += '<li>' + esc(op.bookLabel) + ': ' + priceHtml(op.market.american_odds, op.breakEven) +
          (op.market.captured_at ? ' · captured <span class="num">' + esc(formatWhen(op.market.captured_at, c.game.timezone || null)) + '</span>' : '') +
          (op.price.fresh ? '' : ' · ' + esc(op.price.reason)) + '</li>';
      });
      h += '</ul>';
    }
    h += '</section>';

    // 3. Projection — only source of an edge. Never derived from hit rate.
    h += '<section><h3>' + term('projection', 'Projection') + '</h3>';
    if (!c.projection) {
      h += '<p class="no-proj">No projection — no edge shown</p>';
    } else {
      var p = c.projection;
      h += '<p><span class="num be-big">' + odds.formatPct(p.probability) + '</span> estimated chance to hit</p>';
      h += '<ul class="plain small"><li>Made by: ' + esc(p.by) + '</li><li>Method: ' + esc(p.method) + '</li>' +
        '<li>Inputs: ' + esc(p.inputs.join('; ')) + '</li><li>Uncertainty: ' + esc(p.uncertainty) + '</li></ul>';
      h += c.edge !== null
        ? '<p>' + term('edge', 'Estimated edge') + ': <span class="num">' + (c.edge >= 0 ? '+' : '−') + (Math.abs(c.edge) * 100).toFixed(1) +
          ' points</span> (projection ' + odds.formatPct(p.probability) + ' minus break-even ' + odds.formatPct(c.breakEven) + ')</p>'
        : '<p class="no-proj">No edge shown: the price can\'t be judged right now.</p>';
    }
    h += '</section>';

    // 4. Past games against THIS exact line
    var r = c.record;
    h += '<section><h3>Past games vs ' + side + ' ' + esc(mk.line) + '</h3>';
    h += '<p class="small">Graded against this card\'s exact line, not each game\'s own line back then.</p>';
    h += '<p class="record num"><span class="hit">' + r.hits + ' hits</span> · <span class="miss">' + r.misses + ' misses</span> · ' + r.pushes + ' pushes · ' + r.games + ' games</p>';
    h += '<p>' + term('hit-rate', 'Hit rate') + ': <span class="num">' +
      (r.hitRate === null ? 'n/a' : odds.formatPct(r.hitRate, 0) + ' (' + r.hits + ' of ' + (r.hits + r.misses) + ', pushes left out)') +
      '</span>. This is what happened, not a win chance.</p>';
    if (r.notComparable) h += '<p class="small">' + r.notComparable + ' game(s) listed but not counted: different role.</p>';
    if (r.noData) h += '<p class="small">' + r.noData + ' game(s) with missing stats, not counted.</p>';
    h += '<ul class="games">';
    r.rows.forEach(function (gr) {
      var row = gr.row;
      var label = { hit: 'Hit', miss: 'Miss', push: 'Push', 'no-data': 'No data' }[gr.result];
      h += '<li class="' + (gr.counted ? '' : 'not-counted') + '"><div class="g-main"><span class="num">' + esc(formatDay(row.game_date)) + '</span>' +
        '<span>vs ' + esc(row.opponent) + '</span>' +
        '<span class="num">' + (row.value === null ? '—' : esc(row.value) + ' ' + esc(row.unit)) + '</span>' +
        '<span class="res res-' + gr.result + '">' + label + (gr.counted ? '' : '*') + '</span></div>' +
        (row.role_note ? '<div class="g-note">' + esc(row.role_note) + '</div>' : '') + '</li>';
    });
    h += '</ul>';
    if (r.rows.some(function (x) { return !x.counted; })) h += '<p class="small">* not counted</p>';
    h += '</section>';
    return h;
  }

  function renderCards(cards, snapshot) {
    if (!cards.length) return '<p class="empty">No candidates in this snapshot.</p>';
    return cards.map(function (c) { return renderCard(c, snapshot); }).join('');
  }

  // Help sheet body for one glossary word.
  function renderHelpEntry(key) {
    var t = glossary.TERMS[key];
    var h = '<h2 class="sheet-title" id="sheet-title">' + esc(t.term) + '</h2>';
    h += '<p class="lede">' + esc(t.short) + '</p>';
    var b = '<h3 class="eyebrow">The everyday story</h3><p>' + esc(t.story) + '</p>';
    if (t.table) b += '<ul class="plain num">' + t.table.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>';
    if (t.example) b += '<p class="small">Example: ' + esc(t.example) + '</p>';
    b += '<h3 class="eyebrow">On this screen</h3><p>' + esc(t.screen) + '</p>';
    b += '<p class="rule">' + esc(t.rule) + '</p>';
    h += learnBox(b);
    if (t.technical) h += '<h3 class="eyebrow">The exact meaning</h3><p class="gloss-technical">' + esc(t.technical) + '</p>';
    if (t.misconception) h += '<h3 class="eyebrow">Common mix-up</h3><p class="gloss-mixup">' + esc(t.misconception) + '</p>';
    if (t.formula) h += '<p class="formula-label">The math</p><code class="formula">' + esc(t.formula) + '</code>';
    var related = (t.related || []).filter(function (k) { return glossary.TERMS[k]; });
    if (related.length) {
      h += '<h3 class="eyebrow">Related words</h3><ul class="words gloss-related">' + related.map(function (k) {
        return '<li><button type="button" class="word" data-open-term="' + k + '">' + esc(glossary.TERMS[k].term) + '</button></li>';
      }).join('') + '</ul>';
    }
    h += '<p class="small muted">Video explainer coming soon</p>';
    return h;
  }

  function renderWordsList() {
    return '<ul class="words">' + Object.keys(glossary.TERMS).map(function (k) {
      return '<li><button type="button" class="word" data-open-term="' + k + '">' + esc(glossary.TERMS[k].term) + '</button></li>';
    }).join('') + '</ul>';
  }

  return {
    esc: esc, term: term, helpQ: helpQ, formatWhen: formatWhen, kickoffText: kickoffText, kickoffDay: kickoffDay, PACIFIC: PACIFIC, learnBox: learnBox, priceHtml: priceHtml,
    moreId: moreId, moreHtml: moreHtml, moreNodes: moreNodes, toggleMore: toggleMore, isOpen: isOpen, setOpen: setOpen, MORE: MORE, LESS: LESS,
    renderStatus: renderStatus, renderCard: renderCard, renderCards: renderCards, renderDetail: renderDetail,
    renderHelpEntry: renderHelpEntry, renderWordsList: renderWordsList
  };
});

// UFC tab v1 (Nebula, 2026-12-06; spec docs/specs/u1-ufc-tab.md). Read-only: no model, no slip, no "+".
// Shows who the betting market favors in each fight (no-vig chance) and how favorites did on finished cards.
// Data: window.BL_UFC, hand-entered cited cards from data/ufc/*.json (inlined by build.js). Never labeled BetMGM.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./odds.js'), require('./render.js'), require('./plain.js'));
  else { root.BL = root.BL || {}; root.BL.ufc = factory(root.BL.odds, root.BL.render, root.BL.plain); }
})(this, function (odds, render, plain) {
  'use strict';
  var esc = render.esc, term = render.term, MINUS = '−';
  var DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var CHIP = { won: ['st-won', 'Won'], lost: ['st-lost', 'Lost'], draw: ['st-push', 'Draw'], nc: ['st-push', 'NC'] };

  // ---- Pure helpers (unit tested) ----
  function valid(o) { return odds.isValidAmericanOdds(o); }
  // The market's chance with the juice removed: { a, b } (0..1), or null if either price is missing/invalid.
  function noVig(aOdds, bOdds) {
    if (!valid(aOdds) || !valid(bOdds)) return null;
    var a = odds.breakEven(aOdds), b = odds.breakEven(bOdds);
    return { a: a / (a + b), b: b / (a + b) };
  }
  // The lower price is the favorite (−172 < +145). Null when one is missing, or when the market splits it evenly
  // (−110/−110, +100/+100, and −100/+100, which are the same price written two ways).
  function favorite(f) {
    var nv = f ? noVig(f.a_odds, f.b_odds) : null;
    if (!nv || Math.abs(nv.a - nv.b) < 1e-9) return null;
    var side = f.a_odds < f.b_odds ? 'a' : 'b';
    return { side: side, name: f[side], price: f[side + '_odds'], chance: nv[side] };
  }
  // 'won' | 'lost' | 'draw' | 'nc' | 'none' for the favorite.
  // Text with every kind of dash (‐ ‑ ‒ – — ― − ﹘ ﹣ －) turned into "-" and any run of spaces into one space.
  function clean(v) {
    return String(v || '').replace(/[\u2010-\u2015\u2212\uFE58\uFE63\uFF0D]/g, '-').replace(/\s+/g, ' ').trim();
  }
  function methodText(f) { return clean(f && f.method); }
  // A fighter name for comparing: cleaned and lower-case, so " Ann " and "ann" match "Ann".
  function nameKey(v) { return typeof v === 'string' ? clean(v).toLowerCase() : ''; }
  function grade(f) {
    var m = methodText(f);
    if (/\bdraws?\b/i.test(m)) return 'draw'; // "Draw", "Majority Draw", "Split draw", "Draw (majority)": refund even if a winner is set
    // "No contest", "No-contest", "No–contest", "NC", any case; but not a no contest "overturned to (a) win".
    if (/^nc\b|\bno ?-? ?contest\b/i.test(m) && !/\boverturned to (a )?win\b/i.test(m)) return 'nc';
    var fav = favorite(f), w = nameKey(f && f.winner);
    if (!fav || !w) return 'none';
    if (w === nameKey(fav.name)) return 'won';
    if (w === nameKey(f[fav.side === 'a' ? 'b' : 'a'])) return 'lost';
    return 'none';
  }
  // $100 on every favorite over all final cards. Summed unrounded; round once when shown.
  function record(cards) {
    var r = { won: 0, lost: 0, excluded: 0, staked: 0, net: 0, fights: 0, cards: 0 };
    (cards || []).filter(function (c) { return c && c.status === 'final'; }).forEach(function (c) {
      r.cards++;
      (c.fights || []).forEach(function (f) {
        var g = grade(f);
        if (g === 'won') { r.won++; r.net += odds.profit(favorite(f).price, 100); }
        else if (g === 'lost') { r.lost++; r.net -= 100; }
        else if (g === 'draw' || g === 'nc') r.excluded++;
      });
    });
    r.fights = r.won + r.lost;
    r.staked = 100 * r.fights;
    return r;
  }
  function byDate(a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : 0; }
  // Next card = the earliest-dated upcoming card (even if its date has passed: then it's waiting for results).
  function nextCard(cards) {
    return (cards || []).filter(function (c) { return c && c.status === 'upcoming'; }).sort(byDate)[0] || null;
  }
  // Last card = the latest-dated final card.
  function lastCard(cards) {
    var f = (cards || []).filter(function (c) { return c && c.status === 'final'; }).sort(byDate);
    return f[f.length - 1] || null;
  }
  // A source web address → just its domain, e.g. "mmaindex.com" (plain text, never a link). A bare domain stays as it is.
  function domainOf(url) {
    var m = /^(?:[a-z][a-z0-9+.-]*:\/\/)?([a-z0-9-]+(?:\.[a-z0-9-]+)+)(?:[:/?#]|$)/i.exec(String(url || '').trim());
    return m ? m[1].toLowerCase().replace(/^www\./, '') : '';
  }
  // 'YYYY-MM-DD' as a local calendar date (split the string; Date.parse would read it as UTC and shift it a day in the US).
  function parts(s) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || ''));
    return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : null;
  }
  function dateText(s) { var d = parts(s); return d ? DAYS[d.getDay()] + ', ' + MONTHS[d.getMonth()] + ' ' + d.getDate() + ', ' + d.getFullYear() : ''; }
  function shortDate(s) { var d = parts(s); return d ? MONTHS[d.getMonth()] + ' ' + d.getDate() + ', ' + d.getFullYear() : ''; }
  // Today's local date as 'YYYY-MM-DD'.
  function todayStr(now) {
    var d = now || new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  function pct(p) { return (p * 100).toFixed(1) + '%'; }
  // "−137 <lime>57.8%</lime>" (DESIGN: odds always come with their break-even %).
  function priceHtml(o) { return esc(odds.formatOdds(o)) + ' <span class="be">' + esc(pct(odds.breakEven(o))) + '</span>'; }
  // "+$82.44" / "−$100".
  function signedMoney(n) { var r = Math.round(n * 100) / 100; return (r < 0 ? MINUS : '+') + plain.money(Math.abs(r)); }

  // ---- HTML ----
  var HOW = '<ul>' +
    '<li>Here a UFC bet is a ' + term('moneyline', 'moneyline') + ': you pick who wins the fight. No points, no spread.</li>' +
    '<li>The ' + term('minus-odds', 'favorite') + ' has minus odds (' + MINUS + '200: risk $200 to win $100). The ' + term('plus-odds', 'underdog') + ' has plus odds (+170: risk $100 to win $170).</li>' +
    '<li>The % next to each price is its ' + term('break-even', 'break-even') + ': how often that fighter must win for the bet to pay off over time.</li></ul>';

  // A text field, or '' when it's missing/empty/not text (so "undefined", "null" or "NaN" never reach the screen).
  function str(v) { return (typeof v === 'string' || (typeof v === 'number' && isFinite(v))) ? String(v).trim() : ''; }
  // "Prices: …. Source: …. Captured …. Not BetMGM prices." with missing parts left out; '' when there's no price info
  // at all (e.g. the public build without prices, where build.js drops card.odds).
  function sourceText(o) {
    o = o || {};
    var bits = [], type = str(o.type), dom = domainOf(o.source), cap = shortDate(o.captured);
    if (type) bits.push('Prices: ' + type + '.');
    if (dom) bits.push('Source: ' + dom + '.');
    if (cap) bits.push('Captured ' + cap + '.');
    return bits.length ? bits.join(' ') + ' Not BetMGM prices.' : '';
  }
  function headerHtml(c, withStart) {
    var when = [dateText(c.date), str(c.location)].filter(Boolean).join(' · '), src = sourceText(c.odds);
    var h = (str(c.event) ? '<h3 class="ufc-event">' + esc(str(c.event)) + '</h3>' : '') +
      (when ? '<p class="ufc-when">' + esc(when) + '</p>' : '');
    if (withStart) h += '<p class="small">' + esc('Start time: ' + (str(c.start_times_note) || 'not posted yet.')) + '</p>';
    if (str(c.notes)) h += '<p class="small muted">' + esc('Heads up: ' + str(c.notes)) + '</p>';
    if (src) h += '<p class="small muted ufc-source">' + esc(src) + '</p>';
    return h;
  }
  function sideHtml(f, s, fav, priced) {
    var o = f[s + '_odds'], isFav = fav && fav.side === s;
    return '<span class="side-add is-off' + (isFav ? ' is-fav' : '') + '">' + (isFav ? '<span class="pick-tag fav-tag">Favorite</span>' : '') +
      '<span class="side-name">' + esc(str(f[s])) + '</span>' +
      (priced ? '<span class="side-book num">' + priceHtml(o) + '</span><span class="side-win">$100 wins <b class="num">' + esc(plain.winOn(o)) + '</b></span>'
        : '<span class="side-win muted">No prices yet</span>') + '</span>';
  }
  function fightHtml(f) {
    var priced = valid(f.a_odds) && valid(f.b_odds), fav = favorite(f);
    var tag = f.card === 'main' ? 'Main card' : f.card === 'prelims' ? 'Prelims' : '';
    var head = [str(f.weight), str(f.rounds) ? str(f.rounds) + ' rounds' : ''].filter(Boolean).join(' · ');
    var h = '<article class="card ufc-fight">' + (head || tag ? '<p class="small muted ufc-fight-head">' + esc(head) +
      (tag ? (head ? ' ' : '') + '<span class="chip chip-wait">' + tag + '</span>' : '') + '</p>' : '') +
      '<div class="q-sides">' + sideHtml(f, 'a', fav, priced) + sideHtml(f, 'b', fav, priced) + '</div>';
    if (fav) h += '<p class="ufc-chance">' + term('implied-probability', 'Market\'s chance') + ': ' + esc(str(fav.name)) + ' <b class="num">' + esc(pct(fav.chance)) + '</b> (' + term('juice', 'juice') + ' removed)</p>';
    else if (priced) h += '<p class="ufc-chance">Even fight: the market has no favorite.</p>';
    return h + '</article>';
  }
  function resultHtml(f) {
    var g = grade(f), fav = favorite(f), chip = CHIP[g];
    // "No prices yet" only when a price really is missing; a winner that matches neither fighter says so (U2c).
    var noneText = !str(f.winner) ? 'No result yet' : !(valid(f.a_odds) && valid(f.b_odds)) ? 'No prices yet'
      : !fav ? 'No favorite' : 'Winner not matched';
    var h = '<li class="ufc-result">' + (chip ? '<span class="chip ' + chip[0] + '">' + chip[1] + '</span>' : '<span class="chip chip-wait">' + noneText + '</span>') + '<div class="ufc-result-text">';
    if (fav) h += '<p>Favorite: ' + esc(str(fav.name)) + ' <span class="num">' + priceHtml(fav.price) + '</span></p>';
    if (g === 'draw') h += '<p class="small">Draw — bet refunded</p>';
    else if (g === 'nc') h += '<p class="small">No contest — bet refunded</p>';
    else if (str(f.winner)) {
      var how = [str(f.method), str(f.round) ? 'R' + str(f.round) : '', str(f.time)].filter(Boolean).join(', ');
      h += '<p class="small">' + esc('Winner: ' + str(f.winner) + (how ? ' · ' + how : '')) + '</p>';
    }
    return h + '</div></li>';
  }
  var NO_RECORD = '<div class="card ufc-record"><p class="muted">No record yet.</p></div>';
  function recordHtml(r) {
    if (!r.fights) return NO_RECORD;
    var cls = r.net > 0 ? 'hit' : r.net < 0 ? 'miss' : '';
    return '<div class="card ufc-record"><p class="ufc-big num">' + r.won + '–' + r.lost + '</p>' +
      '<p>If you\'d bet $100 on every favorite: <b class="num ' + cls + '">' + esc(signedMoney(r.net)) + '</b> (on ' + esc(plain.money(r.staked)) + ')</p>' +
      '<p class="small muted">' + esc(r.fights + ' fights on ' + r.cards + (r.cards === 1 ? ' card' : ' cards') + '. That\'s a tiny sample — a few upsets swing it.') + '</p></div>';
  }
  function order(c) { return (c.fights || []).slice().sort(function (a, b) { return (a.order || 0) - (b.order || 0); }); }

  function screenHtml(cards, today) {
    cards = Array.isArray(cards) ? cards : [];
    var next = nextCard(cards), last = lastCard(cards);
    var h = render.learnBox(HOW, 'How UFC bets work', 'ufc-how');
    h += '<h2 class="day-head">Next card</h2>';
    if (!next) h += '<p class="muted">No upcoming card yet.</p>';
    else {
      h += '<div class="card ufc-head">' + headerHtml(next, true) + (next.date < today ? '<p class="ufc-wait">Waiting for results.</p>' : '') + '</div>';
      order(next).forEach(function (f) { h += fightHtml(f); });
    }
    h += '<h2 class="day-head">Last card: results</h2>';
    if (!last) h += '<p class="muted">No finished cards yet.</p>';
    else {
      h += '<div class="card ufc-head">' + headerHtml(last, false) + '</div><ul class="ufc-results">' + order(last).map(resultHtml).join('') + '</ul>' +
        '<p class="small muted">Draw or no contest: the bet is refunded, so it doesn\'t count in the record.</p>';
    }
    h += '<h2 class="day-head">Favorites record</h2>' + recordHtml(record(cards));
    return h + '<p class="learn learn-line" role="note">🧠 Market favorite, not proven. Practice only.</p>';
  }

  function start(cards, doc) {
    var body = doc && doc.getElementById('ufc-body');
    if (!body) return;
    try { body.innerHTML = screenHtml(cards, todayStr()); } catch (e) { /* never break the app */ }
  }

  return { noVig: noVig, favorite: favorite, grade: grade, record: record, nextCard: nextCard, lastCard: lastCard, domainOf: domainOf,
    dateText: dateText, shortDate: shortDate, sourceText: sourceText, todayStr: todayStr, signedMoney: signedMoney, screenHtml: screenHtml, start: start };
});

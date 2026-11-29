// Calculators > "Compare two prices" (spec E5, name pending Nebula's Q5): the same bet at two made-up books.
// Pure math and HTML (tested with node --test), plus start(doc) for the page. Math comes from odds.js and ev.js.
// Practice only: fictional book names ("Book A" / "Book B"), no real prices, no links, nothing is placed.
// The win % is always the user's own guess: every answer says so.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./odds.js'), require('./ev.js'), require('./render.js'));
  else { root.BL = root.BL || {}; root.BL.compare = factory(root.BL.odds, root.BL.ev, root.BL.render); }
})(this, function (odds, ev, render) {
  'use strict';
  var esc = render.esc;
  var BET_TYPES = ['Moneyline', 'Spread', 'Total']; // label only in v1
  var BOOKS = ['Book A', 'Book B'];
  var STAKE = 100;
  var CAVEAT = 'If your guess is wrong, this answer changes.';

  // The numbers for one price on a $100 basis. p is 0..1.
  function priceRow(o, p) {
    return { odds: o, profit: odds.profit(o, STAKE), breakEven: odds.breakEven(o), value: ev.expectedValue(o, STAKE, p) };
  }

  // Text inputs in; numbers, a verdict and the caveat (or one friendly error) out.
  // field = which input is wrong ('a', 'b' or 'pct') so the page can mark it.
  // better = index of the higher-paying price (-1 if they pay the same); clears = your guess beats its break-even.
  // The "Better price" tag only shows when clears is true, so the table never contradicts "neither price clears".
  function compare(betType, aText, bText, pctText) {
    var a = odds.parseAmericanOdds(aText);
    if (a === null) return { ok: false, field: 'a', error: odds.ODDS_ERROR };
    var b = odds.parseAmericanOdds(bText);
    if (b === null) return { ok: false, field: 'b', error: odds.ODDS_ERROR };
    var p = ev.parsePct(pctText);
    if (p === null) return { ok: false, field: 'pct', error: ev.PCT_ERROR };
    var rows = [priceRow(a, p), priceRow(b, p)];
    // Same payout (e.g. −110 and −110, or −100 and +100) = no better price.
    var same = Math.abs(rows[0].profit - rows[1].profit) < 1e-9;
    var better = same ? -1 : rows[0].profit > rows[1].profit ? 0 : 1;
    var best = rows[same ? 0 : better];
    var guess = Math.round(p * 1000) / 10 + '%';
    var clears = p > best.breakEven, verdict;
    if (!clears) verdict = 'At your guess, neither price clears break-even.';
    else if (same) verdict = 'At your ' + guess + ' guess, both prices pay the same: each needs ' + odds.formatPct(best.breakEven) + ' to break even.';
    else verdict = 'At your ' + guess + ' guess, ' + odds.formatOdds(best.odds) + ' is the better price: it needs only ' + odds.formatPct(best.breakEven) + ' to break even.';
    return { ok: true, betType: BET_TYPES.indexOf(betType) >= 0 ? betType : BET_TYPES[0], p: p, rows: rows, better: better, clears: clears, verdict: verdict, caveat: CAVEAT };
  }

  // ---- HTML ----
  function formHtml() {
    return '<div class="card compare-card" id="compare-card">' +
      '<div class="field"><label for="cmp-type">Bet type</label><select id="cmp-type">' +
      BET_TYPES.map(function (t) { return '<option>' + t + '</option>'; }).join('') + '</select></div>' +
      '<div class="compare-prices">' +
      '<div class="field"><label for="cmp-a">Price at Book A</label><input id="cmp-a" type="text" inputmode="text" autocomplete="off" placeholder="-110"></div>' +
      '<div class="field"><label for="cmp-b">Price at Book B</label><input id="cmp-b" type="text" inputmode="text" autocomplete="off" placeholder="+105"></div></div>' +
      '<div class="field"><label for="cmp-pct">Your estimated chance it wins (%)</label><input id="cmp-pct" type="text" inputmode="decimal" autocomplete="off" placeholder="55" aria-describedby="cmp-pct-note">' +
      '<p class="small muted" id="cmp-pct-note">This is your guess, not a fact.</p></div>' +
      '<div id="cmp-out" aria-live="polite">' + resultHtml(null) + '</div>' +
      '<p class="small muted">Made-up books and practice prices only. Nothing here places a bet.</p></div>';
  }

  // r = compare(...) result, or null before anything is typed.
  function resultHtml(r) {
    if (!r) return '<p class="small muted">Type both prices and your estimated chance to compare them.</p>';
    if (!r.ok) return '<p class="import-msg error">' + esc(r.error) + '</p>';
    function cells(fn, cls) {
      return r.rows.map(function (x) { return '<td class="num' + (cls ? ' ' + cls : '') + '">' + esc(fn(x)) + '</td>'; }).join('');
    }
    var head = BOOKS.map(function (name, i) {
      return '<th scope="col">' + name + ' <span class="compare-odds">' + esc(odds.formatOdds(r.rows[i].odds)) + '</span>' +
        (r.clears && r.better === i ? '<span class="compare-best">Better price</span>' : '') + '</th>';
    }).join('');
    return '<p class="small">Same ' + esc(r.betType) + ' bet, two made-up prices, on a $100 bet.</p>' +
      '<table class="be-table compare-table"><thead><tr><th scope="col"><span class="visually-hidden">On $100</span></th>' + head + '</tr></thead><tbody>' +
      '<tr><th scope="row">Profit on $100</th>' + cells(function (x) { return odds.formatMoney(x.profit); }) + '</tr>' +
      '<tr><th scope="row">' + render.term('break-even', 'Break-even') + '</th>' + cells(function (x) { return odds.formatPct(x.breakEven); }, 'be') + '</tr>' +
      '<tr><th scope="row">' + render.term('ev', 'Estimated value per $100') + '</th>' + cells(function (x) { return ev.signedMoney(x.value); }) + '</tr></tbody></table>' +
      '<p class="compare-verdict">' + esc(r.verdict) + '</p>' +
      '<p class="learn learn-line" role="note">🧠 ' + esc(r.caveat) + '</p>';
  }

  // ---- DOM ----
  function start(doc) {
    var mount = doc.getElementById('compare-mount');
    if (!mount) return null;
    mount.innerHTML = formHtml();
    var ids = { a: 'cmp-a', b: 'cmp-b', pct: 'cmp-pct' };
    function v(id) { return doc.getElementById(id).value; }
    function update() {
      var empty = v('cmp-a').trim() === '' && v('cmp-b').trim() === '' && v('cmp-pct').trim() === '';
      var r = empty ? null : compare(v('cmp-type'), v('cmp-a'), v('cmp-b'), v('cmp-pct'));
      Object.keys(ids).forEach(function (k) {
        var el = doc.getElementById(ids[k]);
        if (r && !r.ok && r.field === k) el.setAttribute('aria-invalid', 'true'); else el.removeAttribute('aria-invalid');
      });
      doc.getElementById('cmp-out').innerHTML = resultHtml(r);
    }
    function onChange(e) { if (e.target && /^cmp-(type|a|b|pct)$/.test(e.target.id)) update(); }
    mount.addEventListener('input', onChange);
    mount.addEventListener('change', onChange);
    return { update: update };
  }

  return { BET_TYPES: BET_TYPES, BOOKS: BOOKS, CAVEAT: CAVEAT, compare: compare, formHtml: formHtml, resultHtml: resultHtml, start: start };
});

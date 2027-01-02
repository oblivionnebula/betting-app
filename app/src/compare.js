// Calculators > "Compare two prices" (spec E5, name pending Nebula's Q5): the same bet at two made-up books.
// Pure math and HTML (tested with node --test), plus start(doc) for the page. Math comes from odds.js and ev.js.
// Practice only: fictional book names ("Book A" / "Book B"), no real prices, no links, nothing is placed.
// The win % is always the user's own guess: every answer says so.
// Also "Same bet, two lines" (spec E11): one bet at two different lines, Win/Push/Loss by final score. Made-up teams only.
// E11b: a made-up game board at the top of that card; tapping a line fills Bet, Line A and its price (nothing saved).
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

  // ---- "Same bet, two lines" (spec E11): one bet at two different numbers, graded final score by final score ----
  // No win % and no "better bet" verdict: that needs a guess of how often games land in between (spec Q2).
  var MINUS = '−';
  var LINE_KINDS = ['spread', 'over', 'under'];
  var LINE_ERROR_SPREAD = 'Spread lines look like −2.5 or +3: a sign, then a whole number or .5, up to 30.';
  var LINE_ERROR_TOTAL = 'Totals look like 44.5 or 45: a whole number or .5, from 1 to 100.';
  var SAME_LINE_ERROR = 'Pick two different lines. For one line at two prices, use Compare two prices above.';
  var GAP_ERROR = 'Keep the two lines within 3 points of each other.';
  var MAX_GAP = 3;
  var LINES_CAVEAT = 'Which is the better deal depends on how often games land on the numbers in between. That\'s an estimate, and it can be wrong.';

  function lineKind(kind) { return LINE_KINDS.indexOf(kind) >= 0 ? kind : 'spread'; }

  // "−2.5", "+3", "0" (spread) or "44.5" (totals) -> number, or null. Whole numbers or .5 only.
  function parseLine(text, kind) {
    if (typeof text !== 'string') return null;
    var s = text.trim().replace(/[−–—]/g, '-').replace(/\s+/g, '');
    var m = /^([+-]?)(\d+)(\.5)?$/.exec(s);
    if (!m) return null;
    var n = Number(m[2]) + (m[3] ? 0.5 : 0);
    if (lineKind(kind) === 'spread') {
      if (n === 0) return 0;
      if (!m[1] || n > 30) return null;
      return m[1] === '-' ? -n : n;
    }
    if (m[1] || n < 1 || n > 100) return null;
    return n;
  }

  function lineLabel(kind, L) {
    if (kind === 'over') return 'Over ' + L;
    if (kind === 'under') return 'Under ' + L;
    return L === 0 ? '0' : L < 0 ? MINUS + Math.abs(L) : '+' + L;
  }

  // Outcome x: spread = Team A points − Team B points; totals = both teams' points. Same rule as slip.gradeLeg.
  function gradeLine(kind, L, x) {
    var d = kind === 'over' ? x - L : kind === 'under' ? L - x : x + L;
    return d > 0 ? 'win' : d < 0 ? 'loss' : 'push';
  }

  function outcomeLabel(kind, x) {
    if (kind !== 'spread') return x + ' total points';
    return x > 0 ? 'Team A wins by ' + x : x < 0 ? 'Team A loses by ' + Math.abs(x) : 'Tie game';
  }

  // field = which box is wrong: 'a', 'a-odds', 'b' or 'b-odds'.
  function compareLines(kind, aText, aOddsText, bText, bOddsText) {
    kind = lineKind(kind);
    var lineErr = kind === 'spread' ? LINE_ERROR_SPREAD : LINE_ERROR_TOTAL;
    var a = parseLine(aText, kind);
    if (a === null) return { ok: false, field: 'a', error: lineErr };
    var ao = odds.parseAmericanOdds(aOddsText);
    if (ao === null) return { ok: false, field: 'a-odds', error: odds.ODDS_ERROR };
    var b = parseLine(bText, kind);
    if (b === null) return { ok: false, field: 'b', error: lineErr };
    var bo = odds.parseAmericanOdds(bOddsText);
    if (bo === null) return { ok: false, field: 'b-odds', error: odds.ODDS_ERROR };
    if (a === b) return { ok: false, field: 'b', error: SAME_LINE_ERROR };
    if (Math.abs(a - b) > MAX_GAP) return { ok: false, field: 'b', error: GAP_ERROR };

    var lines = [[a, ao], [b, bo]].map(function (p) {
      return { line: p[0], label: lineLabel(kind, p[0]), odds: p[1], profit: odds.profit(p[1], STAKE), breakEven: odds.breakEven(p[1]) };
    });
    var t = lines.map(function (l) { return kind === 'spread' ? -l.line : l.line; });
    var lo = Math.ceil(Math.min(t[0], t[1])) - 1, hi = Math.floor(Math.max(t[0], t[1])) + 1;
    var rows = [], differ = [];
    for (var x = lo; x <= hi; x++) {
      var xx = x + 0; // never "-0"
      var results = lines.map(function (l) { return gradeLine(kind, l.line, xx); });
      var money = lines.map(function (l, i) { return results[i] === 'win' ? l.profit : results[i] === 'loss' ? -STAKE : 0; });
      var row = { x: xx, label: outcomeLabel(kind, xx), results: results, money: money };
      rows.push(row);
      if (results[0] !== results[1]) differ.push(row.label);
    }
    // Friendlier number: spread and Under = the higher line; Over = the lower line.
    var friendlier = kind === 'over' ? (a < b ? 0 : 1) : (a > b ? 0 : 1);
    var F = lines[friendlier], O = lines[1 - friendlier];
    var priceNote = F.profit >= O.profit - 1e-9
      ? F.label + ' is the friendlier number and pays at least as much, so it is never worse here.'
      : F.label + ' is the friendlier number but costs more: ' + F.label + ' at ' + odds.formatOdds(F.odds) + ' needs ' + odds.formatPct(F.breakEven) +
        ' to break even; ' + O.label + ' at ' + odds.formatOdds(O.odds) + ' needs ' + odds.formatPct(O.breakEven) + '.';
    return {
      ok: true, kind: kind, lines: lines, rows: rows, differ: differ, friendlier: friendlier,
      summary: 'Different results only when: ' + differ.join(', ') + '. Every other final score gives the same result on both.',
      priceNote: priceNote, caveat: LINES_CAVEAT
    };
  }

  var LINES_LEARN = '<ul>' +
    '<li>Same bet, different ' + render.term('line', 'line') + ' = a different bet.</li>' +
    '<li>Team A ' + MINUS + '2.5 wins if Team A wins by 3 or more. Team A ' + MINUS + '3.5 needs 4 or more.</li>' +
    '<li>Team A wins by exactly 3: ' + MINUS + '2.5 wins, ' + MINUS + '3 is a ' + render.term('push', 'push') + ' (money back), ' + MINUS + '3.5 loses.</li>' +
    '<li>The .5 is called the ' + render.term('half-point', 'hook') + '. It makes a tie with the line impossible.</li>' +
    '<li>A friendlier number usually comes at a worse price. Whether it\'s worth it depends on how often games land in between, and that\'s an estimate.</li></ul>';

  // ---- E11b: a made-up game board that fills Line A (spec docs/specs/e11b-game-board.md) ----
  // Made-up teams and prices only. One spread per game, for the first-listed team ("Team A"). The % is computed, never stored.
  var LINE_BOARD = [
    { game: 'RIV @ LAK', names: 'Riverton Comets at Lakeshore Owls', picks: [
      { id: 'g1-spread', kind: 'spread', team: 'RIV', line: -2.5, odds: -125, nearby: -3.5 },
      { id: 'g1-over', kind: 'over', line: 44.5, odds: -110, nearby: 45 },
      { id: 'g1-under', kind: 'under', line: 44.5, odds: -110, nearby: 45 }] },
    { game: 'HBR @ SPR', names: 'Harbor City Gulls at Springvale Elks', picks: [
      { id: 'g2-spread', kind: 'spread', team: 'HBR', line: 3.5, odds: -130, nearby: 2.5 },
      { id: 'g2-over', kind: 'over', line: 41, odds: -105, nearby: 40.5 },
      { id: 'g2-under', kind: 'under', line: 41, odds: -115, nearby: 41.5 }] },
    { game: 'NGT @ BAY', names: 'Northgate Foxes at Bayport Herons', picks: [
      { id: 'g3-spread', kind: 'spread', team: 'NGT', line: 7, odds: -110, nearby: 6.5 },
      { id: 'g3-over', kind: 'over', line: 47.5, odds: -120, nearby: 47 },
      { id: 'g3-under', kind: 'under', line: 47.5, odds: 100, nearby: 48 }] }
  ];
  var BOARD_DEFAULT_STATUS = 'Or skip this and type your own lines below.';

  // What goes in a Line box: spread keeps its sign (−2.5, +3.5); totals are just the number (44.5).
  function boxLine(kind, n) { return kind === 'spread' ? lineLabel('spread', n) : String(n); }
  // Button line 1: "RIV −2.5" or "Over 44.5".
  function pickLabel(p) { return p.kind === 'spread' ? p.team + ' ' + lineLabel('spread', p.line) : lineLabel(p.kind, p.line); }

  function findPick(id) {
    for (var g = 0; g < LINE_BOARD.length; g++) {
      for (var i = 0; i < LINE_BOARD[g].picks.length; i++) if (LINE_BOARD[g].picks[i].id === id) return LINE_BOARD[g].picks[i];
    }
    return null;
  }

  // pick = a LINE_BOARD pick, or null for the default text.
  function boardStatusText(pick) {
    if (!pick) return BOARD_DEFAULT_STATUS;
    var start = 'Line A is ' + pickLabel(pick) + ' at ' + odds.formatOdds(pick.odds) + '. ';
    return start + (pick.kind === 'spread' ? pick.team + ' is Team A. ' : '') +
      'Now type a nearby Line B, like ' + boxLine(pick.kind, pick.nearby) + ', and its price.';
  }

  // Screen-reader name for a board button: "RIV −2.5, price −125, break-even 55.6%".
  function pickAriaLabel(p) {
    return pickLabel(p) + ', price ' + odds.formatOdds(p.odds) + ', break-even ' + odds.formatPct(odds.breakEven(p.odds));
  }

  function lineBoardHtml() {
    var games = LINE_BOARD.map(function (g) {
      var buttons = g.picks.map(function (p) {
        return '<button type="button" class="ln-pick" id="ln-pick-' + p.id + '" data-pick="' + p.id + '" aria-pressed="false" aria-label="' + esc(pickAriaLabel(p)) + '">' +
          '<span class="ln-pick-line">' + esc(pickLabel(p)) + '</span>' +
          '<span class="ln-pick-price num">' + esc(odds.formatOdds(p.odds)) + ' · <span class="be">' + esc(odds.formatPct(odds.breakEven(p.odds))) + '</span></span>' +
          '<span class="ln-pick-tag" aria-hidden="true">Line A</span></button>';
      }).join('');
      return '<div class="ln-game" role="group" aria-label="' + esc(g.game) + '">' +
        '<p class="ln-game-code">' + esc(g.game) + '</p><p class="ln-game-names">' + esc(g.names) + '</p>' +
        '<div class="ln-picks">' + buttons + '</div></div>';
    }).join('');
    return '<div class="ln-board-wrap">' +
      '<p class="eyebrow" id="ln-board-title">Pick a line from a game</p>' +
      '<p class="small muted">Example — made-up prices</p>' +
      '<p class="small ln-board-intro">Each game has a ' + render.term('spread', 'spread') + ' and a ' + render.term('total', 'total') + '. Tap one to fill in Line A.</p>' +
      '<div class="ln-board" role="group" aria-labelledby="ln-board-title">' + games + '</div>' +
      '<p id="ln-board-status" class="small muted" aria-live="polite">' + BOARD_DEFAULT_STATUS + '</p></div>';
  }

  function linesFormHtml() {
    function input(id, label, ph) {
      return '<div class="field"><label for="' + id + '">' + label + '</label><input id="' + id + '" type="text" inputmode="text" autocomplete="off" placeholder="' + ph + '"></div>';
    }
    return '<div class="card compare-card" id="lines-card">' + lineBoardHtml() +
      '<div class="field"><label for="ln-kind">Bet</label><select id="ln-kind">' +
      '<option value="spread">Spread (Team A)</option><option value="over">Total: Over</option><option value="under">Total: Under</option></select></div>' +
      '<div class="compare-prices">' + input('ln-a', 'Line A', '-2.5') + input('ln-a-odds', 'Price for line A', '-125') + '</div>' +
      '<div class="compare-prices">' + input('ln-b', 'Line B', '-3.5') + input('ln-b-odds', 'Price for line B', '+105') + '</div>' +
      '<div id="ln-out" aria-live="polite">' + linesResultHtml(null) + '</div>' +
      render.learnBox(LINES_LEARN, 'Learning moment') +
      '<p class="small muted">Made-up teams and practice prices only. Nothing here places a bet.</p></div>';
  }

  var RESULT_WORD = { win: 'Win', push: 'Push', loss: 'Loss' };

  // r = compareLines(...) result, or null before anything is typed.
  function linesResultHtml(r) {
    if (!r) return '<p class="small muted">Type two lines and their prices to see where they differ.</p>';
    if (!r.ok) return '<p class="import-msg error">' + esc(r.error) + '</p>';
    function cells(fn, cls) {
      return r.lines.map(function (l) { return '<td class="num' + (cls ? ' ' + cls : '') + '">' + esc(fn(l)) + '</td>'; }).join('');
    }
    var head = r.lines.map(function (l) {
      return '<th scope="col">' + esc(l.label) + ' <span class="compare-odds">' + esc(odds.formatOdds(l.odds)) + '</span></th>';
    }).join('');
    var body = r.rows.map(function (row) {
      var diff = r.differ.indexOf(row.label) >= 0;
      return '<tr' + (diff ? ' class="ln-differ"' : '') + '><th scope="row">' + esc(row.label) + '</th>' +
        row.results.map(function (res, i) {
          return '<td class="num ln-' + res + '">' + RESULT_WORD[res] + ' ' + esc(ev.signedMoney(row.money[i])) + '</td>';
        }).join('') + '</tr>';
    }).join('');
    return '<p class="small">Same bet at two made-up lines, on a $100 bet.</p>' +
      '<table class="be-table compare-table lines-table"><thead><tr><th scope="col"><span class="visually-hidden">On $100</span></th>' + head + '</tr></thead><tbody>' +
      '<tr><th scope="row">Profit on $100</th>' + cells(function (l) { return odds.formatMoney(l.profit); }) + '</tr>' +
      '<tr><th scope="row">' + render.term('break-even', 'Break-even') + '</th>' + cells(function (l) { return odds.formatPct(l.breakEven); }, 'be') + '</tr>' +
      body + '</tbody></table>' +
      '<p>' + esc(r.summary) + '</p>' +
      '<p class="compare-verdict">' + esc(r.priceNote) + '</p>' +
      '<p class="learn learn-line" role="note">🧠 ' + esc(r.caveat) + '</p>';
  }

  function startLines(doc) {
    var mount = doc.getElementById('lines-mount');
    if (!mount) return null;
    mount.innerHTML = linesFormHtml();
    var ids = { a: 'ln-a', 'a-odds': 'ln-a-odds', b: 'ln-b', 'b-odds': 'ln-b-odds' };
    function v(id) { return doc.getElementById(id).value; }
    function update() {
      var empty = Object.keys(ids).every(function (k) { return v(ids[k]).trim() === ''; });
      var r = empty ? null : compareLines(v('ln-kind'), v('ln-a'), v('ln-a-odds'), v('ln-b'), v('ln-b-odds'));
      Object.keys(ids).forEach(function (k) {
        var el = doc.getElementById(ids[k]);
        if (r && !r.ok && r.field === k) el.setAttribute('aria-invalid', 'true'); else el.removeAttribute('aria-invalid');
      });
      doc.getElementById('ln-out').innerHTML = linesResultHtml(r);
    }
    // E11b: only one board button is pressed at a time (pickId null = none).
    function setPressed(pickId) {
      Array.prototype.forEach.call(mount.querySelectorAll('.ln-pick'), function (b) {
        b.setAttribute('aria-pressed', b.getAttribute('data-pick') === pickId ? 'true' : 'false');
      });
      doc.getElementById('ln-board-status').textContent = boardStatusText(pickId ? findPick(pickId) : null);
    }
    // Setting .value fires no input event, so this updates the results itself. Line B and its price keep what the user typed.
    function pickLine(p) {
      doc.getElementById('ln-kind').value = p.kind;
      doc.getElementById('ln-a').value = boxLine(p.kind, p.line);
      doc.getElementById('ln-a-odds').value = odds.formatOdds(p.odds);
      setPressed(p.id);
      if (v('ln-b').trim() === '' && v('ln-b-odds').trim() === '') {
        // No errors for boxes the user hasn't reached yet (tap only; typing still runs update()).
        Object.keys(ids).forEach(function (k) { doc.getElementById(ids[k]).removeAttribute('aria-invalid'); });
        doc.getElementById('ln-out').innerHTML = linesResultHtml(null);
      } else update();
      doc.getElementById('ln-b').focus();
    }
    function onChange(e) {
      if (!e.target || !/^ln-(kind|a|a-odds|b|b-odds)$/.test(e.target.id)) return;
      // A hand edit to Bet, Line A or Price A means the board pick no longer matches: unpress it. Line B edits keep it.
      if (/^ln-(kind|a|a-odds)$/.test(e.target.id)) setPressed(null);
      update();
    }
    function onClick(e) {
      var btn = e.target && e.target.closest ? e.target.closest('.ln-pick') : null;
      var p = btn ? findPick(btn.getAttribute('data-pick')) : null;
      if (p) pickLine(p);
    }
    mount.addEventListener('input', onChange);
    mount.addEventListener('change', onChange);
    mount.addEventListener('click', onClick);
    return { update: update };
  }

  // ---- DOM ----
  function start(doc) {
    startLines(doc);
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

  return { BET_TYPES: BET_TYPES, BOOKS: BOOKS, CAVEAT: CAVEAT, compare: compare, formHtml: formHtml, resultHtml: resultHtml, start: start,
    LINE_KINDS: LINE_KINDS, LINE_ERROR_SPREAD: LINE_ERROR_SPREAD, LINE_ERROR_TOTAL: LINE_ERROR_TOTAL, SAME_LINE_ERROR: SAME_LINE_ERROR,
    GAP_ERROR: GAP_ERROR, LINES_CAVEAT: LINES_CAVEAT, parseLine: parseLine, compareLines: compareLines,
    linesFormHtml: linesFormHtml, linesResultHtml: linesResultHtml, startLines: startLines,
    LINE_BOARD: LINE_BOARD, lineBoardHtml: lineBoardHtml, boardStatusText: boardStatusText };
});

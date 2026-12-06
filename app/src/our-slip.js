// Our Slip tab (S1, Nebula 2026-12-06; spec docs/specs/s1-our-slip.md).
// Card A: Nebula's weekly parlay. She places it herself at her sportsbook; the app only keeps the record
//   (saved as a ticket with kind 'weekly' in fts.tickets.v1, shared with slip-ui.js through BL.slipTickets).
// Card B: the team's practice parlay from data/slips/*.json (window.BL_SLIPS, inlined by build.js). Not BetMGM prices.
// Nothing here places, sends or links a bet. Typed text goes through esc().
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('./odds.js'), require('./parlay.js'), require('./slip.js'), require('./render.js'), require('./teams.js'));
  } else { root.BL = root.BL || {}; root.BL.ourSlip = factory(root.BL.odds, root.BL.parlay, root.BL.slip, root.BL.render, root.BL.teams); }
})(this, function (odds, parlay, slip, render, teams) {
  'use strict';
  var esc = render.esc, term = render.term, money = parlay.formatMoney, MINUS = '−';
  var DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var RESULTS = { won: true, lost: true, push: true };
  var STATUS = { pending: 'Pending', partial: 'Partly graded', won: 'Won', lost: 'Lost', push: 'Push' };
  var TEAM_STATUS = { pending: 'Open', partial: 'Open', won: 'Won', lost: 'Lost', push: 'Push' };
  var BUDGET = slip.WEEK_BUDGET;

  var TEXT = {
    record: 'You place this bet yourself. The app only keeps the record.',
    savedHere: ' Saved on this device only.',
    noSave: 'This browser won\'t let the app save, so this record lasts until you close the page.',
    none: 'No parlay logged for this week yet.',
    needTwo: 'A parlay needs at least 2 legs.',
    stakeError: 'Enter an amount from $1 to $1,000.',
    overPlan: 'That\'s more than your $50–$100 weekly plan.',
    payoutError: 'The payout should be more than what you bet.',
    noLabel: 'Type what you picked.',
    saved: 'Saved. It\'s in Our Slip under this week.',
    practice: 'Practice — not a real bet. Not BetMGM prices.',
    everyLeg: 'Every leg must win. One miss and the whole ticket loses.',
    rule: 'How we pick it: ',
    notMeasured: 'Market\'s chance not measured (counted as 50%)',
    noTeam: 'No team parlay yet this week.',
    priceHidden: 'Price hidden on this version',
    pricesHidden: 'Prices hidden on this version'
  };

  // ---- Small helpers ----
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function ymd(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  // 'YYYY-MM-DD' as a local date (Date.parse would read it as UTC and shift it a day in the US).
  function parseYmd(s) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || ''));
    return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : null;
  }
  function weekOf(now) { return ymd(slip.weekStart(now || new Date())); }
  function dayText(d) { return MONTHS[d.getMonth()] + ' ' + d.getDate(); }
  // "Mon Nov 30 – Sun Dec 6"
  function weekRange(w) {
    var a = parseYmd(w);
    if (!a) return '';
    var b = new Date(a.getFullYear(), a.getMonth(), a.getDate() + 6);
    return DAYS[a.getDay()] + ' ' + dayText(a) + ' – ' + DAYS[b.getDay()] + ' ' + dayText(b);
  }
  function weekShort(w) { var a = parseYmd(w); return a ? dayText(a) : ''; }
  function signedMoney(n) { var r = Math.round(n * 100) / 100; return (r > 0 ? '+' : r < 0 ? MINUS : '') + money(Math.abs(r)); }
  function wholeMoney(n) { return Number.isInteger(n) ? '$' + n.toLocaleString('en-US') : money(n); }
  function comboOdds(american) { return odds.formatOdds(Math.round(american)); } // shown whole: −117.92 -> "−118"
  function priceHtml(o) { return '<span class="num">' + esc(odds.formatOdds(o)) + '</span> <span class="num be">' + esc(odds.formatPct(odds.breakEven(o))) + '</span>'; }
  function netClass(n) { return n > 0.004 ? 'hit' : n < -0.004 ? 'miss' : ''; }
  function chip(status, words) { return '<span class="chip st-' + status + '">' + words[status] + '</span>'; }

  // ---- Card B: team practice parlay (pure) ----
  // Leg markets in data/slips: "moneyline" | "spread" | "total" (old files say "who_wins" = moneyline).
  var KIND = { moneyline: 'Moneyline', spread: 'Spread', total: 'Total' };
  var UNMEASURED = 0.5; // a leg with market_chance null counts as 50% in the all-legs chance (shown as approximate)
  function homeCode(gameId) { var p = String(gameId || '').split('_'); return p[p.length - 1] || ''; }
  function sideOf(leg) { return leg.side === homeCode(leg.game_id) ? 'HOME' : 'AWAY'; }
  function hasLine(leg) { return typeof leg.line === 'number' && isFinite(leg.line); }
  // 'moneyline' | 'spread' | 'total', or null (unknown market, or a spread/total without a line: graded from the file only).
  function marketOf(leg) {
    var m = leg.market === 'who_wins' ? 'moneyline' : leg.market;
    if (m === 'moneyline') return m;
    if ((m === 'spread' || m === 'total') && hasLine(leg)) return m;
    return null;
  }
  function nickname(code) { var n = teams.get(code).name; return n.split(' ').pop() || code; }
  // "Jaguars +3.5", "Over 51.5"; '' for a moneyline.
  function lineText(leg) {
    var m = marketOf(leg);
    if (m === 'spread') return nickname(leg.side) + ' ' + slip.fmtLine(leg.line);
    if (m === 'total') { var s = String(leg.side || ''); return s.charAt(0).toUpperCase() + s.slice(1).toLowerCase() + ' ' + leg.line; }
    return '';
  }
  function lowerFirst(s) { return /^[A-Z][a-z]/.test(s) ? s.charAt(0).toLowerCase() + s.slice(1) : s; } // "One leg" -> "one leg", "QB" stays
  // The file's rule split into its first sentence and the rest.
  function splitRule(rule) {
    var s = String(rule || '').trim(), m = /^(.+?[.!?])\s+(?=[A-Z(])/.exec(s);
    return m ? { first: m[1], rest: s.slice(m[0].length) } : { first: s, rest: '' };
  }
  function priced(file) { return !!file && Array.isArray(file.legs) && file.legs.length > 0 && file.legs.every(function (l) { return odds.isValidAmericanOdds(l.price); }); }
  function byWeek(a, b) { return (a.season - b.season) || (a.week - b.week); }
  // "This week" = highest (season, week); the rest are the record.
  function splitWeeks(files) {
    var list = (Array.isArray(files) ? files : []).filter(function (f) { return f && f.schema === 'team-parlay-v1'; }).slice().sort(byWeek);
    return { current: list[list.length - 1] || null, past: list.slice(0, -1) };
  }

  // A file as a ticket shape, so slip.gradeTicket and slip.tally do the grading.
  function toTicket(f) {
    var legs = f.legs.map(function (l) {
      var m = marketOf(l);
      return { label: String(l.label || ''), market: m || 'other', odds: l.price, line: m && m !== 'moneyline' ? l.line : null,
        team: m === 'total' ? null : l.side || null, side: m === 'total' ? String(l.side).toUpperCase() : sideOf(l),
        gameId: l.game_id || null, game: null, kickoff: l.kickoff || null, result: RESULTS[l.result] ? l.result : 'pending' };
    });
    var n = priced(f) ? teamNumbers(f) : null;
    return { v: 1, no: 'team-' + f.season + '-' + f.week, createdAt: f.logged_at || '', type: 'parlay', stake: f.stake,
      american: n ? n.american : null, breakEven: n ? n.breakEven : null, payout: n ? f.stake * n.decimal : null, legs: legs };
  }
  // A leg's own result in the file wins over the score; non-NFL legs use only the file's result.
  function teamFinalFor(files, finalFor) {
    var skip = {};
    (files || []).forEach(function (f) {
      (f.legs || []).forEach(function (l) { if (RESULTS[l.result] || (l.sport && l.sport !== 'NFL')) skip[l.game_id] = true; });
    });
    return function (id) { return skip[id] || !finalFor ? null : finalFor(id); };
  }
  // { status, results, returned, net } for one file. Works without prices too (status only).
  function gradeTeam(f, finalFor) {
    var ff = teamFinalFor([f], finalFor), t = toTicket(f);
    if (priced(f)) {
      var g = slip.gradeTicket(t, ff);
      return { status: g.status, results: g.results, returned: g.returned, net: g.returned === null ? null : g.returned - g.staked };
    }
    var results = t.legs.map(function (l) { return slip.legResult(l, ff); });
    var status = results.indexOf('lost') >= 0 ? 'lost'
      : results.indexOf('pending') >= 0 ? (results.some(function (r) { return r !== 'pending'; }) ? 'partial' : 'pending')
      : results.indexOf('won') >= 0 ? 'won' : 'push';
    return { status: status, results: results, returned: null, net: null };
  }
  function measured(l) { return typeof l.market_chance === 'number' && isFinite(l.market_chance); }
  // The numbers in spec section 4. Null when any price is missing (public build without prices).
  // A leg with no measured market chance counts as 50%: allHit and avg100 are then approximate (approx: true, notes: the files' notes).
  function teamNumbers(f) {
    if (!priced(f)) return null;
    var decimal = f.legs.reduce(function (a, l) { return a * parlay.toDecimal(l.price); }, 1);
    var allHit = f.legs.reduce(function (a, l) { return a * (measured(l) ? l.market_chance : UNMEASURED); }, 1);
    var open = f.legs.filter(function (l) { return !measured(l); });
    return { decimal: decimal, american: parlay.toAmerican(decimal), profit100: 100 * (decimal - 1), breakEven: 1 / decimal,
      allHit: allHit, avg100: allHit * 100 * decimal - 100, approx: open.length > 0, unmeasured: open.length,
      notes: open.map(function (l) { return String(l.market_chance_note || '').trim(); }).filter(Boolean) };
  }
  // Practice record over every priced file (past + current).
  function teamRecord(files, finalFor) {
    var list = (files || []).filter(priced);
    return slip.tally(list.map(toTicket), teamFinalFor(list, finalFor));
  }

  // ---- Card A: Nebula's weekly parlay (pure) ----
  function checkStake(text) {
    var s = String(text === undefined || text === null ? '' : text).trim();
    var n = s === '' ? null : odds.parseStake(s);
    if (n === null || n < 1 || n > 1000) return { ok: false, error: TEXT.stakeError };
    return { ok: true, stake: n, overPlan: n > BUDGET.high };
  }
  // Optional: '' -> null. Otherwise must be a number above the stake.
  function checkPayout(text, stake) {
    var s = String(text === undefined || text === null ? '' : text).trim();
    if (s === '') return { ok: true, value: null };
    var n = odds.parseStake(s);
    if (n === null || !(n > stake)) return { ok: false, error: TEXT.payoutError };
    return { ok: true, value: n };
  }
  function cleanBook(text) { var s = String(text || '').trim().slice(0, 40); return s || null; }

  // Live summary for the form. Pays/Profit are null until the stake is valid; a typed payout replaces our math.
  function weeklySummary(legs, stakeText, payoutText) {
    if (!legs || legs.length < parlay.MIN_LEGS) return { ok: false, error: TEXT.needTwo };
    if (!legs.every(function (l) { return odds.isValidAmericanOdds(l.odds); })) return { ok: false, error: odds.ODDS_ERROR };
    var dec = legs.reduce(function (a, l) { return a * parlay.toDecimal(l.odds); }, 1);
    var out = { ok: true, decimal: dec, american: parlay.toAmerican(dec), breakEven: 1 / dec, payout: null, profit: null, overPlan: false, bookPayout: null };
    var st = checkStake(stakeText);
    if (!st.ok) return out;
    var bp = checkPayout(payoutText, st.stake);
    out.overPlan = st.overPlan;
    out.bookPayout = bp.ok ? bp.value : null;
    out.payout = out.bookPayout !== null ? out.bookPayout : st.stake * dec;
    out.profit = out.payout - st.stake;
    return out;
  }

  // A weekly record: slip.makeTicket(legs, 'parlay', stake, …) plus kind, book, weekOf, bookPayout.
  function makeWeekly(legs, form, now, rand, taken) {
    form = form || {};
    if (!legs || legs.length < parlay.MIN_LEGS) return { ok: false, error: TEXT.needTwo };
    for (var i = 0; i < legs.length; i++) if (!odds.isValidAmericanOdds(legs[i].odds)) return { ok: false, error: 'Leg ' + (i + 1) + ': ' + odds.ODDS_ERROR };
    var st = checkStake(form.stake);
    if (!st.ok) return st;
    var bp = checkPayout(form.payout, st.stake);
    if (!bp.ok) return bp;
    now = now || new Date();
    var r = slip.makeTicket(legs, 'parlay', String(st.stake), now, rand, taken);
    if (!r.ok) return r;
    r.ticket.kind = 'weekly';
    r.ticket.book = cleanBook(form.book);
    r.ticket.weekOf = weekOf(now);
    r.ticket.bookPayout = bp.value;
    return r;
  }

  function weeklyFor(list, w) { return slip.weeklyOnly(list).filter(function (t) { return t.weekOf === w; })[0] || null; }
  function isOpen(status) { return status === 'pending' || status === 'partial'; }
  // Past weeks (before `w`), newest first, with their grade.
  function pastWeeks(list, finalFor, w) {
    return slip.weeklyOnly(list).filter(function (t) { return typeof t.weekOf === 'string' && t.weekOf < w; })
      .sort(function (a, b) { return a.weekOf < b.weekOf ? 1 : a.weekOf > b.weekOf ? -1 : Date.parse(b.createdAt) - Date.parse(a.createdAt); })
      .map(function (t) { return { ticket: t, grade: slip.gradeTicket(t, finalFor) }; });
  }
  // "Week of Nov 23 · 3 legs · $50.00 · Lost −$50.00"
  function weekRowText(t, g) {
    var end = isOpen(g.status) ? STATUS[g.status] : STATUS[g.status] + ' ' + signedMoney(g.returned - g.staked);
    return 'Week of ' + weekShort(t.weekOf) + ' · ' + t.legs.length + ' legs · ' + money(t.stake) + ' · ' + end;
  }
  function season(list, finalFor) { return slip.tally(slip.weeklyOnly(list), finalFor); }

  // ---- HTML: Card A ----
  function summaryHtml(s) {
    if (!s.ok) return '<p class="small">' + esc(s.error) + '</p>';
    return '<dl class="os-sum">' +
      '<div><dt>' + term('combined-odds', 'Combined odds') + '</dt><dd class="num">' + esc(comboOdds(s.american)) + '</dd></div>' +
      '<div><dt>Needs to win ' + render.helpQ('break-even') + '</dt><dd class="num be">' + esc(odds.formatPct(s.breakEven)) + '</dd></div>' +
      '<div><dt>' + term('payout', 'Pays if all win') + '</dt><dd class="num">' + (s.payout === null ? '—' : esc(money(s.payout))) + '</dd></div>' +
      '<div><dt>Profit</dt><dd class="num">' + (s.profit === null ? '—' : esc(money(s.profit))) + '</dd></div></dl>';
  }
  function stakeNoteHtml(text) {
    if (String(text || '').trim() === '') return '';
    var st = checkStake(text);
    if (!st.ok) return '<p class="os-msg error">' + esc(st.error) + '</p>';
    return st.overPlan ? '<p class="warn">' + esc(TEXT.overPlan) + '</p>' : '';
  }
  function legPctHtml(text) {
    var o = odds.parseAmericanOdds(text);
    return o === null ? '<span class="muted">—</span>' : priceHtml(o);
  }
  function formHtml(form, slipCount) {
    var h = '<div class="os-form" id="os-form"><h3 id="os-form-title" tabindex="-1">Log your parlay</h3>';
    h += '<p class="eyebrow">' + term('leg', 'Legs') + '</p>';
    h += '<div class="os-row"><button type="button" class="btn btn-secondary" id="os-use-slip"' + (slipCount ? '' : ' disabled') + '>Use the legs in my slip (' + slipCount + ')</button></div>';
    if (!slipCount) h += '<p class="small">Your slip is empty. Tap + on any game to add a pick.</p>';
    if (form.legs.length) {
      h += '<ol class="os-legs">' + form.legs.map(function (l, i) {
        return '<li><p class="os-leg-label">' + esc(l.label) + '</p>' + (l.game ? '<p class="small">' + esc(l.game) + '</p>' : '') +
          '<div class="field"><label for="os-leg-odds-' + i + '">Odds on your ticket</label><div class="os-odds-row">' +
          '<input id="os-leg-odds-' + i + '" type="text" inputmode="text" autocomplete="off" data-os-leg="' + i + '" value="' + esc(l.oddsText) + '">' +
          '<span id="os-leg-pct-' + i + '">' + legPctHtml(l.oddsText) + '</span></div></div>' +
          '<button type="button" class="btn btn-ghost os-leg-remove" data-os-leg="' + i + '" aria-label="Remove ' + esc(l.label) + '">Remove</button></li>';
      }).join('') + '</ol>';
    }
    h += '<p class="eyebrow">Add a leg by hand</p>' +
      '<div class="field"><label for="os-hand-label">What you picked</label><input id="os-hand-label" type="text" autocomplete="off" placeholder="e.g. Packers to win" value="' + esc(form.handLabel) + '"></div>' +
      '<div class="field"><label for="os-hand-odds">Odds</label><input id="os-hand-odds" type="text" inputmode="text" autocomplete="off" placeholder="e.g. −150" value="' + esc(form.handOdds) + '"></div>' +
      '<div class="os-row"><button type="button" class="btn btn-secondary" id="os-hand-add">Add leg</button></div>' +
      '<p id="os-leg-msg" class="os-msg' + (form.legErr ? ' error' : '') + '" role="status" aria-live="polite">' + esc(form.legMsg || '') + '</p>';
    h += '<div class="field"><label for="os-stake">' + term('stake', 'How much you bet') + ' ($)</label>' +
      '<input id="os-stake" type="text" inputmode="decimal" autocomplete="off" placeholder="50" value="' + esc(form.stake) + '">' +
      '<p class="small">Your plan: $50–$100 a week.</p><div id="os-stake-note" aria-live="polite">' + stakeNoteHtml(form.stake) + '</div></div>';
    h += '<div class="field"><label for="os-book">Sportsbook (optional)</label>' +
      '<input id="os-book" type="text" maxlength="40" autocomplete="off" placeholder="Where you placed it" value="' + esc(form.book) + '"></div>';
    h += '<div class="field"><label for="os-payout">Payout on your ticket (optional)</label>' +
      '<p class="small">Sportsbooks round a little differently. If your ticket shows a payout, type it here and we\'ll use it.</p>' +
      '<input id="os-payout" type="text" inputmode="decimal" autocomplete="off" value="' + esc(form.payout) + '"></div>';
    h += '<div id="os-summary" aria-live="polite">' + summaryHtml(weeklySummary(form.legs, form.stake, form.payout)) + '</div>';
    h += '<div class="os-row"><button type="button" class="btn btn-primary" id="os-save">Save to Our Slip</button>' +
      '<button type="button" class="btn btn-secondary" id="os-cancel">Cancel</button></div>' +
      '<p id="os-form-msg" class="os-msg error" role="status" aria-live="polite">' + esc(form.msg || '') + '</p>';
    return h + '</div>';
  }
  function loggedHtml(t, finalFor, confirming) {
    var g = slip.gradeTicket(t, finalFor), no = esc(t.no);
    var h = '<article class="os-logged" data-os-ticket="' + no + '">' +
      '<div class="os-status-row"><span>Week of ' + esc(weekShort(t.weekOf)) + '</span>' + chip(g.status, STATUS) + '</div>' +
      '<p class="small">Sportsbook: ' + (t.book ? esc(t.book) : 'not noted') + '</p>';
    h += '<ol class="os-legs">' + t.legs.map(function (l, i) {
      var r = g.results[i], manual = !l.gameId || l.market === 'prop';
      var li = '<li><div class="os-leg-top"><span class="os-leg-label">' + esc(l.label) + '</span>' + chip(r, STATUS) + '</div>' +
        '<p class="small">' + (l.game ? esc(l.game) + ' · ' : '') + priceHtml(l.odds) + '</p>';
      if (manual) {
        li += '<div class="tk-grade-row" role="group" aria-label="Result for ' + esc(l.label) + '">' + ['won', 'lost', 'push'].map(function (x) {
          return '<button type="button" class="btn btn-secondary tk-grade os-grade" data-os-ticket="' + no + '" data-os-leg="' + i + '" data-result="' + x + '" aria-pressed="' + (l.result === x) + '">' + STATUS[x] + '</button>';
        }).join('') + '</div>';
      } else if (r === 'pending') li += '<p class="small muted">Grades itself when the final score is in.</p>';
      return li + '</li>';
    }).join('') + '</ol>';
    var pays = typeof t.bookPayout === 'number' ? t.bookPayout : t.payout;
    h += '<dl class="os-sum"><div><dt>' + term('stake', 'Stake') + '</dt><dd class="num">' + esc(money(t.stake)) + '</dd></div>' +
      (g.returned === null
        ? '<div><dt>' + term('payout', 'Pays if all win') + '</dt><dd class="num">' + esc(money(pays)) + '</dd></div>'
        : '<div><dt>Returned</dt><dd class="num">' + esc(money(g.returned)) + '</dd></div>' +
          '<div><dt>Net</dt><dd class="num ' + netClass(g.returned - g.staked) + '">' + esc(signedMoney(g.returned - g.staked)) + '</dd></div>') + '</dl>';
    h += confirming === t.no
      ? '<div class="tk-confirm" role="group" aria-label="Delete this week\'s record?"><p>Delete this week\'s record for good?</p>' +
        '<button type="button" class="btn btn-secondary os-del-yes" data-os-ticket="' + no + '">Yes, delete</button>' +
        '<button type="button" class="btn btn-ghost os-del-no" data-os-ticket="' + no + '">Keep it</button></div>'
      : '<button type="button" class="btn btn-ghost os-del" data-os-ticket="' + no + '">Delete</button>';
    return h + '</article>';
  }
  // m: { list, finalFor, now, saved, isPublic, form (null = closed), slipCount, confirming, msg }
  function mineHtml(m) {
    var w = weekOf(m.now), list = m.list || [], ff = m.finalFor || null;
    var h = '<section class="card os-card" aria-labelledby="os-mine-title"><h2 id="os-mine-title" tabindex="-1">' + (m.isPublic ? 'Your weekly parlay' : 'Nebula\'s weekly parlay') + '</h2>';
    h += '<p class="small">' + esc(TEXT.record + (m.saved === false ? ' ' + TEXT.noSave : TEXT.savedHere)) + '</p>';
    h += '<p class="eyebrow">This week · ' + esc(weekRange(w)) + '</p>';
    var cur = weeklyFor(list, w);
    if (cur) h += loggedHtml(cur, ff, m.confirming);
    else if (m.form) h += formHtml(m.form, m.slipCount || 0);
    else h += '<p class="empty">' + TEXT.none + '</p><div class="os-row"><button type="button" class="btn btn-primary" id="os-log">Log this week\'s parlay</button></div>';
    h += '<p id="os-saved" class="os-msg" role="status" aria-live="polite">' + esc(m.msg || '') + '</p>';
    var past = pastWeeks(list, ff, w), open = past.filter(function (p) { return isOpen(p.grade.status); });
    if (open.length) h += '<h3>Still open</h3>' + open.map(function (p) { return loggedHtml(p.ticket, ff, m.confirming); }).join('');
    var s = season(list, ff);
    h += '<h3>Season so far</h3>';
    if (!slip.weeklyOnly(list).length) return h + '<p class="empty">No weeks logged yet.</p></section>';
    h += '<p class="os-big num ' + netClass(s.net) + '">' + esc(signedMoney(s.net)) + '</p>' +
      '<p>Record <span class="num">' + s.won + '–' + s.lost + '–' + s.push + '</span> (won–lost–push) · <span class="num">' + esc(money(s.staked)) + '</span> bet</p>';
    if (s.open) h += '<p class="small">' + s.open + ' still open.</p>';
    if (past.length) h += '<ul class="os-weeks">' + past.map(function (p) { return '<li>' + esc(weekRowText(p.ticket, p.grade)) + '</li>'; }).join('') + '</ul>';
    return h + '</section>';
  }

  // ---- HTML: Card B ----
  function allHitText(n) { return (n.approx ? 'about ' : '') + odds.formatPct(n.allHit); }
  function approxText(n) {
    return 'Approximate: ' + (n.unmeasured === 1 ? 'one leg has no measured market chance, so it counts as 50%.' : n.unmeasured + ' legs have no measured market chance, so each counts as 50%.') +
      (n.notes.length ? ' ' + n.notes.join(' ') : '');
  }
  function teamHtml(files, finalFor) {
    var h = '<section class="card os-card" aria-labelledby="os-team-title"><div class="os-title-row"><h2 id="os-team-title">Team practice parlay</h2><span class="chip chip-wait">Practice</span></div>';
    h += '<p class="small">' + esc(TEXT.practice) + '</p>';
    var wk = splitWeeks(files), f = wk.current;
    if (!f) return h + '<p class="empty">' + TEXT.noTeam + '</p></section>';
    var g = gradeTeam(f, finalFor), n = teamNumbers(f);
    h += '<div class="os-status-row"><span>Week ' + esc(f.week) + ' · ' + esc(f.season) + '</span>' + chip(g.status, TEAM_STATUS) + '</div>';
    h += '<ol class="os-legs">' + f.legs.map(function (l, i) {
      var r = g.results[i];
      var m = marketOf(l), line = lineText(l);
      return '<li><div class="os-leg-top"><span class="os-leg-label">' + esc(l.label) + '</span>' + chip(r, TEAM_STATUS) + '</div>' +
        (m ? '<p class="small os-kind">' + term(m, KIND[m]) + (line ? ' · <span class="num">' + esc(line) + '</span>' : '') + '</p>' : '') +
        '<p class="small">' + (odds.isValidAmericanOdds(l.price) ? priceHtml(l.price) : TEXT.priceHidden) + '</p>' +
        (measured(l) ? '<p class="small">' + term('implied-probability', 'Market\'s chance') + ' <span class="num">' + esc(odds.formatPct(l.market_chance)) + '</span></p>'
          : '<p class="small muted">' + esc(TEXT.notMeasured) + '</p>') +
        (l.kickoff ? '<p class="small">' + esc(slip.whenText(l.kickoff)) + '</p>' : '') + '</li>';
    }).join('') + '</ol>';
    if (n) {
      h += '<dl class="os-sum">' +
        '<div><dt>' + term('combined-odds', 'Combined odds') + '</dt><dd class="num">' + esc(comboOdds(n.american)) + '</dd></div>' +
        '<div><dt>' + esc(wholeMoney(f.stake)) + ' wins</dt><dd class="num">' + esc(money(f.stake * (n.decimal - 1))) + '</dd></div>' +
        '<div><dt>Needs to win ' + render.helpQ('break-even') + '</dt><dd class="num be">' + esc(odds.formatPct(n.breakEven)) + '</dd></div>' +
        '<div><dt>Market\'s chance all ' + f.legs.length + ' hit' + (n.approx ? ' (approximate)' : '') + '</dt><dd class="num">' + esc(allHitText(n)) + '</dd></div></dl>';
      if (n.approx) h += '<p class="small os-approx">' + esc(approxText(n)) + '</p>';
    } else h += '<p class="small">' + TEXT.pricesHidden + '</p>';
    h += '<div class="warn-box" role="note"><p>' + esc(TEXT.everyLeg) + '</p></div>';
    var rule = splitRule(f.rule);
    if (rule.first) {
      h += '<p class="small os-rule">' + esc(TEXT.rule + lowerFirst(rule.first)) + '</p>';
      if (rule.rest) h += render.moreHtml(render.moreId('os-rule-' + f.season + '-' + f.week), '<p class="small">' + esc(rule.rest) + '</p>');
    }
    if (n) {
      var below = n.allHit < n.breakEven;
      var body = '<p>' + esc('The market\'s chance (' + allHitText(n) + (n.approx ? ', approximate' : '') + ') is ' + (below ? 'below' : 'above') + ' what this ticket needs (' +
        odds.formatPct(n.breakEven) + '). If the market is right, a $100 ticket like this ' + (below ? 'loses' : 'makes') + ' about ' +
        money(Math.abs(Math.round(n.avg100 * 100) / 100)) + ' on average' + (n.approx ? ' (approximate, using the 50% stand-in)' : '') + '.' +
        (below ? ' That gap is the house edge stacking up on every leg.' : '')) + '</p>';
      h += render.moreHtml(render.moreId('os-team-' + f.season + '-' + f.week), render.learnBox(body, 'What this means'));
    }
    h += '<h3>Practice record</h3>';
    if (!n) return h + '<p class="small">' + TEXT.pricesHidden + '</p></section>';
    var r = teamRecord(wk.past.concat([f]), finalFor);
    h += '<p><span class="num">' + r.won + '–' + r.lost + '–' + r.push + '</span> · Net per $100 ticket: <span class="num ' + netClass(r.net) + '">' +
      esc(signedMoney(r.net)) + '</span>' + (r.open ? ' · ' + r.open + ' open' : '') + '</p>';
    var past = wk.past.slice().reverse();
    if (past.length) {
      h += '<ul class="os-weeks">' + past.map(function (p) {
        var pg = gradeTeam(p, finalFor);
        var end = isOpen(pg.status) || pg.net === null ? TEAM_STATUS[pg.status] : TEAM_STATUS[pg.status] + ' ' + signedMoney(pg.net);
        return '<li>' + esc('Week ' + p.week + ' · ' + p.legs.length + ' legs · ' + end) + '</li>';
      }).join('') + '</ul>';
    }
    return h + '</section>';
  }

  // ---- Browser wiring ----
  function start(doc) {
    var BL = window.BL, mine = doc.getElementById('ourslip-mine'), team = doc.getElementById('ourslip-team');
    if (!mine || !team) return;
    var memory = [];
    var api = BL.slipTickets || { list: function () { return memory; }, add: function (t) { memory.push(t); }, remove: function (no) { memory = memory.filter(function (x) { return x.no !== no; }); },
      setResult: function () {}, onChange: function () {}, saved: function () { return false; }, finalFor: function () { return null; } };
    var store = BL.slipStore, files = window.BL_SLIPS || [];
    var ui = { form: null, confirming: null, msg: '' };
    function newForm() { return { legs: [], stake: '', book: '', payout: '', handLabel: '', handOdds: '', legMsg: '', legErr: false, msg: '' }; }

    function draw() {
      var active = doc.activeElement, id = active && mine.contains(active) ? active.id : null;
      mine.innerHTML = mineHtml({ list: api.list(), finalFor: api.finalFor, now: new Date(), saved: api.saved(), isPublic: !!window.BL_PUBLIC,
        form: ui.form, slipCount: store ? store.legs.length : 0, confirming: ui.confirming, msg: ui.msg });
      team.innerHTML = teamHtml(files, api.finalFor);
      if (id) focus('#' + id);
    }
    function focus(sel) { var el = mine.querySelector(sel); if (el) el.focus(); }
    function legMsg(text, isErr) { ui.form.legMsg = text || ''; ui.form.legErr = !!isErr; }
    function addFormLeg(leg) {
      var err = slip.checkAdd(ui.form.legs, leg);
      if (err) return err;
      leg.oddsText = odds.formatOdds(leg.odds);
      ui.form.legs.push(leg);
      return null;
    }
    function copyLeg(l) {
      var c = {}; Object.keys(l).forEach(function (k) { c[k] = l[k]; });
      return c;
    }
    function refreshSummary() {
      var box = doc.getElementById('os-summary');
      if (box) box.innerHTML = summaryHtml(weeklySummary(ui.form.legs, ui.form.stake, ui.form.payout));
    }

    function onClick(e) {
      var b = e.target.closest('button');
      if (!b || !mine.contains(b)) return;
      var no = b.getAttribute('data-os-ticket'), i = Number(b.getAttribute('data-os-leg'));
      if (b.id === 'os-log') { ui.form = newForm(); ui.msg = ''; draw(); return focus('#os-form-title'); }
      if (b.id === 'os-cancel') { ui.form = null; draw(); return focus('#os-log'); }
      if (b.id === 'os-use-slip') {
        var err = null;
        (store ? store.legs : []).forEach(function (l) { var x = addFormLeg(copyLeg(l)); if (x && x !== slip.DUPLICATE) err = err || x; }); // the slip itself is unchanged
        legMsg(err, !!err); draw(); return focus('#os-use-slip');
      }
      if (b.id === 'os-hand-add') {
        var label = ui.form.handLabel.trim(), o = odds.parseAmericanOdds(ui.form.handOdds);
        if (!label) { legMsg(TEXT.noLabel, true); draw(); return focus('#os-hand-label'); }
        if (o === null) { legMsg(odds.ODDS_ERROR, true); draw(); return focus('#os-hand-odds'); }
        var e2 = addFormLeg(slip.propLeg({ label: label, odds: o, key: 'hand|' + label.toLowerCase() }));
        if (e2) { legMsg(e2, true); draw(); return focus('#os-hand-label'); }
        ui.form.handLabel = ''; ui.form.handOdds = ''; legMsg('Added ' + label + '.', false);
        draw(); return focus('#os-hand-label');
      }
      if (b.matches('.os-leg-remove')) {
        ui.form.legs.splice(i, 1); legMsg('Leg removed.', false); draw();
        return focus(ui.form.legs.length ? '.os-leg-remove[data-os-leg="' + Math.min(i, ui.form.legs.length - 1) + '"]' : '#os-use-slip:not([disabled]), #os-hand-label');
      }
      if (b.id === 'os-save') {
        var r = makeWeekly(ui.form.legs, ui.form, new Date(), null, api.list().map(function (t) { return t.no; }));
        if (!r.ok) { ui.form.msg = r.error; draw(); return focus('#os-save'); }
        ui.form = null; ui.msg = TEXT.saved;
        api.add(r.ticket); draw(); return focus('#os-mine-title');
      }
      if (b.matches('.os-grade')) {
        var res = b.getAttribute('data-result');
        api.setResult(no, i, res); draw();
        return focus('.os-grade[data-os-ticket="' + CSS.escape(no) + '"][data-os-leg="' + i + '"][data-result="' + res + '"]');
      }
      if (b.matches('.os-del')) { ui.confirming = no; draw(); return focus('.os-del-no'); }
      if (b.matches('.os-del-no')) { ui.confirming = null; draw(); return focus('.os-del[data-os-ticket="' + CSS.escape(no) + '"]'); }
      if (b.matches('.os-del-yes')) { ui.confirming = null; ui.msg = ''; api.remove(no); draw(); return focus(mine.querySelector('#os-log') ? '#os-log' : '#os-mine-title'); }
    }
    function onInput(e) {
      var t = e.target;
      if (!ui.form || !mine.contains(t)) return;
      if (t.hasAttribute('data-os-leg')) {
        var i = Number(t.getAttribute('data-os-leg')), leg = ui.form.legs[i], o = odds.parseAmericanOdds(t.value);
        if (!leg) return;
        leg.oddsText = t.value;
        leg.odds = o === null ? NaN : o; // invalid odds block Save until fixed
        doc.getElementById('os-leg-pct-' + i).innerHTML = legPctHtml(t.value);
        return refreshSummary();
      }
      if (t.id === 'os-stake') { ui.form.stake = t.value; doc.getElementById('os-stake-note').innerHTML = stakeNoteHtml(t.value); return refreshSummary(); }
      if (t.id === 'os-payout') { ui.form.payout = t.value; return refreshSummary(); }
      if (t.id === 'os-book') ui.form.book = t.value;
      if (t.id === 'os-hand-label') ui.form.handLabel = t.value;
      if (t.id === 'os-hand-odds') ui.form.handOdds = t.value;
    }

    doc.addEventListener('click', onClick);
    doc.addEventListener('input', onInput);
    doc.addEventListener('bl-finals', draw);
    api.onChange(draw);
    if (store) store.onChange(function () { if (ui.form) draw(); });
    draw();
  }

  return {
    TEXT: TEXT, weekOf: weekOf, weekRange: weekRange, weekShort: weekShort, signedMoney: signedMoney, comboOdds: comboOdds,
    homeCode: homeCode, marketOf: marketOf, lineText: lineText, splitRule: splitRule, splitWeeks: splitWeeks, toTicket: toTicket, gradeTeam: gradeTeam, teamNumbers: teamNumbers, teamRecord: teamRecord,
    checkStake: checkStake, checkPayout: checkPayout, weeklySummary: weeklySummary, makeWeekly: makeWeekly, pastWeeks: pastWeeks,
    weekRowText: weekRowText, season: season, mineHtml: mineHtml, teamHtml: teamHtml, start: start
  };
});

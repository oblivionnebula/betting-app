// Practice slip and practice tickets: pure logic (no DOM), so tests can check every number.
// Practice only: nothing here places a bet, touches money, or talks to a sportsbook.
// Parlay math comes from parlay.js (not duplicated here).
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./odds.js'), require('./parlay.js'));
  else {
    root.BL = root.BL || {};
    root.BL.slip = factory(root.BL.odds, root.BL.parlay);
    root.BL.slipStore = root.BL.slip.createSlip(); // the one slip shared by Games, Props and the parlay calculator
  }
})(this, function (odds, parlay) {
  'use strict';

  var STORE_KEY = 'fts.tickets.v1';
  var MIN_STAKE = 1, MAX_STAKE = 1000, DEFAULT_STAKE = '100';
  var WEEK_BUDGET = { low: 50, high: 100 };
  var DUPLICATE = 'Already in your parlay slip.';
  var CONFLICT = 'Those two can\'t both win.';
  var TOO_MANY = 'A parlay here can have at most ' + parlay.MAX_LEGS + ' legs.';
  var STAKE_ERROR = 'Stake needs to be between $1 and $1,000 (pretend money), like 100.';
  var HONEST = 'Every extra leg stacks the house edge — parlays usually cost more over time.';
  var WATERMARK = 'PRACTICE — NOT A REAL BET';
  var BRAND = 'FOR THE STREETS · BETTING LAB';
  var FOOTER = 'Not a sportsbook. No bets, no money. 21+ · 1-800-GAMBLER';
  var AUTO = { spread: true, total: true, moneyline: true }; // graded from the final score
  var RESULTS = { won: true, lost: true, push: true };
  // Practice journal (T40): two optional short notes written when the ticket is made.
  var NOTE_MAX = 200;
  var NOTE_LABELS = { why: 'Why I like it at this price', risk: 'What could go wrong' };
  var NOTE_HEADING = 'What I wrote';

  function fmtLine(n) { return n === 0 ? 'PK' : (n > 0 ? '+' : '−') + Math.abs(n); }
  function gameLabel(g) { return g.away + ' @ ' + g.home; }
  function pad(n, w) { n = String(n); while (n.length < w) n = '0' + n; return n; }

  // ---- Legs ----
  // One line from a Games card. market: spread | total | moneyline; side: AWAY | HOME | OVER | UNDER.
  // Returns null when that line has no valid price.
  function lineLeg(g, market, side) {
    if (!g || !g.id) return null;
    var o, line = null, team = null, label;
    var isHome = side === 'HOME';
    if (market === 'spread' || market === 'moneyline') {
      if (side !== 'AWAY' && side !== 'HOME') return null;
      team = isHome ? g.home : g.away;
      if (market === 'spread') {
        if (typeof g.spread !== 'number') return null;
        line = isHome ? -g.spread : g.spread;
        if (line === 0) line = 0; // no "-0"
        o = isHome ? g.homeSpreadOdds : g.awaySpreadOdds;
        label = team + ' ' + fmtLine(line);
      } else {
        o = isHome ? g.homeML : g.awayML;
        label = team + ' ML';
      }
    } else if (market === 'total') {
      if (side !== 'OVER' && side !== 'UNDER') return null;
      if (typeof g.total !== 'number') return null;
      line = g.total;
      o = side === 'OVER' ? g.overOdds : g.underOdds;
      label = (side === 'OVER' ? 'Over ' : 'Under ') + line;
    } else return null;
    if (!odds.isValidAmericanOdds(o)) return null;
    return {
      key: g.id + '|' + market + '|' + side, conflictKey: g.id + '|' + market,
      label: label, market: market, odds: o, line: line, team: team, side: side,
      gameId: g.id, game: gameLabel(g), kickoff: g.kickoff || null
    };
  }

  // A prop (Best Props "Add to parlay") or a leg typed in by hand. The user grades these.
  function propLeg(p) {
    var o = typeof p.odds === 'number' ? p.odds : odds.parseAmericanOdds(p.odds);
    if (!odds.isValidAmericanOdds(o)) return null;
    return {
      key: p.key || null, conflictKey: p.conflictKey || null,
      label: String(p.label || 'Leg'), market: 'prop', odds: o, line: typeof p.line === 'number' ? p.line : null,
      team: null, side: p.side || null, gameId: null, game: p.game || null, kickoff: p.kickoff || null, note: p.note || null
    };
  }

  // Null if the leg can join the slip, otherwise a friendly message.
  function checkAdd(legs, leg) {
    if (legs.length >= parlay.MAX_LEGS) return TOO_MANY;
    for (var i = 0; i < legs.length; i++) {
      var l = legs[i];
      if (leg.key && l.key === leg.key) return DUPLICATE;
      if (leg.conflictKey && l.conflictKey === leg.conflictKey && l.side !== leg.side) return CONFLICT;
    }
    return null;
  }

  // ---- The slip (shared state; the browser keeps one in BL.slipStore) ----
  function createSlip() {
    var s = { legs: [], mode: 'parlay', stake: DEFAULT_STAKE, nextId: 1 };
    var listeners = [];
    function changed() { listeners.slice().forEach(function (fn) { try { fn(s); } catch (e) { /* keep going */ } }); }
    s.onChange = function (fn) { listeners.push(fn); };
    s.add = function (leg) {
      if (!leg) return 'That line has no price, so it can\'t be added.';
      var err = checkAdd(s.legs, leg);
      if (err) return err;
      leg.id = 'leg' + s.nextId++;
      leg.result = 'pending';
      s.legs.push(leg);
      changed();
      return null;
    };
    s.indexOf = function (id) { for (var i = 0; i < s.legs.length; i++) if (s.legs[i].id === id) return i; return -1; };
    s.has = function (key) { return s.legs.some(function (l) { return l.key === key; }); };
    s.remove = function (id) { var i = s.indexOf(id); if (i >= 0) { s.legs.splice(i, 1); changed(); } return i; };
    s.togglePush = function (id) { var i = s.indexOf(id); if (i < 0) return; s.legs[i].result = s.legs[i].result === 'push' ? 'pending' : 'push'; changed(); };
    s.clear = function () { s.legs = []; changed(); };
    s.setMode = function (m) { s.mode = m === 'singles' ? 'singles' : 'parlay'; changed(); };
    s.setStake = function (t) { s.stake = String(t); };
    return s;
  }

  // ---- Slip math ----
  function parseSlipStake(text) {
    var n = odds.parseStake(text);
    return n === null || n < MIN_STAKE || n > MAX_STAKE ? null : n;
  }

  // Parlay: combined odds, break-even, payout. Singles: the stake on EACH leg, profit per leg and in total.
  // Results (a "push" marked in the calculator) are ignored: a ticket starts with every leg pending.
  function slipResult(legs, mode, stakeText) {
    if (!legs || !legs.length) return { ok: false, error: 'Add a leg first: tap + next to any line on Learn → Games.' };
    var stake = parseSlipStake(stakeText);
    if (stake === null) return { ok: false, error: STAKE_ERROR };
    if (mode === 'parlay') {
      if (legs.length < parlay.MIN_LEGS) return { ok: false, error: 'A parlay needs at least 2 legs. Add another, or switch to Single bets.' };
      var r = parlay.calculateParlay(legs.map(function (l) { return { odds: l.odds, game: l.game }; }), String(stake));
      if (!r.ok) return r;
      return { ok: true, mode: 'parlay', stake: stake, totalStake: stake, american: r.american, breakEven: r.breakEven,
        profit: r.profit, total: r.total, sameGame: r.sameGame };
    }
    var per = legs.map(function (l) {
      var p = odds.profit(l.odds, stake);
      return { profit: p, total: stake + p, breakEven: odds.breakEven(l.odds) };
    });
    var profit = per.reduce(function (a, x) { return a + x.profit; }, 0);
    return { ok: true, mode: 'singles', stake: stake, totalStake: stake * legs.length, per: per, profit: profit,
      total: stake * legs.length + profit, sameGame: [] };
  }

  // ---- Tickets ----
  // FTS-2026-11-27-0042 (local date, 4 random digits).
  function ticketNumber(date, rand) {
    var d = date || new Date(), r = rand || Math.random;
    return 'FTS-' + d.getFullYear() + '-' + pad(d.getMonth() + 1, 2) + '-' + pad(d.getDate(), 2) + '-' + pad(Math.floor(r() * 10000) % 10000, 4);
  }

  // Journal note -> { why, risk } (trimmed, blank -> null), or null when there's nothing to keep.
  // A bad note (not an object, a field that isn't text, or longer than NOTE_MAX) is dropped as a whole.
  function cleanNote(n) {
    if (!n || typeof n !== 'object' || Array.isArray(n)) return null;
    var out = {}, keys = ['why', 'risk'];
    for (var i = 0; i < keys.length; i++) {
      var v = n[keys[i]];
      if (v === undefined || v === null) { out[keys[i]] = null; continue; }
      if (typeof v !== 'string') return null;
      v = v.trim();
      if (v.length > NOTE_MAX) return null;
      out[keys[i]] = v || null;
    }
    return out.why || out.risk ? out : null;
  }

  // taken: list of ticket numbers already used (to avoid a repeat).
  // note (optional): { why, risk } from the practice slip; kept on the ticket only when something is filled in.
  function makeTicket(legs, mode, stakeText, now, rand, taken, note) {
    var r = slipResult(legs, mode, stakeText);
    if (!r.ok) return r;
    now = now || new Date();
    var no = ticketNumber(now, rand), tries = 0;
    while (taken && taken.indexOf(no) >= 0 && tries++ < 50) no = ticketNumber(now, rand);
    var ticket = {
      v: 1, no: no, createdAt: now.toISOString(), type: r.mode, stake: r.stake,
      american: r.mode === 'parlay' ? r.american : null, breakEven: r.mode === 'parlay' ? r.breakEven : null, payout: r.total,
      legs: legs.map(function (l) {
        return { label: l.label, market: l.market, odds: l.odds, line: l.line === undefined ? null : l.line, team: l.team || null, side: l.side || null,
          gameId: l.gameId || null, game: l.game || null, kickoff: l.kickoff || null, result: 'pending' };
      })
    };
    var n = cleanNote(note);
    if (n) ticket.note = n;
    return { ok: true, ticket: ticket };
  }

  function ticketStake(t) { return t.type === 'parlay' ? t.stake : t.stake * t.legs.length; }

  // final: { away, home } points. 'won' | 'lost' | 'push', or null when there's no final score.
  function gradeLeg(leg, final) {
    if (!final || typeof final.away !== 'number' || typeof final.home !== 'number' || !AUTO[leg.market]) return null;
    var mine = leg.side === 'HOME' ? final.home : final.away, theirs = leg.side === 'HOME' ? final.away : final.home, d;
    if (leg.market === 'spread') d = mine - theirs + leg.line;
    else if (leg.market === 'moneyline') d = mine - theirs;
    else d = leg.side === 'OVER' ? final.away + final.home - leg.line : leg.line - (final.away + final.home);
    return d > 0 ? 'won' : d < 0 ? 'lost' : 'push';
  }

  // finalFor(gameId) -> { away, home } or null. Auto-graded from the final score; props use the user's Won/Lost/Push.
  function legResult(leg, finalFor) {
    var g = AUTO[leg.market] && leg.gameId && finalFor ? gradeLeg(leg, finalFor(leg.gameId)) : null;
    if (g) return g;
    return RESULTS[leg.result] ? leg.result : 'pending';
  }

  // status: pending | partial | won | lost | push. returned: money back (null until settled). american: odds after pushes drop out.
  function gradeTicket(t, finalFor) {
    var results = t.legs.map(function (l) { return legResult(l, finalFor); });
    var staked = ticketStake(t);
    var anyGraded = results.some(function (r) { return r !== 'pending'; });
    var out = { results: results, staked: staked, returned: null, american: t.american, status: 'pending' };
    if (t.type === 'parlay') {
      if (results.indexOf('lost') >= 0) { out.status = 'lost'; out.returned = 0; return out; }
      if (results.indexOf('pending') >= 0) { out.status = anyGraded ? 'partial' : 'pending'; return out; }
      var won = t.legs.filter(function (l, i) { return results[i] === 'won'; });
      if (!won.length) { out.status = 'push'; out.returned = t.stake; out.american = null; return out; }
      var dec = won.reduce(function (a, l) { return a * parlay.toDecimal(l.odds); }, 1);
      out.status = 'won'; out.returned = t.stake * dec; out.american = won.length > 1 ? parlay.toAmerican(dec) : won[0].odds;
      // Our Slip: a real ticket's own payout (typed by the user) wins over our math when every leg won.
      if (isWeekly(t) && won.length === t.legs.length && typeof t.bookPayout === 'number' && isFinite(t.bookPayout)) out.returned = t.bookPayout;
      return out;
    }
    if (results.indexOf('pending') >= 0) { out.status = anyGraded ? 'partial' : 'pending'; return out; }
    out.returned = t.legs.reduce(function (a, l, i) {
      return a + (results[i] === 'won' ? t.stake + odds.profit(l.odds, t.stake) : results[i] === 'push' ? t.stake : 0);
    }, 0);
    var net = Math.round((out.returned - staked) * 100);
    out.status = net > 0 ? 'won' : net < 0 ? 'lost' : 'push';
    return out;
  }

  // Monday 00:00 (local) of the week that holds `now`.
  function weekStart(now) {
    var d = new Date(now.getTime());
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() - (d.getDay() + 6) % 7);
    return d;
  }

  // Season tally, all pretend money. Staked / returned / net count settled tickets only.
  function tally(tickets, finalFor, now) {
    var t = { tickets: tickets.length, won: 0, lost: 0, push: 0, open: 0, staked: 0, returned: 0, net: 0, openStake: 0, weekStake: 0,
      budget: WEEK_BUDGET };
    var from = weekStart(now || new Date()).getTime(), to = from + 7 * 86400000;
    tickets.forEach(function (tk) {
      var g = gradeTicket(tk, finalFor);
      if (g.status === 'pending' || g.status === 'partial') { t.open++; t.openStake += g.staked; }
      else { t[g.status]++; t.staked += g.staked; t.returned += g.returned; }
      var c = Date.parse(tk.createdAt);
      if (c >= from && c < to) t.weekStake += g.staked;
    });
    t.net = t.returned - t.staked;
    return t;
  }

  // ---- Wording shared by the screen, the picture and "Copy as text" ----
  function whenText(iso) {
    var d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    return d.toLocaleString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: 'America/Los_Angeles', timeZoneName: 'short' }); // Pacific, like every time in the app
  }
  function typeText(t) {
    return t.type === 'parlay' ? 'Parlay · ' + t.legs.length + ' legs' : 'Single bets · ' + t.legs.length + (t.legs.length === 1 ? ' bet' : ' bets');
  }
  function stakeText(t) {
    return t.type === 'parlay' ? parlay.formatMoney(t.stake)
      : parlay.formatMoney(t.stake) + ' each × ' + t.legs.length + ' = ' + parlay.formatMoney(ticketStake(t));
  }
  function needsText(t) {
    return t.type === 'parlay' ? odds.formatPct(t.breakEven, 2) : 'each bet its own % (above)';
  }
  function legOddsText(l) { return odds.formatOdds(l.odds) + ' · ' + odds.formatPct(odds.breakEven(l.odds)); }
  // The filled-in journal lines, e.g. ['Why I like it at this price: Their QB is back']. Empty when there's no note.
  function noteLines(t) {
    var n = t && cleanNote(t.note), out = [];
    if (!n) return out;
    if (n.why) out.push(NOTE_LABELS.why + ': ' + n.why);
    if (n.risk) out.push(NOTE_LABELS.risk + ': ' + n.risk);
    return out;
  }

  function ticketText(t) {
    var lines = [BRAND, 'PRACTICE TICKET — NOT A REAL BET', 'No. ' + t.no, whenText(t.createdAt), typeText(t), ''];
    t.legs.forEach(function (l, i) {
      lines.push((i + 1) + '. ' + l.label + (l.game ? ' (' + l.game + ')' : '') + '  ' + legOddsText(l));
    });
    var notes = noteLines(t);
    if (notes.length) lines.push.apply(lines, ['', NOTE_HEADING + ':'].concat(notes));
    lines.push('');
    if (t.type === 'parlay') lines.push('Combined odds: ' + parlay.formatAmerican(t.american));
    lines.push('Stake: ' + stakeText(t) + ' (pretend money)');
    lines.push('Potential payout: ' + parlay.formatMoney(t.payout));
    lines.push('Needs to win: ' + needsText(t));
    lines.push('', WATERMARK, FOOTER);
    return lines.join('\n');
  }

  // ---- Saved tickets (localStorage, key fts.tickets.v1). Every read/write is wrapped: the app works without it. ----
  function isTicket(t) {
    return !!t && typeof t === 'object' && typeof t.no === 'string' && (t.type === 'parlay' || t.type === 'singles') &&
      typeof t.stake === 'number' && isFinite(t.stake) && t.stake > 0 && typeof t.createdAt === 'string' && Array.isArray(t.legs) && t.legs.length > 0 &&
      t.legs.every(function (l) { return l && typeof l === 'object' && typeof l.label === 'string' && odds.isValidAmericanOdds(l.odds); }) &&
      (t.type !== 'parlay' || (t.legs.length >= 2 && typeof t.american === 'number' && typeof t.breakEven === 'number'));
  }
  // Old tickets have no note and load as before; a bad note is dropped and the ticket still loads.
  function withCleanNote(t) {
    if (!('note' in t)) return t;
    var n = cleanNote(t.note);
    if (n && n.why === t.note.why && n.risk === t.note.risk) return t;
    var copy = Object.assign({}, t);
    if (n) copy.note = n; else delete copy.note;
    return copy;
  }
  function loadTickets(storage) {
    try {
      var raw = storage ? storage.getItem(STORE_KEY) : null;
      if (!raw) return { ok: !!storage, tickets: [] };
      var list = JSON.parse(raw);
      return { ok: true, tickets: Array.isArray(list) ? list.filter(isTicket).map(withCleanNote) : [] };
    } catch (e) { return { ok: false, tickets: [] }; }
  }
  function saveTickets(storage, list) {
    try { if (!storage) return false; storage.setItem(STORE_KEY, JSON.stringify(list)); return true; } catch (e) { return false; }
  }
  // Our Slip (S1): Nebula's weekly parlay is saved as a ticket with kind 'weekly' in the same key.
  // Old tickets have no kind and stay practice tickets.
  function isWeekly(t) { return !!t && t.kind === 'weekly'; }
  function practiceOnly(list) { return (list || []).filter(function (t) { return !isWeekly(t); }); }
  function weeklyOnly(list) { return (list || []).filter(isWeekly); }
  function newestFirst(list) {
    return list.slice().sort(function (a, b) { return Date.parse(b.createdAt) - Date.parse(a.createdAt); });
  }

  return {
    STORE_KEY: STORE_KEY, MIN_STAKE: MIN_STAKE, MAX_STAKE: MAX_STAKE, DEFAULT_STAKE: DEFAULT_STAKE, WEEK_BUDGET: WEEK_BUDGET,
    DUPLICATE: DUPLICATE, CONFLICT: CONFLICT, TOO_MANY: TOO_MANY, STAKE_ERROR: STAKE_ERROR, HONEST: HONEST,
    WATERMARK: WATERMARK, BRAND: BRAND, FOOTER: FOOTER,
    fmtLine: fmtLine, lineLeg: lineLeg, propLeg: propLeg, checkAdd: checkAdd, createSlip: createSlip,
    parseSlipStake: parseSlipStake, slipResult: slipResult, ticketNumber: ticketNumber, makeTicket: makeTicket, ticketStake: ticketStake,
    gradeLeg: gradeLeg, legResult: legResult, gradeTicket: gradeTicket, weekStart: weekStart, tally: tally,
    NOTE_MAX: NOTE_MAX, NOTE_LABELS: NOTE_LABELS, NOTE_HEADING: NOTE_HEADING, cleanNote: cleanNote, noteLines: noteLines,
    whenText: whenText, typeText: typeText, stakeText: stakeText, needsText: needsText, legOddsText: legOddsText, ticketText: ticketText,
    isTicket: isTicket, loadTickets: loadTickets, saveTickets: saveTickets, newestFirst: newestFirst,
    isWeekly: isWeekly, practiceOnly: practiceOnly, weeklyOnly: weeklyOnly
  };
});

// Practice slip + practice tickets: leg building, conflicts, slip math, grading, ticket number, tally, storage. Run: node --test
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const slip = require('../src/slip.js');
const parlay = require('../src/parlay.js');
const odds = require('../src/odds.js');

const near = (a, b, tol = 0.005) => assert.ok(Math.abs(a - b) < tol, a + ' should be about ' + b);
const GAME = {
  id: '2026_12_DEN_PIT', away: 'DEN', home: 'PIT', kickoff: '2026-11-27T20:00:00Z',
  spread: -4.5, awaySpreadOdds: -118, homeSpreadOdds: -102, total: 37.5, overOdds: -101, underOdds: -119, awayML: -248, homeML: 205,
};
const leg = (m, s, g) => slip.lineLeg(g || GAME, m, s);

test('lineLeg: spread, total and moneyline legs with label, line, side, game and kickoff', () => {
  assert.deepEqual(leg('spread', 'HOME'), {
    key: '2026_12_DEN_PIT|spread|HOME', conflictKey: '2026_12_DEN_PIT|spread', label: 'PIT +4.5', market: 'spread', odds: -102, line: 4.5,
    team: 'PIT', side: 'HOME', gameId: '2026_12_DEN_PIT', game: 'DEN @ PIT', kickoff: '2026-11-27T20:00:00Z',
  });
  const a = leg('spread', 'AWAY');
  assert.equal(a.label, 'DEN −4.5'); assert.equal(a.line, -4.5); assert.equal(a.odds, -118); assert.equal(a.team, 'DEN');
  const o = leg('total', 'OVER');
  assert.equal(o.label, 'Over 37.5'); assert.equal(o.line, 37.5); assert.equal(o.odds, -101); assert.equal(o.team, null);
  assert.equal(leg('total', 'UNDER').label, 'Under 37.5');
  const m = leg('moneyline', 'HOME');
  assert.equal(m.label, 'PIT ML'); assert.equal(m.odds, 205); assert.equal(m.line, null);
  assert.equal(leg('moneyline', 'AWAY').odds, -248);
  // Pick'em: no "-0".
  const pk = leg('spread', 'HOME', Object.assign({}, GAME, { spread: 0 }));
  assert.equal(pk.label, 'PIT PK'); assert.ok(Object.is(pk.line, 0));
});

test('lineLeg: no price or bad input -> null (no "+" button, nothing added)', () => {
  assert.equal(leg('spread', 'HOME', Object.assign({}, GAME, { homeSpreadOdds: null })), null);
  assert.equal(leg('total', 'OVER', Object.assign({}, GAME, { total: null })), null);
  assert.equal(leg('moneyline', 'HOME', Object.assign({}, GAME, { homeML: 50 })), null);
  assert.equal(leg('spread', 'OVER'), null);
  assert.equal(leg('total', 'HOME'), null);
  assert.equal(leg('teaser', 'HOME'), null);
  assert.equal(slip.lineLeg(null, 'spread', 'HOME'), null);
});

test('propLeg: typed-in or Best Props legs are "prop" legs graded by the user', () => {
  const p = slip.propLeg({ label: '<img src=x onerror=alert(1)>', odds: '−115', game: 'RIV @ LAK' });
  assert.equal(p.market, 'prop'); assert.equal(p.odds, -115); assert.equal(p.gameId, null);
  assert.equal(p.label, '<img src=x onerror=alert(1)>', 'kept as text; the screen escapes it');
  assert.equal(slip.propLeg({ label: 'x', odds: '+50' }), null);
});

test('checkAdd: duplicates, opposite sides of the same market, and the leg limit', () => {
  const legs = [leg('spread', 'HOME'), leg('total', 'OVER')];
  assert.equal(slip.checkAdd(legs, leg('spread', 'HOME')), slip.DUPLICATE);
  assert.match(slip.DUPLICATE, /Already in your parlay/);
  assert.equal(slip.checkAdd(legs, leg('spread', 'AWAY')), 'Those two can\'t both win.');
  assert.equal(slip.checkAdd(legs, leg('total', 'UNDER')), slip.CONFLICT);
  assert.equal(slip.checkAdd([leg('moneyline', 'AWAY')], leg('moneyline', 'HOME')), slip.CONFLICT);
  // Different markets in the same game are allowed (same-game warning instead).
  assert.equal(slip.checkAdd(legs, leg('moneyline', 'HOME')), null);
  // Props: same player/stat/line, other side = conflict; typed-in legs never clash.
  const over = slip.propLeg({ key: 'm1', conflictKey: 'prop|g|p|rec|62.5', side: 'over', label: 'a', odds: -110 });
  const under = slip.propLeg({ key: 'm2', conflictKey: 'prop|g|p|rec|62.5', side: 'under', label: 'b', odds: -110 });
  assert.equal(slip.checkAdd([over], under), slip.CONFLICT);
  const typed = slip.propLeg({ label: 'same', odds: -110 });
  assert.equal(slip.checkAdd([typed], slip.propLeg({ label: 'same', odds: -110 })), null);
  const ten = Array.from({ length: parlay.MAX_LEGS }, () => slip.propLeg({ label: 'x', odds: -110 }));
  assert.equal(slip.checkAdd(ten, typed), slip.TOO_MANY);
});

test('createSlip: shared state add / remove / push / clear / mode, with change notices', () => {
  const s = slip.createSlip();
  let calls = 0;
  s.onChange(() => calls++);
  assert.equal(s.add(leg('spread', 'HOME')), null);
  assert.equal(s.add(leg('spread', 'HOME')), slip.DUPLICATE);
  assert.equal(s.add(leg('spread', 'AWAY')), slip.CONFLICT);
  assert.match(s.add(null), /no price/);
  assert.equal(s.add(leg('total', 'OVER')), null);
  assert.equal(s.legs.length, 2); assert.equal(calls, 2);
  assert.ok(s.has('2026_12_DEN_PIT|total|OVER'));
  assert.deepEqual(s.legs.map((l) => l.result), ['pending', 'pending']);
  s.togglePush(s.legs[0].id); assert.equal(s.legs[0].result, 'push');
  assert.equal(s.remove(s.legs[0].id), 0); assert.equal(s.legs.length, 1);
  s.setMode('singles'); assert.equal(s.mode, 'singles');
  s.setMode('anything'); assert.equal(s.mode, 'parlay');
  s.clear(); assert.equal(s.legs.length, 0);
  assert.equal(s.stake, '100');
});

test('slipResult: parlay uses parlay.js math; singles = stake on each leg; stake $1-$1,000', () => {
  const two = [{ odds: -110, game: 'A' }, { odds: -110, game: 'B' }];
  const p = slip.slipResult(two, 'parlay', '100');
  assert.equal(p.ok, true);
  assert.equal(parlay.formatAmerican(p.american), '+264.46');
  assert.equal(odds.formatPct(p.breakEven, 2), '27.44%');
  near(p.total, 364.46); near(p.profit, 264.46);
  const same = slip.slipResult([leg('spread', 'HOME'), leg('total', 'OVER')], 'parlay', '10');
  assert.deepEqual(same.sameGame, [{ game: 'DEN @ PIT', count: 2 }]);
  const r = parlay.calculateParlay([{ odds: -102 }, { odds: -101 }], '10');
  near(same.american, r.american, 1e-9);
  // Pushes marked in the calculator don't change a fresh ticket.
  const pushed = slip.slipResult([Object.assign({ result: 'push' }, two[0]), two[1]], 'parlay', '100');
  near(pushed.american, p.american, 1e-9);
  const s = slip.slipResult([{ odds: -110 }, { odds: 120 }], 'singles', '10');
  assert.equal(s.mode, 'singles'); assert.equal(s.totalStake, 20);
  near(s.per[0].profit, 9.09); near(s.per[1].profit, 12); near(s.profit, 21.09); near(s.total, 41.09);
  assert.match(slip.slipResult([{ odds: -110 }], 'parlay', '10').error, /at least 2 legs/);
  assert.equal(slip.slipResult([{ odds: -110 }], 'singles', '10').ok, true);
  ['0.5', '1001', '', 'abc', '-5'].forEach((v) => assert.equal(slip.slipResult(two, 'parlay', v).error, slip.STAKE_ERROR, v));
  ['1', '1000', '$1,000'].forEach((v) => assert.equal(slip.slipResult(two, 'parlay', v).ok, true, v));
  assert.equal(slip.slipResult([], 'parlay', '10').ok, false);
});

test('gradeLeg: spread with line (push on exact), total over/under (push on exact), moneyline (tie = push)', () => {
  const pit = leg('spread', 'HOME'); // PIT +4.5
  assert.equal(slip.gradeLeg(pit, { away: 24, home: 20 }), 'won'); // lose by 4, +4.5 covers
  assert.equal(slip.gradeLeg(pit, { away: 25, home: 20 }), 'lost');
  const den = leg('spread', 'AWAY'); // DEN -4.5
  assert.equal(slip.gradeLeg(den, { away: 25, home: 20 }), 'won');
  assert.equal(slip.gradeLeg(den, { away: 24, home: 20 }), 'lost');
  const three = leg('spread', 'AWAY', Object.assign({}, GAME, { spread: -3 })); // DEN -3
  assert.equal(slip.gradeLeg(three, { away: 23, home: 20 }), 'push');
  const home3 = leg('spread', 'HOME', Object.assign({}, GAME, { spread: -3 })); // PIT +3
  assert.equal(slip.gradeLeg(home3, { away: 23, home: 20 }), 'push');
  const over = leg('total', 'OVER'), under = leg('total', 'UNDER');
  assert.equal(slip.gradeLeg(over, { away: 20, home: 18 }), 'won');
  assert.equal(slip.gradeLeg(over, { away: 20, home: 17 }), 'lost');
  assert.equal(slip.gradeLeg(under, { away: 20, home: 17 }), 'won');
  const t44 = leg('total', 'OVER', Object.assign({}, GAME, { total: 44 }));
  assert.equal(slip.gradeLeg(t44, { away: 24, home: 20 }), 'push');
  assert.equal(slip.gradeLeg(leg('total', 'UNDER', Object.assign({}, GAME, { total: 44 })), { away: 24, home: 20 }), 'push');
  const ml = leg('moneyline', 'HOME');
  assert.equal(slip.gradeLeg(ml, { away: 17, home: 20 }), 'won');
  assert.equal(slip.gradeLeg(ml, { away: 21, home: 20 }), 'lost');
  assert.equal(slip.gradeLeg(ml, { away: 20, home: 20 }), 'push');
  assert.equal(slip.gradeLeg(leg('moneyline', 'AWAY'), { away: 20, home: 20 }), 'push');
  // No final, or a prop: not auto-graded.
  assert.equal(slip.gradeLeg(ml, null), null);
  assert.equal(slip.gradeLeg(ml, { away: null, home: 3 }), null);
  assert.equal(slip.gradeLeg(slip.propLeg({ label: 'x', odds: -110 }), { away: 1, home: 2 }), null);
});

function ticketOf(legs, type, stake) {
  const r = slip.makeTicket(legs, type, String(stake || 10), new Date(2026, 10, 27, 13, 5), () => 0.0042);
  assert.equal(r.ok, true, r.error);
  return r.ticket;
}

test('gradeTicket: parlay — a loss loses, pushes drop out and odds are worked out again, all won wins', () => {
  const G2 = Object.assign({}, GAME, { id: 'G2', away: 'NYJ', home: 'MIA', spread: 3, total: 44, overOdds: 120, awaySpreadOdds: -110, homeSpreadOdds: -110 });
  const legs = [leg('spread', 'HOME'), leg('total', 'OVER', G2), leg('moneyline', 'HOME')];
  const t = ticketOf(legs, 'parlay', 10);
  const finals = {};
  const f = (id) => finals[id] || null;
  assert.equal(slip.gradeTicket(t, f).status, 'pending');
  finals[GAME.id] = { away: 17, home: 20 }; // PIT +4.5 won, PIT ML won
  let g = slip.gradeTicket(t, f);
  assert.equal(g.status, 'partial'); assert.equal(g.returned, null);
  assert.deepEqual(g.results, ['won', 'pending', 'won']);
  finals.G2 = { away: 24, home: 20 }; // total 44 exactly: push
  g = slip.gradeTicket(t, f);
  assert.equal(g.status, 'won');
  const dec = parlay.toDecimal(-102) * parlay.toDecimal(205);
  near(g.returned, 10 * dec);
  near(g.american, parlay.toAmerican(dec), 1e-9);
  // A loss anywhere loses the ticket, even with legs still waiting.
  const t2 = ticketOf([leg('spread', 'HOME'), leg('total', 'OVER', G2)], 'parlay', 10);
  assert.equal(slip.gradeTicket(t2, (id) => (id === GAME.id ? { away: 30, home: 20 } : null)).status, 'lost');
  assert.equal(slip.gradeTicket(t2, (id) => (id === GAME.id ? { away: 30, home: 20 } : null)).returned, 0);
  // Every leg pushes: stake back.
  const tp = ticketOf([leg('moneyline', 'HOME'), leg('moneyline', 'AWAY', G2)], 'parlay', 25);
  const allPush = slip.gradeTicket(tp, () => ({ away: 20, home: 20 }));
  assert.equal(allPush.status, 'push'); assert.equal(allPush.returned, 25);
  // Only one leg left after a push: paid at that leg's own odds.
  const one = slip.gradeTicket(tp, (id) => (id === GAME.id ? { away: 10, home: 20 } : { away: 20, home: 20 }));
  assert.equal(one.status, 'won'); near(one.returned, 25 + odds.profit(205, 25)); assert.equal(one.american, 205);
});

test('gradeTicket: props are graded by the user; singles settle on net', () => {
  const p = slip.propLeg({ label: 'WR over 62.5', odds: -110 });
  const t = ticketOf([p, leg('moneyline', 'HOME')], 'singles', 10);
  assert.equal(slip.gradeTicket(t, () => null).status, 'pending');
  t.legs[0].result = 'won';
  assert.equal(slip.gradeTicket(t, () => null).status, 'partial');
  const lost = slip.gradeTicket(t, () => ({ away: 30, home: 20 })); // ML lost: +9.09 vs -10
  assert.equal(lost.status, 'lost'); near(lost.returned, 19.09); assert.equal(lost.staked, 20);
  const won = slip.gradeTicket(t, () => ({ away: 10, home: 20 }));
  assert.equal(won.status, 'won'); near(won.returned, 19.09 + 30.5);
  t.legs[0].result = 'push';
  const push = slip.gradeTicket(t, () => ({ away: 20, home: 20 }));
  assert.equal(push.status, 'push'); assert.equal(push.returned, 20);
  // A stored auto-grade is kept even when the final is no longer available.
  t.legs[1].result = 'won';
  assert.equal(slip.legResult(t.legs[1], () => null), 'won');
});

test('ticket number and ticket contents', () => {
  const d = new Date(2026, 10, 27, 9, 30);
  assert.equal(slip.ticketNumber(d, () => 0.0042), 'FTS-2026-11-27-0042');
  assert.equal(slip.ticketNumber(new Date(2026, 0, 5), () => 0), 'FTS-2026-01-05-0000');
  assert.equal(slip.ticketNumber(d, () => 0.99999), 'FTS-2026-11-27-9999');
  for (let i = 0; i < 50; i++) assert.match(slip.ticketNumber(), /^FTS-\d{4}-\d{2}-\d{2}-\d{4}$/);
  // A number already taken is not reused.
  let n = 0; const seq = [0.0042, 0.0042, 0.5];
  const r = slip.makeTicket([leg('spread', 'HOME'), leg('total', 'OVER')], 'parlay', '10', d, () => seq[n++], ['FTS-2026-11-27-0042']);
  assert.equal(r.ticket.no, 'FTS-2026-11-27-5000');
  const t = r.ticket;
  assert.equal(t.type, 'parlay'); assert.equal(t.stake, 10); assert.equal(t.legs.length, 2);
  assert.ok(t.legs.every((l) => l.result === 'pending' && l.gameId === GAME.id));
  near(t.payout, parlay.calculateParlay([{ odds: -102 }, { odds: -101 }], '10').total);
  assert.equal(slip.isTicket(t), true);
  const text = slip.ticketText(t);
  ['FOR THE STREETS · BETTING LAB', 'PRACTICE TICKET', 'No. FTS-2026-11-27-5000', 'Parlay · 2 legs', '1. PIT +4.5 (DEN @ PIT)  −102 · 50.5%',
    'Needs to win: 25.37%', 'Potential payout: $39.41', 'PRACTICE — NOT A REAL BET', 'Not a sportsbook. No bets, no money. 21+ · 1-800-GAMBLER']
    .forEach((s) => assert.ok(text.includes(s), s + '\n' + text));
  const singles = slip.makeTicket([leg('spread', 'HOME')], 'singles', '20', d, () => 0).ticket;
  assert.equal(slip.typeText(singles), 'Single bets · 1 bet');
  assert.equal(slip.stakeText(singles), '$20.00 each × 1 = $20.00');
  assert.equal(slip.makeTicket([leg('spread', 'HOME')], 'parlay', '10', d).ok, false);
  assert.equal(slip.makeTicket([leg('spread', 'HOME')], 'singles', '5000', d).error, slip.STAKE_ERROR);
});

test('tally: record, staked / returned / net for finished tickets, open tickets, this week (Mon–Sun) stake', () => {
  const now = new Date(2026, 10, 27, 12); // Friday
  assert.equal(slip.weekStart(now).getTime(), new Date(2026, 10, 23).getTime()); // Monday
  assert.equal(slip.weekStart(new Date(2026, 10, 29, 23)).getTime(), new Date(2026, 10, 23).getTime()); // Sunday
  assert.equal(slip.weekStart(new Date(2026, 10, 30, 1)).getTime(), new Date(2026, 10, 30).getTime()); // next Monday
  const mk = (legs, type, stake, when) => { const t = slip.makeTicket(legs, type, String(stake), when, Math.random).ticket; return t; };
  const P = slip.propLeg({ label: 'p', odds: -110 }), Q = slip.propLeg({ label: 'q', odds: 120 });
  const won = mk([P, Q], 'parlay', 10, new Date(2026, 10, 24)); won.legs.forEach((l) => { l.result = 'won'; });
  const lost = mk([P, Q], 'parlay', 20, new Date(2026, 10, 22)); lost.legs[0].result = 'lost'; // last week (Sunday)
  const push = mk([P], 'singles', 5, new Date(2026, 10, 25)); push.legs[0].result = 'push';
  const open = mk([P, Q], 'singles', 15, new Date(2026, 10, 26));
  const a = slip.tally([won, lost, push, open], () => null, now);
  assert.equal(a.tickets, 4);
  assert.deepEqual([a.won, a.lost, a.push, a.open], [1, 1, 1, 1]);
  const wonBack = 10 * parlay.toDecimal(-110) * parlay.toDecimal(120);
  near(a.staked, 35); near(a.returned, wonBack + 5); near(a.net, wonBack + 5 - 35);
  near(a.openStake, 30);
  near(a.weekStake, 10 + 5 + 30); // the Sunday ticket belongs to last week
  assert.deepEqual(a.budget, { low: 50, high: 100 });
  const empty = slip.tally([], () => null, now);
  assert.deepEqual([empty.tickets, empty.staked, empty.net, empty.weekStake], [0, 0, 0, 0]);
});

test('storage: fts.tickets.v1, every read/write survives a broken or missing localStorage', () => {
  assert.equal(slip.STORE_KEY, 'fts.tickets.v1');
  const mem = {};
  const ok = { getItem: (k) => (k in mem ? mem[k] : null), setItem: (k, v) => { mem[k] = v; } };
  const t = ticketOf([leg('spread', 'HOME'), leg('total', 'OVER')], 'parlay', 10);
  assert.deepEqual(slip.loadTickets(ok), { ok: true, tickets: [] });
  assert.equal(slip.saveTickets(ok, [t]), true);
  assert.deepEqual(slip.loadTickets(ok).tickets, [t]);
  const throws = { getItem: () => { throw new Error('SecurityError'); }, setItem: () => { throw new Error('QuotaExceeded'); } };
  assert.deepEqual(slip.loadTickets(throws), { ok: false, tickets: [] });
  assert.equal(slip.saveTickets(throws, [t]), false);
  assert.deepEqual(slip.loadTickets(null), { ok: false, tickets: [] });
  assert.equal(slip.saveTickets(null, [t]), false);
  mem['fts.tickets.v1'] = '{not json';
  assert.deepEqual(slip.loadTickets(ok).tickets, []);
  mem['fts.tickets.v1'] = JSON.stringify([t, null, 5, { no: 'x' }, Object.assign({}, t, { legs: [{ label: 'a', odds: 50 }] })]);
  assert.deepEqual(slip.loadTickets(ok).tickets, [t], 'broken entries are skipped');
  const older = Object.assign({}, t, { no: 'old', createdAt: '2026-01-01T00:00:00Z' });
  assert.deepEqual(slip.newestFirst([older, t]).map((x) => x.no), [t.no, 'old']);
});

// T40: practice journal notes ("Why I like it at this price" / "What could go wrong"), logic only.
test('journal note: trimmed, blank -> null, nothing filled in -> no note field', () => {
  const legs = [leg('spread', 'HOME'), leg('total', 'OVER')];
  const d = new Date(2026, 11, 20, 10);
  const one = slip.makeTicket(legs, 'parlay', '10', d, () => 0, null, { why: '  Their QB is back  ', risk: '   ' }).ticket;
  assert.deepEqual(one.note, { why: 'Their QB is back', risk: null });
  assert.deepEqual(slip.noteLines(one), ['Why I like it at this price: Their QB is back']);
  const text = slip.ticketText(one);
  assert.ok(text.includes('What I wrote:\nWhy I like it at this price: Their QB is back'), text);
  assert.ok(!text.includes('What could go wrong'), 'no empty "What could go wrong" line');
  assert.ok(text.indexOf('What I wrote') > text.indexOf('2. Over 37.5'), 'notes come under the legs');
  // Both empty, missing, or junk: the ticket is exactly as before (no note field, same text).
  const plain = slip.makeTicket(legs, 'parlay', '10', d, () => 0).ticket;
  assert.equal('note' in plain, false);
  [{ why: '', risk: '' }, { why: ' ', risk: '\n' }, {}, null, undefined, 'hi', 5, ['x']].forEach((n) => {
    const t = slip.makeTicket(legs, 'parlay', '10', d, () => 0, null, n).ticket;
    assert.deepEqual(t, plain, JSON.stringify(n));
    assert.equal(slip.ticketText(t), slip.ticketText(plain));
  });
  assert.ok(!slip.ticketText(plain).includes('What I wrote'));
  const both = slip.makeTicket(legs, 'singles', '10', d, () => 0, null, { why: 'Line moved our way', risk: 'Snow' }).ticket;
  assert.deepEqual(slip.noteLines(both), ['Why I like it at this price: Line moved our way', 'What could go wrong: Snow']);
  assert.equal(slip.isTicket(one), true); assert.equal(slip.isTicket(plain), true); assert.equal(slip.isTicket(both), true);
});

test('journal note: 200 characters max, wrong types dropped, text kept literally', () => {
  assert.equal(slip.NOTE_MAX, 200);
  const max = 'a'.repeat(200);
  assert.deepEqual(slip.cleanNote({ why: max }), { why: max, risk: null });
  assert.deepEqual(slip.cleanNote({ why: '  ' + max + '  ' }), { why: max, risk: null }, 'spaces around do not count');
  assert.equal(slip.cleanNote({ why: max + 'b' }), null, '201 characters is too long');
  assert.equal(slip.cleanNote({ why: 'ok', risk: max + 'b' }), null, 'a bad note is dropped as a whole');
  assert.equal(slip.cleanNote({ why: 5 }), null);
  assert.equal(slip.cleanNote({ why: 'ok', risk: {} }), null);
  // HTML stays plain text in the logic (the screen escapes it in T41).
  const t = slip.makeTicket([leg('spread', 'HOME')], 'singles', '10', new Date(), () => 0, null, { risk: '<b>hi</b>' }).ticket;
  assert.equal(t.note.risk, '<b>hi</b>');
  assert.ok(slip.ticketText(t).includes('What could go wrong: <b>hi</b>'));
});

test('journal note: saved and reloaded; old tickets without a note still load; bad notes dropped on load', () => {
  const mem = {};
  const ok = { getItem: (k) => (k in mem ? mem[k] : null), setItem: (k, v) => { mem[k] = v; } };
  const legs = [leg('spread', 'HOME'), leg('total', 'OVER')];
  const withNote = slip.makeTicket(legs, 'parlay', '10', new Date(2026, 11, 20), () => 0.1, null, { why: 'Their QB is back', risk: 'Wind' }).ticket;
  const old = ticketOf(legs, 'parlay', 10); // saved before this change: no note field at all
  assert.equal(slip.saveTickets(ok, [withNote, old]), true);
  const back = slip.loadTickets(ok);
  assert.equal(back.ok, true);
  assert.deepEqual(back.tickets, [withNote, old]);
  assert.equal('note' in back.tickets[1], false);
  // A stored note that's broken (too long, wrong type) is dropped; the ticket still loads.
  const bad = [
    Object.assign({}, old, { no: 'b1', note: { why: 'x'.repeat(201), risk: null } }),
    Object.assign({}, old, { no: 'b2', note: 'just text' }),
    Object.assign({}, old, { no: 'b3', note: { why: 7 } }),
    Object.assign({}, old, { no: 'b4', note: null }),
  ];
  mem['fts.tickets.v1'] = JSON.stringify(bad);
  const loaded = slip.loadTickets(ok).tickets;
  assert.deepEqual(loaded.map((t) => t.no), ['b1', 'b2', 'b3', 'b4']);
  loaded.forEach((t) => { assert.equal('note' in t, false, t.no); assert.equal(slip.isTicket(t), true); });
  // Storage blocked: the ticket (with its note) is still made; it just isn't kept.
  const throws = { getItem: () => { throw new Error('SecurityError'); }, setItem: () => { throw new Error('QuotaExceeded'); } };
  const r = slip.makeTicket(legs, 'parlay', '10', new Date(), () => 0, null, { why: 'Value' });
  assert.equal(r.ok, true); assert.equal(r.ticket.note.why, 'Value');
  assert.equal(slip.saveTickets(throws, [r.ticket]), false);
  assert.deepEqual(slip.loadTickets(throws), { ok: false, tickets: [] });
});

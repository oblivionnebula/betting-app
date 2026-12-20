// T40 tester: practice-journal notes, edge cases (logic only; T41 screen not built). Run: node --test
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execSync } = require('node:child_process');
const S = require('../src/slip.js');

const ROOT = path.join(__dirname, '..', '..');
const GAME = {
  id: '2026_12_DEN_PIT', away: 'DEN', home: 'PIT', kickoff: '2026-11-27T20:00:00Z',
  spread: -4.5, awaySpreadOdds: -118, homeSpreadOdds: -102, total: 37.5, overOdds: -101, underOdds: -119, awayML: -248, homeML: 205,
};
const legs = [S.lineLeg(GAME, 'spread', 'HOME'), S.lineLeg(GAME, 'total', 'OVER')];
const D = new Date(2026, 11, 20, 10);
const mem = (init) => { const m = Object.assign({}, init); return { m, getItem: (k) => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = String(v); } }; };

// The pre-T40 slip.js, pulled from git (parent commit), for "unchanged" comparisons.
function oldSlip() {
  const dir = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 't40-old-'));
  fs.writeFileSync(path.join(dir, 'slip.js'), execSync('git show 3ac67e4:app/src/slip.js', { cwd: ROOT }));
  fs.copyFileSync(path.join(ROOT, 'app/src/odds.js'), path.join(dir, 'odds.js'));
  fs.copyFileSync(path.join(ROOT, 'app/src/parlay.js'), path.join(dir, 'parlay.js'));
  return require(path.join(dir, 'slip.js'));
}

test('check 2 / 6: without notes, ticket objects and ticketText are identical to the pre-T40 code', () => {
  const O = oldSlip();
  for (const mode of ['parlay', 'singles']) {
    for (const note of [undefined, null, {}, { why: '', risk: '  ' }, { why: '\n\t ' }]) {
      const a = S.makeTicket(legs, mode, '25', D, () => 0.42, null, note).ticket;
      const b = O.makeTicket(legs, mode, '25', D, () => 0.42, null).ticket;
      assert.deepEqual(a, b);
      assert.equal(JSON.stringify(a), JSON.stringify(b));
      assert.equal(S.ticketText(a), O.ticketText(b));
    }
  }
});

test('check 5: old fts.tickets.v1 data (made by pre-T40 code, incl. weekly Our Slip records) loads and re-saves byte-identical', () => {
  const O = oldSlip();
  const p = O.makeTicket(legs, 'parlay', '10', D, () => 0.1).ticket;
  const s = O.makeTicket(legs, 'singles', '5', D, () => 0.2).ticket;
  const graded = Object.assign({}, p, { no: 'FTS-2026-11-01-0001', legs: p.legs.map((l) => Object.assign({}, l, { result: 'won' })) });
  const weekly = Object.assign({}, p, { no: 'FTS-2026-11-02-0002', kind: 'weekly', book: 'Fake Book', weekOf: '2026-11-23', bookPayout: 123.45 });
  const raw = JSON.stringify([p, s, graded, weekly]);
  const st = mem({ 'fts.tickets.v1': raw });
  const back = S.loadTickets(st);
  assert.equal(back.ok, true);
  assert.equal(back.tickets.length, 4);
  assert.equal(JSON.stringify(back.tickets), raw);
  assert.equal(S.saveTickets(st, back.tickets), true);
  assert.equal(st.m['fts.tickets.v1'], raw);
  back.tickets.forEach((t) => assert.deepEqual(S.noteLines(t), []));
  // Old code can still read new tickets (e.g. Nebula opens an older build): note field is just ignored.
  const nt = S.makeTicket(legs, 'parlay', '10', D, () => 0.3, null, { why: 'Value' }).ticket;
  assert.equal(O.loadTickets(mem({ 'fts.tickets.v1': JSON.stringify([nt]) })).tickets.length, 1);
});

test('check 3: 200 limit counts UTF-16 code units, same as textarea maxlength (emoji, combining, CJK)', () => {
  const cases = [
    ['a', 1], ['\u{1F600}', 2], ['e\u0301', 2], ['\u4E2D', 1], ['\u{1F468}\u200D\u{1F469}\u200D\u{1F467}', 8],
  ];
  for (const [unit, len] of cases) {
    assert.equal(unit.length, len);
    const fits = unit.repeat(Math.floor(200 / len));
    assert.ok(fits.length <= 200);
    assert.deepEqual(S.cleanNote({ why: fits }), { why: fits, risk: null }, JSON.stringify(unit));
    const over = fits + unit; // first one past what maxlength=200 allows
    assert.ok(over.length > 200);
    assert.equal(S.cleanNote({ why: over }), null, JSON.stringify(unit));
  }
  // 199 'a' + 1 emoji = 201 code units: maxlength=200 would block it too.
  assert.equal(S.cleanNote({ why: 'a'.repeat(199) + '\u{1F600}' }), null);
  // Lone surrogate (maxlength can cut a pair in half on paste) round-trips through storage.
  const half = 'a'.repeat(199) + '\uD83D';
  const t = S.makeTicket(legs, 'parlay', '10', D, () => 0, null, { why: half }).ticket;
  assert.equal(t.note.why, half);
  const st = mem();
  S.saveTickets(st, [t]);
  assert.deepEqual(S.loadTickets(st).tickets, [t]);
  // Newlines inside count as 1 each (textarea value uses LF).
  assert.ok(S.cleanNote({ why: 'a\n'.repeat(100) }));
});

test('awkward inputs: whitespace-only, wrong types, arrays, numbers, boxed strings; input not mutated', () => {
  for (const n of [null, undefined, 0, 5, NaN, true, 'text', [], ['x'], [{ why: 'x' }], new String('x'), () => 1,
    { why: '\u00A0\u2003\uFEFF' }, { why: ' ', risk: '\r\n' }]) {
    assert.equal(S.cleanNote(n), null, String(n));
    const t = S.makeTicket(legs, 'parlay', '10', D, () => 0, null, n);
    assert.equal(t.ok, true);
    assert.equal('note' in t.ticket, false);
  }
  for (const bad of [{ why: 5 }, { why: true }, { why: ['x'] }, { why: { s: 'x' } }, { why: new String('x') }, { why: 'ok', risk: 0 }]) {
    assert.equal(S.cleanNote(bad), null, JSON.stringify(bad));
  }
  const input = Object.freeze({ why: '  hi  ', risk: null, extra: 'x' });
  const t = S.makeTicket(legs, 'parlay', '10', D, () => 0, null, input).ticket;
  assert.deepEqual(t.note, { why: 'hi', risk: null }); // extra keys not copied
  assert.equal(input.why, '  hi  ');
  // A bad slip still fails as before even with a note.
  assert.equal(S.makeTicket(legs, 'parlay', '0', D, () => 0, null, { why: 'x' }).ok, false);
});

test('check 4: HTML / script text kept literally in note and ticketText', () => {
  const evil = '<img src=x onerror=alert(1)>&amp;"\'';
  const t = S.makeTicket(legs, 'parlay', '10', D, () => 0, null, { why: '<b>hi</b>', risk: evil }).ticket;
  assert.equal(t.note.why, '<b>hi</b>');
  assert.equal(t.note.risk, evil);
  const txt = S.ticketText(t);
  assert.ok(txt.includes('Why I like it at this price: <b>hi</b>'));
  assert.ok(txt.includes('What could go wrong: ' + evil));
});

test('check 1 / 6: note lines sit between legs and stake, only filled ones shown, order why then risk', () => {
  const t = S.makeTicket(legs, 'singles', '10', D, () => 0, null, { risk: 'Snow' }).ticket;
  assert.deepEqual(t.note, { why: null, risk: 'Snow' });
  const lines = S.ticketText(t).split('\n');
  const h = lines.indexOf('What I wrote:');
  assert.ok(h > lines.findIndex((l) => l.startsWith('2. ')));
  assert.equal(lines[h + 1], 'What could go wrong: Snow');
  assert.ok(h < lines.findIndex((l) => l.startsWith('Stake:')));
  assert.ok(!lines.some((l) => l.startsWith('Why I like it')));
});

test('load: broken notes stripped, ticket kept; stray whitespace/missing field normalised; huge note dropped', () => {
  const base = S.makeTicket(legs, 'parlay', '10', D, () => 0).ticket;
  const list = [
    Object.assign({}, base, { no: 'a', note: [] }),
    Object.assign({}, base, { no: 'b', note: { why: 'x'.repeat(100000) } }),
    Object.assign({}, base, { no: 'c', note: { why: '  pad  ', risk: '' } }),
    Object.assign({}, base, { no: 'd', note: { risk: 'Wind' } }),
    Object.assign({}, base, { no: 'e', note: 42 }),
    Object.assign({}, base, { no: 'f', note: { why: '', risk: '' } }),
  ];
  const st = mem({ 'fts.tickets.v1': JSON.stringify(list) });
  const got = S.loadTickets(st).tickets;
  assert.deepEqual(got.map((t) => t.no), ['a', 'b', 'c', 'd', 'e', 'f']);
  assert.equal('note' in got[0], false);
  assert.equal('note' in got[1], false);
  assert.deepEqual(got[2].note, { why: 'pad', risk: null });
  assert.deepEqual(got[3].note, { why: null, risk: 'Wind' });
  assert.equal('note' in got[4], false);
  assert.equal('note' in got[5], false);
  got.forEach((t) => assert.equal(S.isTicket(t), true));
  // Raw store is not rewritten by loading.
  assert.equal(st.m['fts.tickets.v1'], JSON.stringify(list));
});

test('blocked / throwing / null storage: tickets with notes still made; load reports not ok', () => {
  const throwing = { getItem: () => { throw new Error('SecurityError'); }, setItem: () => { throw new Error('QuotaExceededError'); } };
  const r = S.makeTicket(legs, 'parlay', '10', D, () => 0, null, { why: 'Value', risk: 'Injury' });
  assert.equal(r.ok, true);
  assert.equal(S.saveTickets(throwing, [r.ticket]), false);
  assert.equal(S.saveTickets(null, [r.ticket]), false);
  assert.deepEqual(S.loadTickets(throwing), { ok: false, tickets: [] });
  assert.deepEqual(S.loadTickets(null), { ok: false, tickets: [] });
});

test('noteLines/ticketText tolerate junk ticket.note in memory', () => {
  const base = S.makeTicket(legs, 'parlay', '10', D, () => 0).ticket;
  for (const n of [null, 'x', 5, [], { why: 9 }, { why: 'y'.repeat(201) }]) {
    const t = Object.assign({}, base, { note: n });
    assert.deepEqual(S.noteLines(t), []);
    assert.equal(S.ticketText(t), S.ticketText(base));
  }
  assert.deepEqual(S.noteLines(null), []);
  assert.deepEqual(S.noteLines(undefined), []);
});

test('index.html inline copy of slip.js matches app/src/slip.js', () => {
  const html = fs.readFileSync(path.join(ROOT, 'app/index.html'), 'utf8');
  const src = fs.readFileSync(path.join(ROOT, 'app/src/slip.js'), 'utf8');
  const body = src.slice(src.indexOf("var STORE_KEY"), src.lastIndexOf('};'));
  assert.ok(html.includes(body), 'index.html slip block differs from src/slip.js');
});

// Snapshot validation, import, cards, ranking and rendered wording. Run: node --test
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const schema = require('../src/schema.js');
const cards = require('../src/cards.js');
const render = require('../src/render.js');
const glossary = require('../src/glossary.js');

const DEMO_TEXT = fs.readFileSync(path.join(__dirname, '..', 'samples', 'demo-snapshot.json'), 'utf8');
const demo = () => JSON.parse(DEMO_TEXT);
const NOW = new Date('2026-11-27T12:00:00Z');
const BUILT_IN = { builtInDemo: true }; // the demo bundled in the app (frozen clock)
const byId = (list, id) => list.find((c) => c.id === id);

test('the sample snapshot is valid', () => {
  const r = schema.parseSnapshotText(DEMO_TEXT);
  assert.deepEqual(r.errors, []);
  assert.equal(r.ok, true);
  assert.equal(r.snapshot.metadata.status, 'demo');
});

test('malformed JSON gives a specific error', () => {
  const r = schema.parseSnapshotText('{ "metadata": ');
  assert.equal(r.ok, false);
  assert.match(r.errors[0], /isn't valid JSON/);
  assert.match(schema.parseSnapshotText('   ').errors[0], /Paste a snapshot first/);
  assert.match(schema.parseSnapshotText('[]').errors[0], /JSON object/);
});

test('invalid fields name the exact place', () => {
  const cases = [
    [(d) => { d.markets[2].american_odds = '-110'; }, 'markets[2].american_odds must be a number like -110 or +120'],
    [(d) => { d.markets[0].american_odds = 50; }, 'markets[0].american_odds must be a number like -110 or +120'],
    [(d) => { d.markets[0].american_odds = 0; }, 'markets[0].american_odds must be a number like -110 or +120'],
    [(d) => { delete d.markets[1].captured_at; }, 'markets[1].captured_at is missing (write null if unknown)'],
    [(d) => { d.markets[0].side = 'more'; }, 'markets[0].side must be "over" or "under"'],
    [(d) => { d.markets[0].game_id = 'nope'; }, 'markets[0].game_id must match'],
    [(d) => { d.metadata.status = 'live'; }, 'metadata.status must be "demo" or "imported"'],
    [(d) => { d.games[0].kickoff = '2026-12-06 13:00'; }, 'games[0].kickoff must be a date and time with a timezone'],
    [(d) => { d.games[0].kickoff = '2026-12-06T13:00:00'; }, 'games[0].kickoff must be a date and time with a timezone'],
    [(d) => { delete d.evidence[3].value; }, 'evidence[3].value is missing (write null if unknown)'],
    [(d) => { d.analysis[1].projection.probability = 58; }, 'analysis[1].projection.probability must be a number between 0 and 1'],
    [(d) => { delete d.analysis[0].projection; }, 'analysis[0].projection is missing'],
    [(d) => { d.analysis[0].market_id = 'x'; }, 'analysis[0].market_id must match'],
    [(d) => { d.markets[1].id = d.markets[0].id; }, 'markets[1].id is used twice']
  ];
  cases.forEach(([breakIt, expected]) => {
    const d = demo(); breakIt(d);
    const r = schema.validateSnapshot(d);
    assert.equal(r.ok, false, expected);
    assert.ok(r.errors.some((e) => e.startsWith(expected)), 'expected "' + expected + '" in ' + JSON.stringify(r.errors));
  });
});

test('zero and explicit null are valid; unknown extra fields are allowed', () => {
  const d = demo();
  d.evidence[0].value = 0;
  d.evidence[1].value = null;
  d.markets[0].american_odds = null;
  d.weather = [{ game_id: d.games[0].id, temp_f: 41 }];
  d.games[0].game_lines = { spread: -3.5 };
  d.evidence[2].vs_total = 'over';
  assert.deepEqual(schema.validateSnapshot(d).errors, []);
});

test('a bad import keeps the last valid snapshot', () => {
  const good = demo();
  const bad = schema.importSnapshot(good, '{"metadata": {}}');
  assert.equal(bad.snapshot, good);
  assert.ok(bad.errors.length > 0);
  const notJson = schema.importSnapshot(good, 'hello');
  assert.equal(notJson.snapshot, good);
  const ok = schema.importSnapshot(good, DEMO_TEXT);
  assert.deepEqual(ok.errors, []);
  assert.notEqual(ok.snapshot, good);
});

test('a pasted snapshot claiming "demo" is judged against the real clock', () => {
  const d = demo(); // status "demo", prices captured Dec 5-6 2026
  const later = new Date('2026-12-20T12:00:00Z'); // two weeks after these games
  const pasted = cards.buildCards(d, later); // no builtInDemo flag = pasted/imported
  assert.ok(pasted.length > 0);
  pasted.forEach((c) => {
    assert.equal(c.verdict, 'pass', c.id);
    assert.equal(c.edge, null, c.id);
  });
  // The same file as the bundled demo uses its frozen clock and keeps its examples.
  assert.equal(byId(cards.buildCards(d, later, BUILT_IN), 'demo-m1').verdict, 'look');
  // The status bar tells a pasted "demo" file that the device clock is used.
  assert.match(render.renderStatus(d), /checked against this device's clock/);
  assert.doesNotMatch(render.renderStatus(d, BUILT_IN), /device's clock/);
});

test('demo scenarios: worth a look, stale Pass, whole-number line with a push', () => {
  const list = cards.buildCards(demo(), NOW, BUILT_IN);
  assert.equal(list.length, 3);
  const a = byId(list, 'demo-m1'), b = byId(list, 'demo-m2'), c = byId(list, 'demo-m3');
  assert.equal(a.verdict, 'look');
  assert.ok(a.edge > 0.04 && a.edge < 0.05);
  assert.equal(b.verdict, 'pass');
  assert.match(b.passReason, /hours old/);
  assert.equal(b.edge, null);
  assert.equal(c.market.line, 5);
  assert.equal(c.record.pushes, 1);
  assert.ok(c.record.rows.some((r) => r.result === 'push'));
  assert.equal(c.projection, null);
  assert.equal(c.edge, null, 'no projection, no edge');
});

test('ranking never uses hit rate', () => {
  const list = cards.buildCards(demo(), NOW, BUILT_IN);
  // Banks has the higher hit rate, but Vale ranks first because only Vale has a projected edge.
  assert.ok(byId(list, 'demo-m3').record.hitRate > byId(list, 'demo-m1').record.hitRate);
  assert.deepEqual(list.map((c) => c.id), ['demo-m1', 'demo-m3', 'demo-m2']);
  // Changing past results (hit rate) must not change the order.
  const d = demo();
  d.evidence.forEach((e) => { if (e.player_id === 'demo-wr-vale') e.value = 0; });
  d.evidence.push(...[1, 2, 3, 4, 5].map((i) => ({ player_id: 'demo-wr-vale', game_date: '2025-10-0' + i, opponent: 'X', stat_type: 'receiving_yards', value: 0, unit: 'yards', role_note: null, comparable_role: true, source: null })));
  assert.deepEqual(cards.buildCards(d, NOW, BUILT_IN).map((c) => c.id), ['demo-m1', 'demo-m3', 'demo-m2']);
});

test('shows at most 3 cards', () => {
  const d = demo();
  d.analysis.push(Object.assign({}, d.analysis[1], { market_id: 'demo-m1-other' }), Object.assign({}, d.analysis[0], { market_id: 'demo-m2-other' }));
  assert.deepEqual(schema.validateSnapshot(d).errors, []);
  assert.equal(cards.buildCards(d, NOW, BUILT_IN).length, 3);
});

test('two analyses for the same market are rejected', () => {
  const d = demo();
  d.analysis.push(Object.assign({}, d.analysis[1])); // second analysis for demo-m1
  const r = schema.validateSnapshot(d);
  assert.equal(r.ok, false);
  assert.deepEqual(r.errors, ['analysis[3].market_id is already used by analysis[1] ("demo-m1"); use one analysis per market']);
});

test('alternate book is never labeled BetMGM and becomes a Pass', () => {
  const d = demo();
  d.analysis[1].market_id = 'demo-m1-other'; // point Vale's analysis at the Other book price
  const card = byId(cards.buildCards(d, NOW, BUILT_IN), 'demo-m1-other');
  assert.equal(card.bookLabel, 'Other book');
  assert.equal(card.verdict, 'pass');
  assert.match(card.passReason, /No BetMGM price/);
  assert.equal(card.edge, null);
  const html = render.renderCard(card, d);
  assert.match(html, /No BetMGM price in this snapshot\./);
  assert.match(html, /data-term="sportsbook">Other book</);
  assert.doesNotMatch(html, /data-term="sportsbook">BetMGM</);
  // On the Vale demo card, the Other book price is listed under its own name.
  const vale = byId(cards.buildCards(demo(), NOW, BUILT_IN), 'demo-m1');
  assert.equal(vale.otherPrices[0].bookLabel, 'Other book');
  assert.match(render.renderDetail(vale), /<li>Other book: /);
});

test('missing price is a Pass with no edge', () => {
  const d = demo();
  d.markets[0].american_odds = null;
  const card = byId(cards.buildCards(d, NOW, BUILT_IN), 'demo-m1');
  assert.equal(card.verdict, 'pass');
  assert.equal(card.passReason, 'No price in this snapshot');
  assert.equal(card.edge, null);
  assert.doesNotMatch(render.renderCard(card, d), /Estimated edge/);
});

test('rendered screen: no projection means no edge; hit rate is not a win chance; demo never says live', () => {
  const d = demo();
  const list = cards.buildCards(d, NOW, BUILT_IN);
  const html = render.renderStatus(d) + render.renderCards(list, d);
  const banks = render.renderCard(byId(list, 'demo-m3'), d);
  assert.match(banks, /No projection — no edge shown/);
  assert.doesNotMatch(banks, /Estimated edge/);
  assert.match(render.renderCard(byId(list, 'demo-m1'), d), /Estimated edge/);
  assert.match(html, /This is what happened, not a win chance/);
  assert.doesNotMatch(html, /win probability/i);
  assert.doesNotMatch(html.replace(/<[^>]+>/g, ' '), /\blive\b/i);
  assert.match(html, /DEMO DATA/);
  assert.match(html, /−115<\/button> <button[^>]*>53\.5%/, 'break-even % sits right next to the odds');
  // imported status bar is not called live either
  d.metadata.status = 'imported';
  assert.doesNotMatch(render.renderStatus(d).replace(/<[^>]+>/g, ' '), /\blive\b/i);
});

test('every underlined word on screen has a glossary entry', () => {
  const d = demo();
  const html = render.renderCards(cards.buildCards(d, NOW, BUILT_IN), d) + render.renderStatus(d) +
    cards.buildCards(d, NOW, BUILT_IN).map((c) => render.renderDetail(c)).join('');
  const keys = [...html.matchAll(/data-term="([^"]+)"/g)].map((m) => m[1]);
  assert.ok(keys.length > 10);
  keys.forEach((k) => assert.ok(glossary.TERMS[k], 'missing glossary entry: ' + k));
});

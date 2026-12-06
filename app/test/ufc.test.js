// U1 — UFC tab v1 (docs/specs/u1-ufc-tab.md): every expected number in spec section 5, the build step, and a browser check at 320/390px.
// Uses frozen copies of the two real cards (fixtures/ufc/, same as data/ufc/ on 2026-12-06) so later results don't break it.
// Run: node --test
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const { pathToFileURL } = require('url');
const U = require('../src/ufc.js');
const odds = require('../src/odds.js');
const plain = require('../src/plain.js');
const { buildHtml, readUfc, ufcWithoutPrices } = require('../build.js');

const UFC_DIR = path.join(__dirname, 'fixtures', 'ufc');
const DATA_FILE = path.join(__dirname, 'fixtures', 'app-data.json');
const load = (f) => JSON.parse(fs.readFileSync(path.join(UFC_DIR, f), 'utf8'));
const RIYADH = load('2026-12-05-riyadh.json');
const U335 = load('2026-12-12-ufc335.json');
const CARDS = [RIYADH, U335];
const pct = (p) => (p * 100).toFixed(1) + '%';
const text = (html) => html.replace(/<[^>]+>/g, ' ').replace(/&#39;/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ');

test('Riyadh: each favorite, its no-vig %, and the result (spec table)', () => {
  const want = [
    ['Israel Adesanya', -172, '60.8%', 'lost'], ['Ian Machado Garry', -154, '57.5%', 'won'], ['Luke Riley', -125, '53.2%', 'won'],
    ['Islam Dulatov', -162, '59.2%', 'lost'], ['Akbar Abdullaev', -310, '72.6%', 'lost'], ['Magomed Tuchalov', -185, '62.2%', 'won'],
    ['Uran Satybaldiev', -150, '57.4%', 'won'], ['Abdul Hussein', -200, '64.3%', 'won'], ['Mateusz Rebecki', -141, '56.2%', 'lost'],
    ['Matthieu Letho Duclos', -123, '52.6%', 'won'], ['Jafel Filho', -135, '55.1%', 'won'], ['Pavel Andrusca', -130, '54.3%', 'won'],
    ['Marco Tulio', -192, '63.1%', 'lost'], ['Anvarbek Daniyalbekov', -290, '71.4%', 'won']];
  assert.equal(RIYADH.fights.length, 14);
  RIYADH.fights.forEach((f, i) => {
    const fav = U.favorite(f);
    assert.equal(fav.name, want[i][0], 'fight ' + (i + 1));
    assert.equal(fav.price, want[i][1]);
    assert.equal(pct(fav.chance), want[i][2], fav.name);
    assert.equal(pct(U.noVig(f.a_odds, f.b_odds).a), want[i][2]);
    assert.equal(U.grade(f), want[i][3], fav.name);
  });
  assert.equal(pct(odds.breakEven(-172)), '63.2%');
  assert.equal(pct(odds.breakEven(145)), '40.8%');
});

test('Riyadh record: 9–5, +$82.44 on $1,400, rounded once', () => {
  const r = U.record(CARDS);
  assert.deepEqual([r.won, r.lost, r.excluded, r.staked, r.fights, r.cards], [9, 5, 0, 1400, 14, 1]);
  assert.ok(Math.abs(r.net - (582.4365 - 500)) < 0.0001, String(r.net));
  assert.equal(U.signedMoney(r.net), '+$82.44');
  // Rounding each fight first gives $82.43 — the spec calls that wrong.
  const perFight = RIYADH.fights.map((f) => (U.grade(f) === 'won' ? Math.round(odds.profit(U.favorite(f).price, 100) * 100) / 100 : -100)).reduce((a, b) => a + b, 0);
  assert.equal(perFight.toFixed(2), '82.43');
  const h = text(U.screenHtml(CARDS, '2026-12-06'));
  assert.match(h, /9–5/);
  assert.match(h, /If you'd bet \$100 on every favorite: \+\$82\.44 \(on \$1,400\)/);
  assert.match(h, /14 fights on 1 card\. That's a tiny sample — a few upsets swing it\./);
  assert.match(U.screenHtml(CARDS, '2026-12-06'), /class="num hit">\+\$82\.44/);
});

test('UFC 335: favorites, no-vig %, Pinas vs. Ewert has no prices', () => {
  const want = [['Charles Oliveira', '57.1%'], ['Sergei Pavlovich', '65.0%'], ['Brandon Moreno', '65.1%'], null, ['Ethyn Ewing', '70.8%'],
    ['Chris Padilla', '67.8%'], ['Cody Haddon', '74.0%'], ['Quentin Pasley', '75.4%'], ['Michelle Montague', '56.4%'], ['Roque Conceicao', '68.1%']];
  U335.fights.forEach((f, i) => {
    const fav = U.favorite(f);
    if (!want[i]) { assert.equal(fav, null); assert.equal(U.noVig(f.a_odds, f.b_odds), null); return; }
    assert.equal(fav.name, want[i][0]);
    assert.equal(pct(fav.chance), want[i][1], fav.name);
  });
  assert.equal(pct(odds.breakEven(-137)), '57.8%');
  assert.equal(pct(odds.breakEven(130)), '43.5%');
  assert.equal(plain.winOn(-137), '$72.99');
});

test('screen text: tiles, chance line, no-prices fight, card order, source line, closing line', () => {
  const html = U.screenHtml(CARDS, '2026-12-06'), t = text(html);
  assert.match(t, /Oliveira −137 57\.8% \$100 wins \$72\.99/);
  assert.match(t, /Diego Lopes \+130 43\.5% \$100 wins \$130/);
  assert.match(t, /Market's chance : Charles Oliveira 57\.1% \( juice removed\)/);
  assert.match(t, /Damian Pinas No prices yet Chris Ewert No prices yet/);
  assert.match(html, /<span class="side-add is-off is-fav"><span class="pick-tag fav-tag">Favorite<\/span><span class="side-name">Charles Oliveira/);
  assert.equal((html.match(/is-fav/g) || []).length, 9, 'one favorite per priced fight');
  assert.ok(t.indexOf('Charles Oliveira') < t.indexOf('Sergei Pavlovich') && t.indexOf('Michelle Montague') < t.indexOf('Roque Conceicao'), 'card order');
  assert.match(t, /Lightweight · 5 rounds Main card/);
  assert.match(t, /Sat, Dec 12, 2026 · T-Mobile Arena, Las Vegas/);
  assert.match(t, /Start time: Main card 9:00pm ET/);
  assert.match(t, /Prices: best price across several books \(decimal, converted to American\), not one sportsbook\. Source: diaryofaprogambler\.com\. Captured Dec 6, 2026\. Not BetMGM prices\./);
  assert.match(t, /Source: mmaindex\.com\. Captured Dec 5, 2026\. Not BetMGM prices\./);
  assert.match(t, /Favorite: Israel Adesanya −172 63\.2% Winner: Roman Kopylov · Decision \(unanimous\), R5/);
  assert.match(t, /Winner: Ian Machado Garry · TKO \(punches\), R4, 3:48/);
  assert.match(t, /Draw or no contest: the bet is refunded, so it doesn't count in the record\./);
  assert.match(html, /<p class="learn learn-line" role="note">🧠 Market favorite, not proven\. Practice only\.<\/p>$/);
  assert.doesNotMatch(html, /<a\b|https?:|slip-add|side-plus/);
  assert.equal(t.match(/BetMGM/g).length, t.match(/Not BetMGM prices\./g).length);
  assert.equal(plain.bannedIn(t), null);
  assert.doesNotMatch(t, /sure thing|free money|guarantee|\block\b/i);
  assert.doesNotMatch(t, /Waiting for results/);
  assert.match(text(U.screenHtml(CARDS, '2026-12-13')), /Waiting for results\./);
  ['moneyline', 'minus-odds', 'plus-odds', 'break-even', 'implied-probability', 'juice'].forEach((k) => assert.ok(html.includes('data-term="' + k + '"'), k));
});

test('next/last card, domain and calendar dates', () => {
  assert.equal(U.nextCard(CARDS).event, 'UFC 335: Oliveira vs. Lopes');
  assert.equal(U.lastCard(CARDS).event, RIYADH.event);
  const later = Object.assign({}, U335, { date: '2026-12-19', event: 'Later' });
  const older = Object.assign({}, RIYADH, { date: '2026-11-01', event: 'Older' });
  assert.equal(U.nextCard([later, U335]).event, 'UFC 335: Oliveira vs. Lopes', 'soonest upcoming');
  assert.equal(U.lastCard([RIYADH, older]).event, RIYADH.event, 'latest final');
  assert.equal(U.domainOf('https://www.mmaindex.com/events/x'), 'mmaindex.com');
  assert.equal(U.domainOf('not a url'), '');
  assert.equal(U.dateText('2026-12-12'), 'Sat, Dec 12, 2026');
  assert.equal(U.dateText('2026-12-05'), 'Sat, Dec 5, 2026');
  // In US time zones Date.parse('2026-12-12') is Dec 11 local; ours must still say Dec 12.
  ['America/New_York', 'America/Chicago', 'America/Los_Angeles', 'Pacific/Honolulu'].forEach((tz) => {
    const out = execFileSync(process.execPath, ['-e', 'const U=require(process.argv[1]);process.stdout.write(U.dateText("2026-12-12")+"|"+new Date(Date.parse("2026-12-12")).getDate())', require.resolve('../src/ufc.js')], { env: Object.assign({}, process.env, { TZ: tz }) }).toString();
    assert.equal(out, 'Sat, Dec 12, 2026|11', tz);
  });
});

test('draw and no contest are refunded and left out of the record; equal prices = no favorite', () => {
  const f = (o) => Object.assign({ a: 'A Fighter', a_odds: -150, b: 'B Fighter', b_odds: 130, winner: 'A Fighter', method: 'KO', round: 1, time: null }, o);
  const card = { schema: 'ufc-card-v1', status: 'final', date: '2026-01-01', event: 'Test', location: 'X', odds: {}, fights: [
    f({}), f({ winner: 'B Fighter' }), f({ winner: null, method: 'Draw (split)' }), f({ winner: null, method: 'no contest (eye poke)' }), f({ winner: null, method: 'NC' }),
    f({ a_odds: -110, b_odds: -110 }), f({ a_odds: null }), f({ winner: null, method: null })] };
  assert.deepEqual(card.fights.map(U.grade), ['won', 'lost', 'draw', 'nc', 'nc', 'none', 'none', 'none']);
  const r = U.record([card]);
  assert.deepEqual([r.won, r.lost, r.excluded, r.staked], [1, 1, 3, 200]);
  assert.ok(Math.abs(r.net - (66.6667 - 100)) < 0.001);
  assert.equal(U.signedMoney(r.net), '−$33.33');
  const h = U.screenHtml([card], '2026-12-06'), t = text(h);
  assert.match(h, /chip st-push">Draw</); assert.match(h, /chip st-push">NC</);
  assert.match(t, /Draw — bet refunded/); assert.match(t, /No contest — bet refunded/);
  assert.match(h, /class="num miss">−\$33\.33/);
  assert.match(t, /No result yet/);
  const even = U.screenHtml([Object.assign({}, card, { status: 'upcoming', fights: [f({ a_odds: -110, b_odds: -110, winner: null })] })], '2026-01-01');
  assert.match(text(even), /Even fight: the market has no favorite\./);
  assert.doesNotMatch(even, /is-fav/);
});

test('empty states', () => {
  const t = text(U.screenHtml([], '2026-12-06'));
  assert.match(t, /No upcoming card yet\./);
  assert.match(t, /No finished cards yet\./);
  assert.match(t, /No record yet\./);
  assert.match(t, /How UFC bets work/);
});

test('build: inlines BL_UFC from data/ufc; public without prices strips them; broken JSON fails loudly', () => {
  const cards = readUfc(UFC_DIR);
  assert.deepEqual(cards.map((c) => c.date), ['2026-12-05', '2026-12-12']);
  const grab = (html) => JSON.parse(/window\.BL_UFC = (.*);\n/.exec(html)[1].replace(/\\u003c/g, '<'));
  const priv = grab(buildHtml({ dataFile: DATA_FILE, ufcDir: UFC_DIR }));
  assert.equal(priv[1].fights[0].a_odds, -137);
  const pubPrices = grab(buildHtml({ public: true, prices: true, dataFile: DATA_FILE, ufcDir: UFC_DIR }));
  assert.equal(pubPrices[1].fights[0].a_odds, -137);
  const pub = grab(buildHtml({ public: true, dataFile: DATA_FILE, ufcDir: UFC_DIR }));
  pub.forEach((c) => c.fights.forEach((f) => { assert.equal('a_odds' in f, false); assert.equal('b_odds' in f, false); }));
  const t = text(U.screenHtml(pub, '2026-12-06'));
  assert.match(t, /No prices yet/); assert.match(t, /No record yet\./);
  assert.doesNotMatch(t, /57\.1%|\$72\.99/);
  assert.equal(ufcWithoutPrices(cards)[0].fights[0].winner, 'Roman Kopylov', 'results stay');
  const html = buildHtml({ dataFile: DATA_FILE, ufcDir: UFC_DIR });
  assert.ok(html.indexOf('// ---- ufc.js ----') < html.indexOf('// ---- screens.js ----'));

  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ufc-'));
  try {
    fs.writeFileSync(path.join(dir, 'a.json'), JSON.stringify({ schema: 'other' }));
    fs.writeFileSync(path.join(dir, 'b.json'), JSON.stringify(RIYADH));
    assert.equal(readUfc(dir).length, 1, 'other schemas skipped');
    fs.writeFileSync(path.join(dir, 'c.json'), '{ broken');
    assert.throws(() => buildHtml({ dataFile: DATA_FILE, ufcDir: dir }), /c\.json is not valid JSON/);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

// ---- U2 polish ----
const fight = (o) => Object.assign({ a: 'A Fighter', a_odds: -150, b: 'B Fighter', b_odds: 130, winner: null, method: null, round: null, time: null, weight: 'Lightweight', rounds: 3 }, o);
const upcoming = (fights, extra) => Object.assign({ schema: 'ufc-card-v1', status: 'upcoming', date: '2026-12-20', event: 'Test card', location: 'Somewhere',
  odds: { type: 'sample prices', source: 'https://example.com/x', captured: '2026-12-06' }, fights }, extra);

test('U2: an even no-vig split (−100/+100, +100/+100, −110/−110) is an even fight, not a favorite', () => {
  [[-100, 100], [100, -100], [100, 100], [-100, -100], [-110, -110], [120, 120]].forEach(([a, b]) => {
    const f = fight({ a_odds: a, b_odds: b });
    assert.equal(U.favorite(f), null, a + '/' + b);
    const html = U.screenHtml([upcoming([f])], '2026-12-06');
    assert.doesNotMatch(html, /is-fav|fav-tag/, a + '/' + b);
    assert.match(text(html), /Even fight: the market has no favorite\./, a + '/' + b);
    assert.doesNotMatch(text(html), /Market's chance/);
  });
  assert.equal(U.favorite(fight({ a_odds: -101, b_odds: 100 })).name, 'A Fighter', 'a hair off even still has a favorite');
  // A finished −100/+100 fight is not graded either way.
  const fin = { schema: 'ufc-card-v1', status: 'final', date: '2026-12-01', event: 'Old', location: 'X', odds: {}, fights: [fight({ a_odds: -100, b_odds: 100, winner: 'A Fighter', method: 'KO', round: 1 })] };
  assert.equal(U.grade(fin.fights[0]), 'none');
  assert.equal(U.record([fin]).fights, 0);
  assert.match(text(U.screenHtml([fin], '2026-12-06')), /No favorite/);
});

test('U2: no contest and draw are graded in any spelling or case', () => {
  ['No-contest', 'No contest', 'NO CONTEST', 'no-contest (accidental foul)', 'No Contest', 'NC', 'nc', 'Nc (overturned)', ' No-Contest '].forEach((m) =>
    assert.equal(U.grade(fight({ winner: null, method: m })), 'nc', m));
  ['Draw', 'draw', 'DRAW', 'Draw (majority)', 'draw (split)'].forEach((m) => assert.equal(U.grade(fight({ winner: null, method: m })), 'draw', m));
  ['Decision (unanimous)', 'KO', 'Nocturnal choke'].forEach((m) => assert.notEqual(U.grade(fight({ winner: 'A Fighter', method: m })), 'nc', m));
  const card = { schema: 'ufc-card-v1', status: 'final', date: '2026-12-01', event: 'Old', location: 'X', odds: {},
    fights: [fight({ winner: 'A Fighter', method: 'KO' }), fight({ method: 'No-contest' }), fight({ method: 'draw' })] };
  const r = U.record([card]);
  assert.deepEqual([r.won, r.lost, r.excluded, r.staked], [1, 0, 2, 100]);
  assert.match(text(U.screenHtml([card], '2026-12-06')), /No contest — bet refunded/);
});

test('U2: a card header with missing location or price info never prints undefined/null/NaN', () => {
  const bad = /undefined|null|NaN|· ·|· \.|^ ·|· $/;
  const cases = [
    { location: undefined }, { location: null }, { location: '' }, { odds: undefined }, { odds: null }, { odds: {} },
    { odds: { source: 'https://example.com/a' } }, { odds: { type: 'sample prices' } }, { odds: { captured: 'not a date' } },
    { location: undefined, odds: undefined, date: undefined, notes: null, start_times_note: null }];
  cases.forEach((extra, i) => {
    const html = U.screenHtml([upcoming([fight({})], extra), Object.assign(upcoming([fight({ winner: 'A Fighter', method: 'KO', round: 1 })], extra), { status: 'final', date: 'date' in extra ? extra.date : '2026-12-01' })], '2026-12-06');
    const t = text(html);
    assert.doesNotMatch(t, /undefined|null|NaN/, 'case ' + i);
    (html.match(/<p class="ufc-when">([^<]*)<\/p>/g) || []).forEach((p) => assert.doesNotMatch(p.replace(/<[^>]+>/g, ''), bad, 'case ' + i + ': ' + p));
    (html.match(/<p class="small muted ufc-source">([^<]*)<\/p>/g) || []).forEach((p) => assert.match(p, /Not BetMGM prices\.<\/p>$/));
  });
  // No location: just the date, no dangling " · ".
  assert.match(U.screenHtml([upcoming([fight({})], { location: undefined })], '2026-12-06'), /<p class="ufc-when">Sun, Dec 20, 2026<\/p>/);
  // No price info at all: no source line.
  assert.doesNotMatch(U.screenHtml([upcoming([fight({})], { odds: undefined })], '2026-12-06'), /ufc-source|BetMGM/);
  assert.equal(U.sourceText({ source: 'https://www.example.com/a' }), 'Source: example.com. Not BetMGM prices.');
  assert.equal(U.sourceText({ type: 'sample prices', captured: '2026-12-06' }), 'Prices: sample prices. Captured Dec 6, 2026. Not BetMGM prices.');
  assert.equal(U.sourceText(undefined), '');
});

test('U2: public build without prices hides the "Prices: … Not BetMGM prices." line; with prices keeps it', () => {
  const grab = (html) => JSON.parse(/window\.BL_UFC = (.*);\n/.exec(html)[1].replace(/\\u003c/g, '<'));
  const pub = grab(buildHtml({ public: true, dataFile: DATA_FILE, ufcDir: UFC_DIR }));
  pub.forEach((c) => assert.equal('odds' in c, false));
  const html = U.screenHtml(pub, '2026-12-06'), t = text(html);
  assert.doesNotMatch(t, /Prices:|BetMGM|Source:|Captured/);
  assert.doesNotMatch(html, /ufc-source|is-fav/);
  assert.match(t, /Sat, Dec 12, 2026 · T-Mobile Arena, Las Vegas/, 'rest of the header stays');
  assert.match(t, /Winner: Roman Kopylov/, 'results stay');
  const withPrices = text(U.screenHtml(grab(buildHtml({ public: true, prices: true, dataFile: DATA_FILE, ufcDir: UFC_DIR })), '2026-12-06'));
  assert.equal((withPrices.match(/Not BetMGM prices\./g) || []).length, 2);
  const priv = text(U.screenHtml(grab(buildHtml({ dataFile: DATA_FILE, ufcDir: UFC_DIR })), '2026-12-06'));
  assert.equal((priv.match(/Not BetMGM prices\./g) || []).length, 2);
});

test('U2: the Favorite tag is muted (no lime), so it never reads as our pick', () => {
  const css = fs.readFileSync(path.join(__dirname, '..', 'src', 'styles.css'), 'utf8');
  const rules = css.split('}').filter((r) => /\.is-fav|\.fav-tag/.test(r.split('{')[0]));
  assert.ok(rules.length >= 2, 'is-fav and fav-tag rules exist');
  rules.forEach((r) => assert.doesNotMatch(r, /accent-primary|accent-on|#A3FF12/i, r.trim()));
  assert.match(css, /\.pick-tag\.fav-tag\s*\{[^}]*color:\s*var\(--text-secondary\)[^}]*background:\s*transparent/);
});

// ---- U2 Tester edge cases ----
test('U2 test: odd or missing prices never make a favorite or crash the screen', () => {
  [['+100', '-100'], ['100', -100], ['EVEN', 100], [-100, undefined], [undefined, undefined], [0, 0], [0, -150], ['abc', 100], [NaN, 100], [-150, '+130'], [-100.5, 100], [-150, null]].forEach(([a, b]) => {
    const f = fight({ a_odds: a, b_odds: b });
    assert.equal(U.favorite(f), null, String(a) + '/' + String(b));
    const t = text(U.screenHtml([upcoming([f])], '2026-12-06'));
    assert.match(t, /No prices yet/, String(a) + '/' + String(b));
    assert.doesNotMatch(t, /Even fight|Market's chance|undefined|NaN/, String(a) + '/' + String(b));
  });
  assert.equal(U.favorite(fight({ a_odds: 150, b_odds: -150 })).name, 'B Fighter', 'favorite on the b side');
});

test('U2 test: a record where every fight is a no contest or draw says "No record yet"', () => {
  const card = { schema: 'ufc-card-v1', status: 'final', date: '2026-12-01', event: 'Old', location: 'X', odds: {},
    fights: [fight({ winner: null, method: 'NC' }), fight({ winner: 'A Fighter', method: 'No-contest (overturned)' }), fight({ method: 'Draw (split)' })] };
  const r = U.record([card]);
  assert.deepEqual([r.won, r.lost, r.excluded, r.staked, r.net, r.fights], [0, 0, 3, 0, 0, 0]);
  const t = text(U.screenHtml([card], '2026-12-06'));
  assert.match(t, /No record yet\./);
  assert.doesNotMatch(t, /\$0|0–0|NaN/);
});

test('U2 test: empty cards (no fights, no date, no event) render without undefined/null/NaN', () => {
  [{ status: 'upcoming' }, { status: 'final' }, { status: 'final', fights: [] }, { status: 'upcoming', date: 'bad', event: null, location: null, odds: { type: null, source: null, captured: 'nope' } },
    { status: 'upcoming', date: '2099-01-01', event: NaN, location: NaN, odds: { type: NaN } }, { status: 'final', date: '2026-01-01', location: '  ', event: 'X', odds: { type: '  ', source: '', captured: '' } }].forEach((c, i) => {
    const html = U.screenHtml([c], '2026-12-06');
    assert.doesNotMatch(text(html), /undefined|null|NaN/, 'case ' + i);
    (html.match(/<p class="ufc-when">[^<]*<\/p>/g) || []).forEach((p) => assert.doesNotMatch(p, />\s*·|·\s*</, 'case ' + i + ': ' + p));
  });
  assert.match(text(U.screenHtml([], '2026-12-06')), /No upcoming card yet\.[\s\S]*No finished cards yet\.[\s\S]*No record yet\./);
});

test('U2 test: real Riyadh card record matches the hand count (9–5, +$82.44 on $1,400)', () => {
  const real = JSON.parse(fs.readFileSync(path.join(__dirname, '..', '..', 'data', 'ufc', '2026-12-05-riyadh.json'), 'utf8'));
  let w = 0, l = 0, net = 0;
  real.fights.forEach((f) => { const fav = f.a_odds < f.b_odds ? 'a' : 'b', p = f[fav + '_odds'];
    if (f.winner === f[fav]) { w++; net += p < 0 ? 10000 / -p : p; } else { l++; net -= 100; } });
  const r = U.record([real]);
  assert.deepEqual([r.won, r.lost, r.excluded, r.staked], [w, l, 0, 1400]);
  assert.deepEqual([w, l], [9, 5]);
  assert.equal(U.signedMoney(r.net), '+$82.44');
  assert.equal(Math.round(net * 100), Math.round(r.net * 100));
});

// Gaps found by Tester (2026-12-06), fixed in U2 fix.
test('U2 test: "No–contest" with a unicode dash (en/em/hyphen chars) grades as NC', () => {
  ['No–contest', 'No—contest', 'No‐contest', 'No‑contest', 'No−contest', 'No \u00a0 contest', '  NC  '].forEach((m) => assert.equal(U.grade(fight({ winner: 'A Fighter', method: m })), 'nc', m));
  assert.equal(U.grade({ a: 'A', b: 'B', a_odds: -150, b_odds: 130, winner: 'A', method: 'No–contest' }), 'nc');
});
test('U2 test: draw written as "Majority Draw" / "Split Draw" grades as draw', () => {
  ['Majority Draw', 'Split draw', 'Technical Draw', 'Draw (majority)', 'DRAW'].forEach((m) => assert.equal(U.grade(fight({ winner: 'A Fighter', method: m })), 'draw', m));
  ['Withdrawn', 'KO/TKO'].forEach((m) => assert.equal(U.grade(fight({ winner: 'A Fighter', method: m })), 'won', m));
});
test('U2 fix: draw/NC with no winner shows the refunded wording, not "No result yet"', () => {
  [['Majority Draw', 'Draw — bet refunded'], ['No—contest', 'No contest — bet refunded']].forEach(([m, want]) => {
    const t = text(U.screenHtml([{ status: 'final', date: '2026-12-01', event: 'Old', fights: [fight({ winner: null, method: m })] }], '2026-12-06'));
    assert.ok(t.includes(want), m);
    assert.doesNotMatch(t, /No result yet/);
  });
});
test('U2 test: fight tile head and result row never print "undefined" when weight/rounds/method/round are missing', () => {
  const up = text(U.screenHtml([upcoming([{ a: 'A Fighter', b: 'B Fighter', a_odds: -150, b_odds: 130 }])], '2026-12-06'));
  assert.doesNotMatch(up, /undefined/);
  const fin = { status: 'final', date: '2026-12-01', event: 'Old', fights: [{ a: 'A Fighter', b: 'B Fighter', a_odds: -150, b_odds: 130, winner: 'A Fighter' }] };
  assert.doesNotMatch(text(U.screenHtml([fin], '2026-12-06')), /undefined/);
});
test('U2 fix: fight tile head leaves out missing weight/rounds cleanly', () => {
  const head = (o) => { const m = /ufc-fight-head">(.*?)<\/p>/.exec(U.screenHtml([upcoming([fight(o)])], '2026-12-06')); return m ? text(m[1]).trim() : null; };
  assert.equal(head({}), 'Lightweight · 3 rounds');
  assert.equal(head({ rounds: undefined }), 'Lightweight');
  assert.equal(head({ weight: undefined }), '3 rounds');
  assert.equal(head({ weight: null, rounds: NaN }), null);
  assert.equal(head({ weight: '', rounds: null, card: 'main' }), 'Main card');
  assert.equal(head({ weight: undefined, card: 'prelims' }), '3 rounds Prelims');
});
test('U2 fix: result row leaves out missing method/round/time cleanly', () => {
  const row = (o) => { const m = /Winner: [^<]*/.exec(U.screenHtml([{ status: 'final', date: '2026-12-01', event: 'Old', fights: [fight(o)] }], '2026-12-06')); return m && m[0]; };
  assert.equal(row({ winner: 'A Fighter', method: 'KO/TKO', round: 2, time: '4:12' }), 'Winner: A Fighter · KO/TKO, R2, 4:12');
  assert.equal(row({ winner: 'A Fighter' }), 'Winner: A Fighter');
  assert.equal(row({ winner: 'A Fighter', method: 'KO/TKO' }), 'Winner: A Fighter · KO/TKO');
  assert.equal(row({ winner: 'A Fighter', round: 3 }), 'Winner: A Fighter · R3');
  assert.equal(row({ winner: 'A Fighter', method: 'Decision', round: NaN, time: undefined }), 'Winner: A Fighter · Decision');
});
test('U2 fix: UFC tab never prints undefined/null/NaN with sparse fights', () => {
  const sparse = [{ a: 'A Fighter', b: 'B Fighter' }, { a: 'A Fighter', b: 'B Fighter', a_odds: -150, b_odds: 130, weight: null, rounds: NaN, winner: 'A Fighter', method: null, round: null, time: null }, {}];
  const t = text(U.screenHtml([upcoming(sparse), { status: 'final', date: '2026-12-01', event: 'Old', fights: sparse }], '2026-12-06'));
  assert.doesNotMatch(t, /undefined|null|NaN|Rundefined/);
});

// ---- Browser (spec section 6) ----
let playwright = null;
try { playwright = require('playwright'); } catch (e) { playwright = null; }
const skip = playwright ? false : 'playwright not available';
const ALLOWED_HOSTS = ['api.open-meteo.com', 'site.api.espn.com']; // same allow-list as browser.test.js

test('browser: UFC tab at 320 and 390px — fits, keyboard, 44px targets, no outside links, footer, wording', { skip }, async () => {
  const FILE = path.join(__dirname, '..', '.test-ufc-' + process.pid + '.html');
  fs.writeFileSync(FILE, buildHtml({ dataFile: DATA_FILE, ufcDir: UFC_DIR }));
  const browser = await playwright.chromium.launch();
  try {
    for (const width of [320, 390]) {
      const context = await browser.newContext({ viewport: { width, height: 800 }, hasTouch: true, isMobile: true });
      const hosts = [];
      await context.route('**/*', (r) => { const u = r.request().url(); if (u.startsWith('file:')) return r.continue(); hosts.push(new URL(u).hostname); return r.abort(); });
      await context.addInitScript(() => { try { localStorage.setItem('bl-age-ok', 'yes'); } catch (e) { /* none */ } });
      const page = await context.newPage();
      const errors = [];
      page.on('pageerror', (e) => errors.push(String(e)));
      await page.goto(pathToFileURL(FILE).href);

      // 6 tabs (Our Slip added in S1; "Calc" under 360px), labels don't overlap.
      const labels = await page.$$eval('.tabbar .tab:not([hidden]) > span', (els) => els.map((e) => { const r = e.getBoundingClientRect(); return { t: e.innerText, l: r.left, r: r.right }; }));
      assert.deepEqual(labels.map((x) => x.t), ['Learn', width < 360 ? 'Calc' : 'Calculators', 'Glossary', 'Progress', 'UFC', 'Our Slip']);
      for (let i = 1; i < labels.length; i++) assert.ok(labels[i].l >= labels[i - 1].r, 'tab labels overlap at ' + width + ': ' + labels[i - 1].t + '/' + labels[i].t);

      // Keyboard: Tab reaches the UFC tab; Enter opens it.
      await page.focus('.tab[data-tab="progress"]');
      await page.keyboard.press('Tab');
      assert.equal(await page.evaluate(() => document.activeElement.getAttribute('data-tab')), 'ufc');
      await page.keyboard.press('Enter');
      assert.equal(await page.getAttribute('.tab[data-tab="ufc"]', 'aria-current'), 'page');
      assert.ok(await page.locator('#screen-ufc').isVisible());
      assert.equal(await page.locator('.group-head[data-group="ufc"] .lede').innerText(), 'Who the betting market favors in each fight, and how the favorites did.');

      const body = await page.locator('#ufc-body').innerText();
      assert.match(body, /Next card/i); assert.match(body, /Last card: results/i); assert.match(body, /Favorites record/i);
      assert.match(body, /Sat, Dec 12, 2026/);
      assert.match(body, /−137 57\.8%/); assert.match(body, /\$100 wins \$72\.99/); assert.match(body, /\+130 43\.5%/);
      assert.match(body, /9–5/); assert.match(body, /\+\$82\.44 \(on \$1,400\)/);
      assert.equal((body.match(/BetMGM/g) || []).length, (body.match(/Not BetMGM prices\./g) || []).length);
      assert.ok((body.match(/Not BetMGM prices\./g) || []).length === 2);
      assert.equal(plain.bannedIn(body), null);
      assert.doesNotMatch(body, /sure thing|free money|guarantee|\block\b/i);

      // No sideways scroll; names wrap inside their tiles.
      assert.ok(await page.evaluate((w) => document.documentElement.scrollWidth <= w, width), 'fits ' + width);
      const spill = await page.$$eval('#ufc-body .side-add', (els) => els.filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent));
      assert.deepEqual(spill, [], 'tile content spills at ' + width);

      // Only underlined words are interactive; no links, no "+", no slip buttons.
      assert.equal(await page.locator('#ufc-body a, #ufc-body .slip-add, #ufc-body .side-plus').count(), 0);
      assert.equal(await page.locator('#ufc-body button:not(.term)').count(), 0);

      // 44px: tab and result rows (their boxes).
      const small = await page.$$eval('.tab[data-tab="ufc"], #ufc-body .ufc-result', (els) =>
        els.map((e) => { const r = e.getBoundingClientRect(); return { k: e.className + ' ' + e.textContent.slice(0, 20), h: r.height, w: r.width }; }).filter((r) => r.h < 44));
      assert.deepEqual(small, [], '44px targets at ' + width);
      assert.equal(await page.locator('#ufc-body .ufc-result').count(), 14);

      // Every underlined word is reachable with Tab, with a visible focus ring, and opens the glossary.
      const termCount = await page.locator('#ufc-body .term').count();
      await page.evaluate(() => document.activeElement && document.activeElement.blur()); // start from the top of the page
      const reached = new Set();
      for (let i = 0; i < termCount + 10 && reached.size < termCount; i++) {
        await page.keyboard.press('Tab');
        const info = await page.evaluate(() => {
          const a = document.activeElement, all = Array.from(document.querySelectorAll('#ufc-body .term'));
          const s = getComputedStyle(a);
          return { idx: all.indexOf(a), ring: s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) > 0 };
        });
        if (info.idx >= 0) { reached.add(info.idx); assert.ok(info.ring, 'focus ring on term ' + info.idx); }
      }
      assert.equal(reached.size, termCount, 'every term reachable with Tab');
      await page.locator('#ufc-body .term[data-term="juice"]').first().focus();
      await page.keyboard.press('Enter');
      assert.equal(await page.locator('#sheet-backdrop').isVisible(), true, 'juice opens the glossary');
      await page.keyboard.press('Escape');

      // T27: words stay one line tall; on touch their invisible tap area is ≥44px wide and one line tall (never over the next line).
      if (await page.locator('#tooltip').isVisible()) await page.keyboard.press('Escape'); // no tooltip left on top of the words
      const missed = await page.$$eval('#ufc-body .term', (els) => {
        const out = [];
        els.forEach((e, i) => {
          e.scrollIntoView({ block: 'center' });
          const r = e.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
          const dx = Math.max(21, r.width / 2 - 1), dy = Math.max(parseFloat(getComputedStyle(e).lineHeight), r.height) / 2 - 1;
          [[0, 0], [0, -dy], [0, dy], [-dx, 0], [dx, 0]].forEach(([x, y]) => {
            const px = cx + x, py = cy + y;
            if (px < 0 || py < 0 || px >= innerWidth || py >= innerHeight) return;
            const hit = document.elementFromPoint(px, py);
            // A neighbour word's own text on the next line may win the overlap; anything else is a miss.
            const other = hit && hit.closest('.term');
            if (other && other !== e) { const o = other.getBoundingClientRect(); if (px >= o.left && px <= o.right && py >= o.top && py <= o.bottom) return; }
            if (!hit || !e.contains(hit)) out.push(i + ' ' + e.textContent + ' @' + x + ',' + y + ' -> ' + (hit ? hit.className || hit.tagName : 'none'));
          });
        });
        return out;
      });
      assert.deepEqual(missed, [], 'tap area ≥44px wide and one line tall on every UFC word at ' + width);

      // Footer and corner ? / % still there.
      assert.ok(await page.locator('.rg-footer').isVisible());
      assert.match(await page.locator('.rg-footer').innerText(), /1-800-GAMBLER/);
      assert.ok(await page.locator('#fab-help').isVisible()); assert.ok(await page.locator('#fab-calc').isVisible());

      // Menu > UFC opens the same screen.
      await page.click('.tab[data-tab="learn"]');
      await page.click('#menu-btn');
      await page.click('[data-menu-go="ufc"]');
      assert.ok(await page.locator('#screen-ufc').isVisible());

      assert.deepEqual(hosts.filter((h) => !ALLOWED_HOSTS.includes(h)), [], 'unexpected hosts');
      assert.deepEqual(errors, []);
      await context.close();
    }
  } finally {
    await browser.close();
    try { fs.unlinkSync(FILE); } catch (e) { /* gone */ }
  }
});

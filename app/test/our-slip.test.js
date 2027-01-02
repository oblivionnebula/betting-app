// S1 — "Our Slip" tab (docs/specs/s1-our-slip.md): every number in spec section 4, storage edge cases,
// the build step, and browser checks at 320, 390 and 1000px.
// Uses frozen copies of the week 13 team parlay: fixtures/slips/team-2026-w13.json = data/slips/ on 2026-12-06
// (moneyline + spread + total, Nebula 2026-12-06), and the earlier 3-moneyline version in fixtures/slips/replaced/
// (same layout as data/slips/replaced/, which the build must not read).
// Run: node --test
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { pathToFileURL } = require('url');
const O = require('../src/our-slip.js');
const S = require('../src/slip.js');
const odds = require('../src/odds.js');
const plain = require('../src/plain.js');
const { buildHtml, readSlips, slipsWithoutPrices } = require('../build.js');

const SLIPS_DIR = path.join(__dirname, 'fixtures', 'slips');
const DATA_FILE = path.join(__dirname, 'fixtures', 'app-data.json');
const W13 = JSON.parse(fs.readFileSync(path.join(SLIPS_DIR, 'team-2026-w13.json'), 'utf8'));
const OLD = JSON.parse(fs.readFileSync(path.join(SLIPS_DIR, 'replaced', 'team-2026-w13-moneylines.json'), 'utf8'));
const copy = (x) => JSON.parse(JSON.stringify(x));
const text = (html) => html.replace(/<[^>]+>/g, ' ').replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/\s+/g, ' ');
const pct = (p) => (p * 100).toFixed(1) + '%';
const near = (a, b, eps) => assert.ok(Math.abs(a - b) < (eps || 1e-6), a + ' vs ' + b);
const SUN = new Date(2026, 11, 6, 12, 0, 0); // Sun Dec 6, 2026 (local): week of Mon Nov 30
const finals = (map) => (id) => map[id] || null;
const PROMISE = /\block\b|guarantee|sure thing|free money/i;

// ---- Team practice parlay, earlier 3-moneyline version (market "who_wins" = moneyline): spec section 4 ----
test('team parlay: per-leg decimal, break-even and market chance (spec table)', () => {
  const want = [['DEN', -1140, 1.087719, '91.9%', 0.894], ['CIN', -397, 1.251889, '79.9%', 0.753], ['GB', -280, 1.357143, '73.7%', 0.738]];
  OLD.legs.forEach((l, i) => {
    assert.equal(l.side, want[i][0]); assert.equal(l.price, want[i][1]);
    near(1 + 100 / -l.price, want[i][2], 1e-6);
    assert.equal(pct(odds.breakEven(l.price)), want[i][3]);
    assert.equal(l.market_chance, want[i][4]);
  });
  near(1140 / 1240, odds.breakEven(-1140));
});

test('team parlay: combined 1.848027, $100 wins $84.80 (pays $184.80), needs 54.1%, all hit 49.7%, about −$8.19 per $100', () => {
  const n = O.teamNumbers(OLD);
  near(n.decimal, 1.848027, 1e-6);
  near(n.profit100, 84.80, 0.005);
  assert.equal((100 * n.decimal).toFixed(2), '184.80');
  near(n.breakEven, 0.5411, 0.0001);
  assert.equal(pct(n.breakEven), '54.1%');
  near(n.allHit, 0.496808, 1e-6);
  assert.equal(pct(n.allHit), '49.7%');
  assert.equal(n.avg100.toFixed(2), '-8.19');
  // A decimal under 2 is a minus price in American odds: risk $117.92 to win $100 (same 54.1% break-even). See the S1 report.
  near(n.american, -117.92, 0.005);
  assert.equal(O.comboOdds(n.american), '−118');
  near(odds.breakEven(-118), n.breakEven, 0.001);
});

test('team parlay: toTicket shape and sides (home = last part of game_id)', () => {
  assert.equal(O.homeCode('2026_13_MIA_DEN'), 'DEN');
  const t = O.toTicket(OLD);
  assert.equal(t.type, 'parlay'); assert.equal(t.stake, 100);
  assert.deepEqual(t.legs.map((l) => [l.odds, l.market, l.side, l.gameId, l.result]), [
    [-1140, 'moneyline', 'HOME', '2026_13_MIA_DEN', 'pending'], [-397, 'moneyline', 'AWAY', '2026_13_CIN_CLE', 'pending'],
    [-280, 'moneyline', 'AWAY', '2026_13_GB_NO', 'pending']]);
  assert.ok(S.isTicket(t), 'a valid ticket shape');
});

test('team parlay: today all legs pending → Open; record 0–0–0, 1 open, $0.00', () => {
  const g = O.gradeTeam(OLD, () => null);
  assert.equal(g.status, 'pending');
  const r = O.teamRecord([OLD], () => null);
  assert.deepEqual([r.won, r.lost, r.push, r.open, r.net], [0, 0, 0, 1, 0]);
  const html = O.teamHtml([OLD], () => null), t = text(html);
  assert.match(t, /Team practice parlay Practice Practice — not a real bet\. Not BetMGM prices\./);
  assert.match(t, /Week 13 · 2026 Open/);
  assert.match(t, /Broncos to win \(vs Dolphins\) Open Moneyline −1140 91\.9% Market's chance 89\.4% Sun, Dec 6, 2026, 1:05 PM PST/);
  assert.match(t, /Bengals to win \(at Browns\) Open Moneyline −397 79\.9% Market's chance 75\.3%/);
  assert.match(t, /Packers to win \(at Saints\) Open Moneyline −280 73\.7% Market's chance 73\.8%/);
  assert.match(t, /Combined odds −118 \$100 wins \$84\.80 Needs to win \? 54\.1% Market's chance all 3 hit 49\.7%/);
  assert.match(t, /Every leg must win\. One miss and the whole ticket loses\./);
  assert.match(t, /How we pick it: 3 legs = the three Strong who-wins practice picks .* at the logged prices\. Show me more/);
  assert.match(t, /Moneyline −1140 91\.9%/);
  assert.doesNotMatch(t, /approximate|about 49/i, 'every chance measured: exact');
  assert.match(t, /The market's chance \(49\.7%\) is below what this ticket needs \(54\.1%\)\. If the market is right, a \$100 ticket like this loses about \$8\.19 on average\. That gap is the house edge stacking up on every leg\./);
  assert.match(t, /Practice record 0–0–0 · Net per \$100 ticket: \$0\.00 · 1 open/);
  assert.match(html, /class="warn-box" role="note"/);
  assert.match(html, /class="more-btn"/);
  ['combined-odds', 'implied-probability', 'break-even'].forEach((k) => assert.ok(html.includes('data-term="' + k + '"'), k));
  assert.equal(t.match(/BetMGM/g).length, 1);
  assert.equal(plain.bannedIn(t), null);
  assert.doesNotMatch(t, PROMISE);
  assert.doesNotMatch(html, /<a\b|https?:/);
});

test('team parlay: fake finals — DEN 24–MIA 10 won; CLE 20–CIN 17 lost → ticket Lost, $0 back, −$100.00', () => {
  const ff = finals({ '2026_13_MIA_DEN': { away: 10, home: 24 }, '2026_13_CIN_CLE': { away: 17, home: 20 } });
  const g = O.gradeTeam(OLD, ff);
  assert.deepEqual(g.results, ['won', 'lost', 'pending']);
  assert.equal(g.status, 'lost'); assert.equal(g.returned, 0); assert.equal(g.net, -100);
  const r = O.teamRecord([OLD], ff);
  assert.deepEqual([r.won, r.lost, r.open, r.net], [0, 1, 0, -100]);
  const html = O.teamHtml([OLD], ff), t = text(html);
  assert.match(t, /Week 13 · 2026 Lost/);
  assert.match(t, /Broncos to win \(vs Dolphins\) Won/);
  assert.match(t, /Bengals to win \(at Browns\) Lost/);
  assert.match(t, /0–1–0 · Net per \$100 ticket: −\$100\.00/);
  assert.match(html, /class="num miss">−\$100\.00/);
  // Only DEN in: partly graded still reads Open.
  assert.match(text(O.teamHtml([OLD], finals({ '2026_13_MIA_DEN': { away: 10, home: 24 } }))), /Week 13 · 2026 Open/);
});

test('team parlay: all three win → Won +$84.80; a file result beats the score; non-NFL legs use only the file result', () => {
  const all = finals({ '2026_13_MIA_DEN': { away: 10, home: 24 }, '2026_13_CIN_CLE': { away: 27, home: 20 }, '2026_13_GB_NO': { away: 30, home: 3 } });
  const g = O.gradeTeam(OLD, all);
  assert.equal(g.status, 'won'); near(g.net, 84.80, 0.005);
  assert.match(text(O.teamHtml([OLD], all)), /1–0–0 · Net per \$100 ticket: \+\$84\.80/);
  const f = copy(OLD); f.legs[1].result = 'push';
  assert.deepEqual(O.gradeTeam(f, all).results, ['won', 'push', 'won'], 'file result wins over the score');
  const u = copy(OLD); u.legs[2].sport = 'UFC';
  assert.equal(O.gradeTeam(u, all).results[2], 'pending', 'non-NFL ignores scores');
  u.legs[2].result = 'won';
  assert.equal(O.gradeTeam(u, all).results[2], 'won');
});

test('team parlay: this week = highest (season, week); older weeks are the record, newest first; empty state', () => {
  const w12 = Object.assign(copy(OLD), { week: 12, legs: copy(OLD.legs).map((l) => Object.assign(l, { game_id: l.game_id.replace('_13_', '_12_') })) });
  w12.legs[0].result = 'lost';
  const w11 = Object.assign(copy(OLD), { week: 11 });
  w11.legs.forEach((l) => { l.game_id = l.game_id.replace('_13_', '_11_'); l.result = 'won'; });
  const old = Object.assign(copy(OLD), { season: 2025, week: 18 });
  const wk = O.splitWeeks([w12, OLD, old, w11]);
  assert.equal(wk.current.week, 13);
  assert.deepEqual(wk.past.map((f) => f.season + '-' + f.week), ['2025-18', '2026-11', '2026-12']);
  const t = text(O.teamHtml([w12, OLD, w11], () => null));
  assert.match(t, /Week 13 · 2026 Open/);
  assert.match(t, /1–1–0 · Net per \$100 ticket: −\$15\.20 · 1 open Week 12 · 3 legs · Lost −\$100\.00 Week 11 · 3 legs · Won \+\$84\.80/);
  assert.match(text(O.teamHtml([], () => null)), /No team parlay yet this week\./);
  assert.match(text(O.teamHtml([{ schema: 'other' }], () => null)), /No team parlay yet this week\./);
});

test('team parlay: public build without prices — rows and summary say prices are hidden', () => {
  const pub = slipsWithoutPrices([OLD]);
  assert.equal('price' in pub[0].legs[0], false);
  assert.equal(OLD.legs[0].price, -1140, 'original untouched');
  const html = O.teamHtml(pub, () => null), t = text(html);
  assert.equal((t.match(/Price hidden on this version/g) || []).length, 3);
  assert.equal((t.match(/Prices hidden on this version/g) || []).length, 2, 'summary + record');
  assert.doesNotMatch(t, /−1140|84\.80|54\.1%/);
  assert.match(t, /Week 13 · 2026 Open/);
  assert.equal(O.gradeTeam(pub[0], finals({ '2026_13_CIN_CLE': { away: 17, home: 20 } })).status, 'lost');
});

// ---- Team practice parlay, week 13 as replaced 2026-12-06: moneyline + spread + total (Nebula) ----
const JAX_CHI = '2026_13_JAX_CHI', DET_ATL = '2026_13_DET_ATL', MIA_DEN = '2026_13_MIA_DEN';

test('team w13: legs are a moneyline, a spread and a total; per-leg decimal, break-even and market chance', () => {
  const want = [['moneyline', 'DEN', null, -1140, 1.087719, '91.9%', 0.894], ['spread', 'JAX', 3.5, -112, 1.892857, '52.8%', 0.505],
    ['total', 'Over', 51.5, -108, 1.925926, '51.9%', null]];
  W13.legs.forEach((l, i) => {
    assert.deepEqual([l.market, l.side, l.line, l.price], want[i].slice(0, 4));
    near(1 + 100 / -l.price, want[i][4], 1e-6);
    assert.equal(pct(odds.breakEven(l.price)), want[i][5]);
    assert.equal(l.market_chance, want[i][6]);
  });
  assert.match(W13.legs[2].market_chance_note, /Line moved to 52\.5/);
});

test('team w13: combined 3.965284 → +297, $100 wins $296.53, needs 25.2%, all hit about 22.6% (50% for the total), about −$10.49 per $100', () => {
  const n = O.teamNumbers(W13);
  near(n.decimal, 1.087719 * 1.892857 * 1.925926, 1e-5);
  near(n.decimal, 3.965284, 1e-6);
  assert.equal(O.comboOdds(n.american), '+297');
  assert.equal(n.profit100.toFixed(2), '296.53');
  assert.equal(pct(n.breakEven), '25.2%');
  near(n.allHit, 0.894 * 0.505 * 0.5, 1e-12);
  near(n.allHit, 0.2257, 0.0001);
  assert.equal(pct(n.allHit), '22.6%');
  assert.deepEqual([n.approx, n.unmeasured, n.notes], [true, 1, [W13.legs[2].market_chance_note]]);
  assert.equal(n.avg100.toFixed(2), '-10.49');
  assert.ok(n.allHit < n.breakEven);
});

test('team w13: null market chance — 50% stand-in per unmeasured leg; no note still approximate; all measured is exact', () => {
  const two = copy(W13); two.legs[1].market_chance = null; delete two.legs[1].market_chance_note;
  const n2 = O.teamNumbers(two);
  near(n2.allHit, 0.894 * 0.5 * 0.5, 1e-12);
  assert.deepEqual([n2.approx, n2.unmeasured, n2.notes.length], [true, 2, 1]);
  assert.match(text(O.teamHtml([two], () => null)), /Approximate: 2 legs have no measured market chance, so each counts as 50%\. Line moved/);
  const missing = copy(W13); delete missing.legs[2].market_chance; delete missing.legs[2].market_chance_note;
  const nm = O.teamNumbers(missing);
  assert.deepEqual([nm.approx, nm.notes], [true, []]);
  assert.match(text(O.teamHtml([missing], () => null)), /Approximate: one leg has no measured market chance, so it counts as 50%\. Every leg/);
  const all = copy(W13); all.legs[2].market_chance = 0.48;
  const na = O.teamNumbers(all);
  assert.equal(na.approx, false); near(na.allHit, 0.894 * 0.505 * 0.48, 1e-12);
  const t = text(O.teamHtml([all], () => null));
  assert.match(t, /Market's chance all 3 hit 21\.7%/);
  assert.doesNotMatch(t, /approximate|about 21|not measured/i);
});

test('team w13: toTicket maps markets, sides and lines for the grader; old "who_wins" = moneyline; lineText', () => {
  const t = O.toTicket(W13);
  assert.deepEqual(t.legs.map((l) => [l.market, l.side, l.line, l.gameId]), [
    ['moneyline', 'HOME', null, MIA_DEN], ['spread', 'AWAY', 3.5, JAX_CHI], ['total', 'OVER', 51.5, DET_ATL]]);
  assert.ok(S.isTicket(t));
  near(t.payout, 396.5284, 1e-4);
  assert.equal(O.marketOf({ market: 'who_wins' }), 'moneyline');
  assert.equal(O.marketOf({ market: 'spread', line: null }), null, 'a spread without a line is not auto-graded');
  assert.equal(O.marketOf({ market: 'prop', line: 1.5 }), null);
  assert.deepEqual(W13.legs.map(O.lineText), ['', 'Jaguars +3.5', 'Over 51.5']);
  assert.equal(O.lineText({ market: 'spread', side: 'SF', line: -3.5 }), '49ers −3.5');
  assert.equal(O.lineText({ market: 'total', side: 'Under', line: 44 }), 'Under 44');
  assert.equal(O.toTicket({ legs: [{ market: 'total', side: 'Under', line: 44, price: -110 }] }).legs[0].side, 'UNDER');
});

test('team w13: spread and total legs grade from final scores (win / loss / push) with slip.gradeLeg rules', () => {
  const g = (map, f) => O.gradeTeam(f || W13, finals(map)).results;
  // JAX +3.5 at CHI (JAX is away).
  assert.equal(g({ [JAX_CHI]: { away: 21, home: 24 } })[1], 'won', 'lose by 3, +3.5 covers');
  assert.equal(g({ [JAX_CHI]: { away: 20, home: 24 } })[1], 'lost', 'lose by 4');
  assert.equal(g({ [JAX_CHI]: { away: 27, home: 24 } })[1], 'won', 'win outright');
  const three = copy(W13); three.legs[1].line = 3;
  assert.equal(g({ [JAX_CHI]: { away: 21, home: 24 } }, three)[1], 'push', 'lose by exactly 3 on +3');
  // Over 51.5, DET at ATL.
  assert.equal(g({ [DET_ATL]: { away: 30, home: 22 } })[2], 'won', '52 points');
  assert.equal(g({ [DET_ATL]: { away: 30, home: 21 } })[2], 'lost', '51 points');
  const at52 = copy(W13); at52.legs[2].line = 52;
  assert.equal(g({ [DET_ATL]: { away: 30, home: 22 } }, at52)[2], 'push', 'exactly 52 on 52');
  const under = copy(W13); under.legs[2].side = 'Under';
  assert.equal(g({ [DET_ATL]: { away: 30, home: 21 } }, under)[2], 'won', 'Under 51.5 with 51');
  // Moneyline still grades.
  assert.equal(g({ [MIA_DEN]: { away: 10, home: 24 } })[0], 'won');
});

test('team w13: whole ticket — all win +$296.53; a pushed leg drops out (parlay push rule); a miss loses $100', () => {
  const win = { [MIA_DEN]: { away: 10, home: 24 }, [JAX_CHI]: { away: 21, home: 24 }, [DET_ATL]: { away: 30, home: 22 } };
  const w = O.gradeTeam(W13, finals(win));
  assert.equal(w.status, 'won'); assert.equal(w.net.toFixed(2), '296.53');
  assert.match(text(O.teamHtml([W13], finals(win))), /Week 13 · 2026 Won .* 1–0–0 · Net per \$100 ticket: \+\$296\.53/);
  const p = copy(W13); p.legs[1].line = 3;
  const pg = O.gradeTeam(p, finals(win));
  assert.deepEqual(pg.results, ['won', 'push', 'won']);
  assert.equal(pg.status, 'won');
  near(pg.net, 100 * (1 + 100 / 1140) * (1 + 100 / 108) - 100, 1e-9);
  assert.equal(pg.net.toFixed(2), '109.49');
  const lost = Object.assign({}, win, { [DET_ATL]: { away: 30, home: 21 } });
  const lg = O.gradeTeam(W13, finals(lost));
  assert.deepEqual([lg.status, lg.returned, lg.net], ['lost', 0, -100]);
  const allPush = copy(W13); allPush.legs.forEach((l) => { l.result = 'push'; });
  const ap = O.gradeTeam(allPush, finals(win));
  assert.deepEqual([ap.status, ap.returned, ap.net], ['push', 100, 0], 'file results win over scores; all push = stake back');
  // Partly graded still reads Open.
  assert.match(text(O.teamHtml([W13], finals({ [JAX_CHI]: win[JAX_CHI] }))), /Week 13 · 2026 Open/);
});

test('team w13 screen: kind + line per leg, price + break-even, about 22.6% approximate with the note, rule first sentence + Show me more', () => {
  const html = O.teamHtml([W13], () => null), t = text(html);
  assert.match(t, /Broncos to win \(vs Dolphins\) Open Moneyline −1140 91\.9% Market's chance 89\.4%/);
  assert.match(t, /Jaguars \+3\.5 \(at Bears\) Open Spread · Jaguars \+3\.5 −112 52\.8% Market's chance 50\.5%/);
  assert.match(t, /Lions at Falcons: Over 51\.5 total points Open Total · Over 51\.5 −108 51\.9% Market's chance not measured \(counted as 50%\)/);
  ['moneyline', 'spread', 'total', 'combined-odds', 'implied-probability', 'break-even'].forEach((k) => assert.ok(html.includes('data-term="' + k + '"'), k));
  assert.match(t, /Combined odds \+297 \$100 wins \$296\.53 Needs to win \? 25\.2% Market's chance all 3 hit \(approximate\) about 22\.6%/);
  assert.match(t, /Approximate: one leg has no measured market chance, so it counts as 50%\. Line moved to 52\.5 by Dec 1, so not measured; totals are priced near 50%\./);
  assert.match(t, /Every leg must win\. One miss and the whole ticket loses\./);
  assert.match(t, /How we pick it: one leg of each kind from this week's practice log .* the total = the strongest total pick \(Strong, else Lean\)\. Show me more ▾ Logged before the first kickoff at the logged prices\./);
  assert.match(html, /id="more-os-rule-2026-13" hidden><p class="small">Logged before the first kickoff/);
  assert.match(t, /The market's chance \(about 22\.6%, approximate\) is below what this ticket needs \(25\.2%\)\. If the market is right, a \$100 ticket like this loses about \$10\.49 on average \(approximate, using the 50% stand-in\)\. That gap is the house edge stacking up on every leg\./);
  assert.match(t, /Practice record 0–0–0 · Net per \$100 ticket: \$0\.00 · 1 open/);
  assert.equal((html.match(/class="more-btn"/g) || []).length, 2);
  assert.equal(t.match(/BetMGM/g).length, 1);
  assert.equal(plain.bannedIn(t), null);
  assert.doesNotMatch(t, PROMISE);
  assert.doesNotMatch(html, /<a\b|https?:/);
  assert.deepEqual(O.splitRule('One. Two. Three.'), { first: 'One.', rest: 'Two. Three.' });
  assert.deepEqual(O.splitRule('Just one'), { first: 'Just one', rest: '' });
  assert.doesNotMatch(text(O.teamHtml([Object.assign(copy(W13), { rule: '' })], () => null)), /How we pick it/);
});

test('team w13: public build without prices hides prices and the approximate numbers; kinds and lines stay', () => {
  const t = text(O.teamHtml(slipsWithoutPrices([W13]), () => null));
  assert.equal((t.match(/Price hidden on this version/g) || []).length, 3);
  assert.match(t, /Spread · Jaguars \+3\.5 Price hidden/);
  assert.doesNotMatch(t, /\+297|296\.53|25\.2%|22\.6%|approximate/i);
});

// ---- Nebula's weekly parlay ----
const legA = S.propLeg({ label: 'Packers to win', odds: -110, key: 'hand|a' });
const legB = S.propLeg({ label: 'Over 44.5', odds: 120, key: 'hand|b' });

test('weekly: −110 and +120, $50 → +320, needs 23.8%, pays $210.00, profit $160.00', () => {
  const s = O.weeklySummary([legA, legB], '50', '');
  near(s.decimal, 1.909091 * 2.2, 1e-5); near(s.decimal, 4.2, 1e-9);
  assert.equal(O.comboOdds(s.american), '+320');
  assert.equal(pct(s.breakEven), '23.8%');
  assert.equal(s.payout.toFixed(2), '210.00'); assert.equal(s.profit.toFixed(2), '160.00');
  assert.equal(s.overPlan, false);
  const typed = O.weeklySummary([legA, legB], '50', '209.50');
  assert.equal(typed.payout, 209.5); near(typed.profit, 159.5);
  assert.equal(O.weeklySummary([legA], '50', '').error, 'A parlay needs at least 2 legs.');
  assert.equal(O.weeklySummary([legA, legB], '', '').payout, null, 'no stake yet: odds only');
  assert.equal(O.weeklySummary([legA, Object.assign({}, legB, { odds: NaN })], '50', '').error, odds.ODDS_ERROR);
});

test('weekly: stake and payout rules ($1–$1,000, over $100 warns but saves, payout above stake)', () => {
  assert.deepEqual(O.checkStake('50'), { ok: true, stake: 50, overPlan: false });
  assert.equal(O.checkStake('150').overPlan, true);
  ['', '0', '0.5', '1001', 'abc', '-5'].forEach((x) => assert.equal(O.checkStake(x).error, 'Enter an amount from $1 to $1,000.', x));
  assert.equal(O.checkStake('$1,000').stake, 1000);
  assert.deepEqual(O.checkPayout('', 50), { ok: true, value: null });
  assert.equal(O.checkPayout('209.5', 50).value, 209.5);
  ['50', '40', 'x'].forEach((x) => assert.equal(O.checkPayout(x, 50).error, 'The payout should be more than what you bet.', x));
  const over = O.makeWeekly([legA, legB], { stake: '150' }, SUN, () => 0.1, []);
  assert.equal(over.ok, true, 'over the plan still saves');
});

test('weekly: makeWeekly builds a ticket with kind, book, weekOf and bookPayout; errors in plain words', () => {
  const r = O.makeWeekly([legA, legB], { stake: '50', book: '  My Book  ', payout: '209.50' }, SUN, () => 0.1234, []);
  assert.equal(r.ok, true);
  const t = r.ticket;
  assert.deepEqual([t.kind, t.book, t.weekOf, t.bookPayout, t.type, t.stake], ['weekly', 'My Book', '2026-11-30', 209.5, 'parlay', 50]);
  assert.equal(t.payout.toFixed(2), '210.00');
  assert.ok(S.isTicket(t), 'isTicket still passes weekly tickets');
  assert.ok(S.isWeekly(t));
  assert.equal(O.makeWeekly([legA, legB], { stake: '50', book: 'x'.repeat(60) }, SUN).ticket.book.length, 40);
  assert.equal(O.makeWeekly([legA, legB], { stake: '50', book: '   ' }, SUN).ticket.book, null);
  assert.equal(O.makeWeekly([legA, legB], { stake: '50' }, SUN).ticket.bookPayout, null);
  assert.equal(O.makeWeekly([legA], { stake: '50' }, SUN).error, 'A parlay needs at least 2 legs.');
  assert.equal(O.makeWeekly([legA, legB], { stake: '2000' }, SUN).error, 'Enter an amount from $1 to $1,000.');
  assert.equal(O.makeWeekly([legA, legB], { stake: '50', payout: '45' }, SUN).error, 'The payout should be more than what you bet.');
  assert.match(O.makeWeekly([legA, Object.assign({}, legB, { odds: 50 })], { stake: '50' }, SUN).error, /^Leg 2: Odds need to look like/);
});

test('weekly grading: won + no push + bookPayout → returned $209.50; push or practice tickets ignore it', () => {
  const t = O.makeWeekly([legA, legB], { stake: '50', payout: '209.50' }, SUN).ticket;
  t.legs.forEach((l) => { l.result = 'won'; });
  const g = S.gradeTicket(t, null);
  assert.equal(g.status, 'won'); assert.equal(g.returned, 209.5);
  const noBook = O.makeWeekly([legA, legB], { stake: '50' }, SUN).ticket;
  noBook.legs.forEach((l) => { l.result = 'won'; });
  assert.equal(S.gradeTicket(noBook, null).returned.toFixed(2), '210.00');
  const pushed = copy(t); pushed.legs[1].result = 'push';
  assert.equal(S.gradeTicket(pushed, null).returned.toFixed(2), (50 * (1 + 100 / 110)).toFixed(2), 'a push re-prices without the book payout');
  const practice = copy(t); delete practice.kind;
  assert.equal(S.gradeTicket(practice, null).returned.toFixed(2), '210.00', 'practice tickets never use bookPayout');
  const lost = copy(t); lost.legs[0].result = 'lost';
  assert.equal(S.gradeTicket(lost, null).returned, 0);
});

test('weekly: week of (local Monday) and labels', () => {
  assert.equal(O.weekOf(SUN), '2026-11-30');
  assert.equal(O.weekOf(new Date(2026, 10, 30, 0, 1)), '2026-11-30', 'Monday');
  assert.equal(O.weekOf(new Date(2026, 11, 7, 9)), '2026-12-07');
  assert.equal(O.weekRange('2026-11-30'), 'Mon Nov 30 – Sun Dec 6');
  assert.equal(O.weekShort('2026-11-23'), 'Nov 23');
  assert.equal(O.signedMoney(134.2), '+$134.20'); assert.equal(O.signedMoney(-50), '−$50.00'); assert.equal(O.signedMoney(0), '$0.00');
});

function weekly(weekOfDate, results, stake, extra) {
  const t = O.makeWeekly([legA, legB, S.propLeg({ label: 'Third', odds: 150, key: 'hand|c' })], Object.assign({ stake: String(stake || 50) }, extra), weekOfDate, Math.random).ticket;
  t.legs.forEach((l, i) => { l.result = results[i] || 'pending'; });
  return t;
}

test('weekly screen: empty week, logged card, season so far with past weeks newest first', () => {
  const empty = text(O.mineHtml({ list: [], now: SUN, saved: true }));
  assert.match(empty, /^ Nebula's weekly parlay You place this bet yourself\. The app only keeps the record\. Saved on this device only\. This week · Mon Nov 30 – Sun Dec 6 No parlay logged for this week yet\. Log this week's parlay/);
  assert.match(empty, /Season so far No weeks logged yet\./);
  assert.match(text(O.mineHtml({ list: [], now: SUN, saved: false })), /The app only keeps the record\. This browser won't let the app save, so this record lasts until you close the page\./);
  assert.match(text(O.mineHtml({ list: [], now: SUN, isPublic: true })), /^ Your weekly parlay /);

  const nov23 = weekly(new Date(2026, 10, 25), ['won', 'lost', 'won']); // Lost −$50.00
  const nov16 = weekly(new Date(2026, 10, 18), ['won', 'won', 'won'], 20); // Won: 20 × 1.909091 × 2.2 × 2.5 = $210.00 back
  const now = weekly(SUN, [], 50, { book: '<b>Book</b>' });
  const practice = S.makeTicket([legA, legB], 'parlay', '10', SUN).ticket; // must not count
  const list = [nov16, practice, now, nov23];
  const html = O.mineHtml({ list, now: SUN, saved: true, finalFor: () => null }), t = text(html);
  assert.match(t, /This week · Mon Nov 30 – Sun Dec 6 Week of Nov 30 Pending Sportsbook: <b>Book<\/b>/);
  assert.ok(html.includes('Sportsbook: &lt;b&gt;Book&lt;/b&gt;'), 'typed text is escaped');
  assert.match(t, /Packers to win Pending −110 52\.4% Won Lost Push/);
  assert.match(t, /Stake \$50\.00 Pays if all win \$525\.00 Delete/);
  assert.match(t, /Season so far \+\$140\.00 Record 1–1–0 \(won–lost–push\) · \$70\.00 bet 1 still open\./);
  assert.match(t, /Week of Nov 23 · 3 legs · \$50\.00 · Lost −\$50\.00 Week of Nov 16 · 3 legs · \$20\.00 · Won \+\$190\.00/);
  assert.match(html, /class="os-big num hit">\+\$140\.00/);
  assert.equal((html.match(/class="btn btn-secondary tk-grade os-grade"/g) || []).length, 9, 'typed legs get Won / Lost / Push');
  assert.doesNotMatch(html, /<a\b|https?:|BetMGM/);
  assert.equal(plain.bannedIn(t), null);
  assert.doesNotMatch(t, PROMISE);

  // Delete confirm wording; settled card shows Returned + Net.
  assert.match(text(O.mineHtml({ list, now: SUN, confirming: now.no })), /Delete this week's record for good\? Yes, delete Keep it/);
  const won = weekly(SUN, ['won', 'won', 'won'], 50, { payout: '520' });
  assert.match(text(O.mineHtml({ list: [won], now: SUN })), /Week of Nov 30 Won .* Stake \$50\.00 Returned \$520\.00 Net \+\$470\.00/);

  // A past week still open shows its full card (so typed legs can still be graded) and counts as open.
  const openPast = weekly(new Date(2026, 10, 25), ['won']);
  const t2 = text(O.mineHtml({ list: [openPast], now: SUN }));
  assert.match(t2, /Still open Week of Nov 23 Partly graded/);
  assert.match(t2, /\$0\.00 Record 0–0–0 \(won–lost–push\) · \$0\.00 bet 1 still open\. Week of Nov 23 · 3 legs · \$50\.00 · Partly graded/);
});

test('weekly screen: auto-graded legs from the slip say they grade themselves; the form lists slip count and fields', () => {
  const g = { id: '2026_13_MIA_DEN', away: 'MIA', home: 'DEN', homeML: -1140, awayML: 700, spread: 12.5, homeSpreadOdds: -110, awaySpreadOdds: -110, kickoff: W13.legs[0].kickoff };
  const ml = S.lineLeg(g, 'moneyline', 'HOME');
  const t = O.makeWeekly([ml, legA], { stake: '50' }, SUN).ticket;
  const t1 = text(O.mineHtml({ list: [t], now: SUN, finalFor: () => null }));
  assert.match(t1, /DEN ML Pending MIA @ DEN · −1140 91\.9% Grades itself when the final score is in\./);
  const t2 = text(O.mineHtml({ list: [t], now: SUN, finalFor: finals({ '2026_13_MIA_DEN': { away: 10, home: 24 } }) }));
  assert.match(t2, /DEN ML Won/);

  const form = { legs: [Object.assign({}, legA, { oddsText: '−110' })], stake: '150', book: '', payout: '', handLabel: '', handOdds: '', msg: '' };
  const fh = O.mineHtml({ list: [], now: SUN, form, slipCount: 0 }), ft = text(fh);
  assert.match(ft, /Log your parlay Legs Use the legs in my slip \(0\) Your slip is empty\. Tap \+ on any game to add a pick\./);
  assert.match(fh, /id="os-use-slip" disabled/);
  assert.match(ft, /Packers to win Odds on your ticket −110 52\.4% Remove/);
  assert.match(ft, /Add a leg by hand What you picked Odds Add leg/);
  assert.match(ft, /How much you bet \(\$\) Your plan: \$50–\$100 a week\. That's more than your \$50–\$100 weekly plan\./);
  assert.match(ft, /Sportsbook \(optional\) Payout on your ticket \(optional\) Sportsbooks round a little differently\. If your ticket shows a payout, type it here and we'll use it\./);
  assert.match(ft, /A parlay needs at least 2 legs\. Save to Our Slip Cancel/);
  assert.match(fh, /placeholder="e\.g\. Packers to win"/); assert.match(fh, /placeholder="e\.g\. −150"/); assert.match(fh, /placeholder="50"/);
  assert.match(fh, /id="os-book" type="text" maxlength="40"[^>]*placeholder="Where you placed it"/);
  assert.match(O.mineHtml({ list: [], now: SUN, form, slipCount: 3 }), /Use the legs in my slip \(3\)<\/button>/);
  // Every input has a <label for>.
  (fh.match(/<input id="([^"]+)"/g) || []).map((m) => m.slice(11, -1)).forEach((id) => assert.ok(fh.includes('<label for="' + id + '">'), 'label for ' + id));
});

// ---- Storage (fts.tickets.v1, no new key) ----
function memStorage(init) {
  const m = Object.assign({}, init);
  return { getItem: (k) => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = String(v); }, _m: m };
}

test('storage: weekly and old tickets share fts.tickets.v1; old ones still load; filters split them; junk is skipped', () => {
  const old = S.makeTicket([legA, legB], 'parlay', '100', SUN, () => 0.5).ticket; // no kind = practice
  const wk = O.makeWeekly([legA, legB], { stake: '50', payout: '209.5' }, SUN, () => 0.6).ticket;
  const st = memStorage();
  assert.equal(S.saveTickets(st, [old, wk]), true);
  assert.deepEqual(Object.keys(st._m), ['fts.tickets.v1']);
  const back = S.loadTickets(st);
  assert.equal(back.ok, true); assert.equal(back.tickets.length, 2);
  assert.deepEqual(S.practiceOnly(back.tickets).map((t) => t.no), [old.no]);
  assert.deepEqual(S.weeklyOnly(back.tickets).map((t) => t.no), [wk.no]);
  assert.equal(S.weeklyOnly(back.tickets)[0].bookPayout, 209.5);
  // A list saved before S1 (no kind anywhere) loads unchanged as practice.
  const before = memStorage({ 'fts.tickets.v1': JSON.stringify([old, { junk: true }, null, 5]) });
  const b = S.loadTickets(before);
  assert.equal(b.tickets.length, 1); assert.equal(S.weeklyOnly(b.tickets).length, 0); assert.equal(S.practiceOnly(b.tickets).length, 1);
  // Tally for Tickets (practice) never includes the weekly record.
  assert.equal(S.tally(S.practiceOnly(back.tickets), null).tickets, 1);
  assert.deepEqual(S.practiceOnly(null), []); assert.deepEqual(S.weeklyOnly(undefined), []);
});

test('storage: blocked or broken storage never throws', () => {
  const throwing = { getItem: () => { throw new Error('SecurityError'); }, setItem: () => { throw new Error('QuotaExceeded'); } };
  assert.deepEqual(S.loadTickets(throwing), { ok: false, tickets: [] });
  assert.equal(S.saveTickets(throwing, []), false);
  assert.deepEqual(S.loadTickets(null), { ok: false, tickets: [] });
  assert.equal(S.saveTickets(null, []), false);
  assert.deepEqual(S.loadTickets(memStorage({ 'fts.tickets.v1': '{ broken' })), { ok: false, tickets: [] });
  assert.deepEqual(S.loadTickets(memStorage({ 'fts.tickets.v1': '{"not":"a list"}' })).tickets, []);
});

// ---- Build ----
test('build: inlines BL_SLIPS from data/slips; public without prices drops price; broken JSON fails loudly; script order', () => {
  const slips = readSlips(SLIPS_DIR);
  assert.ok(fs.existsSync(path.join(SLIPS_DIR, 'replaced', 'team-2026-w13-moneylines.json')), 'fixture has a replaced/ subfolder');
  assert.equal(slips.length, 1, 'replaced/ is not read'); assert.equal(slips[0].week, 13);
  assert.deepEqual(slips[0].legs.map((l) => l.market), ['moneyline', 'spread', 'total']);
  const grab = (html) => JSON.parse(/window\.BL_SLIPS = (.*);\n/.exec(html)[1].replace(/\\u003c/g, '<'));
  assert.equal(grab(buildHtml({ dataFile: DATA_FILE, slipsDir: SLIPS_DIR }))[0].legs[0].price, -1140);
  assert.equal(grab(buildHtml({ public: true, prices: true, dataFile: DATA_FILE, slipsDir: SLIPS_DIR }))[0].legs[0].price, -1140);
  grab(buildHtml({ public: true, dataFile: DATA_FILE, slipsDir: SLIPS_DIR }))[0].legs.forEach((l) => assert.equal('price' in l, false));
  const html = buildHtml({ dataFile: DATA_FILE, slipsDir: SLIPS_DIR });
  assert.ok(html.indexOf('// ---- slip-ui.js ----') < html.indexOf('// ---- our-slip.js ----'));
  assert.ok(html.indexOf('// ---- our-slip.js ----') < html.indexOf('// ---- screens.js ----'));
  assert.deepEqual(readSlips(path.join(os.tmpdir(), 'no-such-dir-' + process.pid)), []);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'slips-'));
  try {
    fs.writeFileSync(path.join(dir, 'a.json'), JSON.stringify({ schema: 'other' }));
    fs.writeFileSync(path.join(dir, 'b.json'), JSON.stringify(W13));
    assert.equal(readSlips(dir).length, 1, 'other schemas skipped');
    fs.mkdirSync(path.join(dir, 'replaced'));
    fs.writeFileSync(path.join(dir, 'replaced', 'old.json'), JSON.stringify(OLD));
    fs.writeFileSync(path.join(dir, 'replaced', 'broken.json'), '{ broken');
    assert.equal(readSlips(dir).length, 1, 'subfolders are never read (not even broken files in them)');
    assert.equal(readSlips(dir)[0].legs[1].market, 'spread');
    fs.writeFileSync(path.join(dir, 'c.json'), '{ broken');
    assert.throws(() => buildHtml({ dataFile: DATA_FILE, slipsDir: dir }), /c\.json is not valid JSON/);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('build: the real data/slips folder — only top-level files are read, never data/slips/replaced/', () => {
  const real = path.join(__dirname, '..', '..', 'data', 'slips');
  const top = fs.readdirSync(real).filter((f) => f.endsWith('.json') && fs.statSync(path.join(real, f)).isFile());
  const got = readSlips(real);
  assert.equal(got.length, top.length);
  const sub = path.join(real, 'replaced');
  if (fs.existsSync(sub)) {
    const replaced = fs.readdirSync(sub).filter((f) => f.endsWith('.json')).map((f) => fs.readFileSync(path.join(sub, f), 'utf8'));
    replaced.forEach((raw) => assert.ok(!got.some((s) => JSON.stringify(s) === JSON.stringify(JSON.parse(raw))), 'a replaced file was read'));
  }
});

// ---- Browser ----
let playwright = null;
try { playwright = require('playwright'); } catch (e) { playwright = null; }
const skip = playwright ? false : 'playwright not available';
const ALLOWED_HOSTS = ['api.open-meteo.com', 'site.api.espn.com']; // same allow-list as browser.test.js
const XSS = '<img src=x onerror="window.__xss=1"> My Book';
const BOOK = XSS.slice(0, 40).trim(); // what's kept: 40 characters, trimmed
const FILE = path.join(__dirname, '..', '.test-index-ourslip-' + process.pid + '.html'); // matches .gitignore's .test-index-*.html
let browser;
test.before(async () => {
  fs.writeFileSync(FILE, buildHtml({ dataFile: DATA_FILE, slipsDir: SLIPS_DIR }));
  if (playwright) browser = await playwright.chromium.launch();
});
test.after(async () => { if (browser) await browser.close(); try { fs.unlinkSync(FILE); } catch (e) { /* gone */ } });

async function open(width, init) {
  const context = await browser.newContext({ viewport: { width, height: 800 }, hasTouch: width < 900, isMobile: width < 900 });
  const hosts = [];
  await context.route('**/*', (r) => { const u = r.request().url(); if (u.startsWith('file:')) return r.continue(); hosts.push(new URL(u).hostname); return r.abort(); });
  await context.addInitScript(() => { try { localStorage.setItem('bl-age-ok', 'yes'); } catch (e) { /* none */ } });
  if (init) await context.addInitScript(init.fn, init.arg);
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(pathToFileURL(FILE).href);
  return { page, context, hosts, errors };
}
async function tabFit(page) {
  // A visible label fits when its text is no wider than its own (clipping) box and the tab's content box.
  return page.$$eval('.tabbar .tab:not([hidden]) > span', (els) => els.filter((e) => getComputedStyle(e).display !== 'none').map((e) => {
    const tab = e.parentElement; const cs = getComputedStyle(tab);
    const box = tab.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    return { t: e.innerText, w: e.scrollWidth, fits: e.scrollWidth <= e.clientWidth && e.scrollWidth <= box };
  }));
}

// Sweep 320-600px every 10px plus common phone/tablet widths, with and without Nebula's Lab tab.
const TAB_WIDTHS = [...new Set([...Array.from({ length: 29 }, (_, i) => 320 + i * 10), 360, 375, 390, 414, 440, 768])].sort((a, b) => a - b);
test('browser: every tab label fits at 320-600px (every 10px) + 375/414/768, with and without Lab; "Calc" only when narrow', { skip }, async () => {
  for (const lab of [false, true]) {
    const { page, context, errors } = await open(320, lab ? { fn: () => { try { localStorage.setItem('bl-lab', 'yes'); } catch (e) { /* none */ } } } : null);
    for (const width of TAB_WIDTHS) {
      await page.setViewportSize({ width, height: 800 });
      const tabs = await tabFit(page);
      const where = ' at ' + width + (lab ? ' with Lab' : '');
      const calc = width <= (lab ? 450 : 389) ? 'Calc' : 'Calculators';
      assert.deepEqual(tabs.map((x) => x.t), ['Learn', calc, 'Glossary', 'Progress', 'UFC', 'Our Slip'].concat(lab ? ['Lab'] : []), 'labels' + where);
      assert.deepEqual(tabs.filter((x) => !x.fits), [], 'clipped tab label' + where);
      assert.equal(await page.getAttribute('.tab[data-tab="calculators"]', 'aria-label'), 'Calculators', 'screen readers hear Calculators' + where);
      assert.equal(await page.getByRole('button', { name: 'Calculators', exact: true }).count(), 1);
      const sizes = await page.$$eval('.tabbar .tab:not([hidden])', (els) => els.map((e) => { const r = e.getBoundingClientRect(); return [r.width, r.height, e.querySelector('svg').getBoundingClientRect().width]; }));
      sizes.forEach(([w, h, icon]) => { assert.ok(h >= 44 && w >= 44, 'tab ' + w + 'x' + h + where); assert.equal(Math.round(icon), 22); });
      assert.ok(await page.evaluate((w) => document.documentElement.scrollWidth <= w, width), 'no sideways scroll' + where);
    }
    assert.deepEqual(errors, []);
    await context.close();
  }
});

test('browser: Our Slip at 320 and 390px — keyboard, log a parlay, grade, delete, 44px, no outside links, wording', { skip }, async () => {
  for (const width of [320, 390]) {
    const { page, context, hosts, errors } = await open(width);
    // Keyboard: Tab from UFC reaches Our Slip; Enter opens it.
    await page.focus('.tab[data-tab="ufc"]');
    await page.keyboard.press('Tab');
    assert.equal(await page.evaluate(() => document.activeElement.getAttribute('data-tab')), 'ourslip');
    await page.keyboard.press('Enter');
    assert.equal(await page.getAttribute('.tab[data-tab="ourslip"]', 'aria-current'), 'page');
    assert.ok(await page.locator('#screen-ourslip').isVisible());
    assert.equal(await page.locator('.group-head[data-group="ourslip"] .lede').innerText(), "Nebula's weekly parlay and the team's practice parlay, side by side.");
    // Stacked under 900px, Nebula's card first.
    const [a, b] = [await page.locator('#ourslip-mine').boundingBox(), await page.locator('#ourslip-team').boundingBox()];
    assert.ok(a.y < b.y, 'Nebula first, stacked');

    const team = await page.locator('#ourslip-team').innerText();
    assert.match(team, /Practice — not a real bet\. Not BetMGM prices\./);
    assert.match(team, /−1140 91\.9%/); assert.match(team, /Market's chance 89\.4%/);
    assert.match(team, /Spread · Jaguars \+3\.5/); assert.match(team, /Total · Over 51\.5/);
    assert.match(team, /\+297/); assert.match(team, /\$296\.53/); assert.match(team, /25\.2%/); assert.match(team, /about 22\.6%/);
    assert.match(team, /Every leg must win\. One miss and the whole ticket loses\./);
    assert.match(team, /0–0–0 · Net per \$100 ticket: \$0\.00 · 1 open/);
    await page.locator('#ourslip-team .more-btn').first().click();
    assert.match(await page.locator('#ourslip-team .more').first().innerText(), /Logged before the first kickoff/);
    await page.locator('#ourslip-team .more-btn').last().click();
    assert.match(await page.locator('#ourslip-team .learn').innerText(), /loses about \$10\.49 on average \(approximate/);

    // Log a parlay by hand with the keyboard.
    const mine = page.locator('#ourslip-mine');
    assert.match(await mine.innerText(), /No parlay logged for this week yet\./);
    await page.focus('#os-log'); await page.keyboard.press('Enter');
    assert.equal(await page.evaluate(() => document.activeElement.id), 'os-form-title', 'focus moves to the form heading');
    assert.ok(await page.locator('#os-use-slip').isDisabled());
    await page.click('#os-hand-add');
    assert.equal(await page.textContent('#os-leg-msg'), 'Type what you picked.');
    await page.fill('#os-hand-label', 'Packers to win'); await page.fill('#os-hand-odds', '50'); await page.click('#os-hand-add');
    assert.match(await page.textContent('#os-leg-msg'), /^Odds need to look like/);
    await page.fill('#os-hand-odds', '-110'); await page.click('#os-hand-add');
    await page.fill('#os-hand-label', 'Packers to win'); await page.fill('#os-hand-odds', '-115'); await page.click('#os-hand-add');
    assert.equal(await page.textContent('#os-leg-msg'), S.DUPLICATE);
    await page.fill('#os-hand-label', 'Over 44.5'); await page.fill('#os-hand-odds', '+150'); await page.click('#os-hand-add');
    // Odds on your ticket are editable, with the live % beside them.
    await page.fill('#os-leg-odds-1', '+120');
    assert.equal((await page.textContent('#os-leg-pct-1')).trim(), '+120 45.5%');
    await page.fill('#os-stake', '150');
    assert.match(await page.textContent('#os-stake-note'), /That's more than your \$50–\$100 weekly plan\./);
    await page.fill('#os-stake', '5000');
    assert.match(await page.textContent('#os-stake-note'), /Enter an amount from \$1 to \$1,000\./);
    await page.fill('#os-stake', '50');
    const sum = (await page.textContent('#os-summary')).replace(/\s+/g, ' ');
    assert.match(sum, /\+320/); assert.match(sum, /23\.8%/); assert.match(sum, /\$210\.00/); assert.match(sum, /\$160\.00/);
    await page.fill('#os-book', XSS);
    assert.equal((await page.inputValue('#os-book')).length, 40, 'maxlength 40');
    await page.fill('#os-payout', '40'); await page.click('#os-save');
    assert.equal(await page.textContent('#os-form-msg'), 'The payout should be more than what you bet.');
    await page.fill('#os-payout', '209.50');
    assert.match(await page.textContent('#os-summary'), /\$209\.50/);
    // Every field has a label; every target is 44px. Underlined words in the leg lines (.os-kind, "Market's chance")
    // are running text: one line tall with a ≥44px-wide tap area (T27/T27b, checked in t27b-term-spacing.test.js).
    assert.deepEqual(await page.$$eval('#ourslip-mine input', (els) => els.filter((e) => !e.labels || !e.labels.length).map((e) => e.id)), []);
    const small = () => page.$$eval('#screen-ourslip button:not([hidden]):not(.os-legs .term), #screen-ourslip input', (els) => els.filter((e) => e.offsetParent !== null)
      .map((e) => { const r = e.getBoundingClientRect(); return { k: (e.id || e.className) + ' ' + e.textContent.slice(0, 20), h: r.height, w: r.width }; }).filter((r) => r.h < 44 || r.w < 44));
    assert.deepEqual(await small(), [], '44px targets (form) at ' + width);
    assert.ok(await page.evaluate((w) => document.documentElement.scrollWidth <= w, width), 'no sideways scroll (form) at ' + width);
    await page.focus('#os-save'); await page.keyboard.press('Enter');

    // Logged card.
    let t = await mine.innerText();
    assert.match(t, /Saved\. It's in Our Slip under this week\./);
    assert.match(t, /Pending/);
    assert.ok(t.includes('Sportsbook: ' + BOOK), 'typed book shown as plain text');
    assert.equal(await page.evaluate(() => window.__xss), undefined);
    assert.equal(await mine.locator('img').count(), 0);
    assert.match(t, /Pays if all win\s*\$209\.50/);
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('fts.tickets.v1')));
    assert.equal(saved.length, 1); assert.equal(saved[0].kind, 'weekly'); assert.equal(saved[0].bookPayout, 209.5);
    // Grade both legs with the keyboard → Won, $209.50 back, net +$159.50.
    for (let i = 0; i < 2; i++) {
      const btn = '.os-grade[data-os-leg="' + i + '"][data-result="won"]';
      await page.focus(btn); await page.keyboard.press('Enter');
      assert.equal(await page.evaluate(() => document.activeElement.getAttribute('data-result')), 'won', 'focus stays on the tapped result');
      const ring = await page.evaluate(() => { const s = getComputedStyle(document.activeElement); return s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) > 0; });
      assert.ok(ring, 'visible focus ring');
    }
    t = await mine.innerText();
    assert.match(t, /Won/); assert.match(t, /Returned\s*\$209\.50/); assert.match(t, /Net\s*\+\$159\.50/);
    assert.match(t, /Season so far\s*\+\$159\.50\s*Record 1–0–0 \(won–lost–push\) · \$50\.00 bet/);
    assert.deepEqual(await small(), [], '44px targets (logged) at ' + width);
    assert.ok(await page.evaluate((w) => document.documentElement.scrollWidth <= w, width), 'no sideways scroll (logged) at ' + width);

    // Wording on the whole tab.
    const all = await page.locator('#screen-ourslip').innerText();
    const appText = all.split(BOOK).join(''); // her typed sportsbook name is her data, not app text
    assert.equal((appText.match(/BetMGM/g) || []).length, (appText.match(/Not BetMGM prices\./g) || []).length);
    assert.equal((appText.match(/Not BetMGM prices\./g) || []).length, 1);
    assert.equal(plain.bannedIn(appText), null);
    assert.doesNotMatch(appText, PROMISE);
    assert.equal(await page.locator('#screen-ourslip a').count(), 0, 'no links on this tab');

    // Progress → Tickets leaves the weekly record out.
    await page.click('.tab[data-tab="progress"]'); await page.click('.seg[data-tab="tickets"]');
    assert.equal(await page.locator('#tickets-body .my-ticket').count(), 0);
    assert.match(await page.locator('#tickets-body').innerText(), /No tickets yet/);

    // Menu → Our Slip; then Delete → Keep it → Delete → Yes.
    await page.click('#menu-btn'); await page.click('[data-menu-go="ourslip"]');
    assert.ok(await page.locator('#screen-ourslip').isVisible());
    await page.click('.os-del');
    assert.match(await mine.innerText(), /Delete this week's record for good\?/);
    assert.equal(await page.evaluate(() => document.activeElement.textContent), 'Keep it');
    await page.keyboard.press('Enter');
    assert.equal(await page.evaluate(() => document.activeElement.textContent), 'Delete');
    await page.click('.os-del'); await page.click('.os-del-yes');
    assert.match(await mine.innerText(), /No parlay logged for this week yet\./);
    assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('fts.tickets.v1')).length), 0);

    // Footer and corner ? / % still there.
    assert.ok(await page.locator('.rg-footer').isVisible());
    assert.ok(await page.locator('#fab-help').isVisible()); assert.ok(await page.locator('#fab-calc').isVisible());
    assert.deepEqual(hosts.filter((h) => !ALLOWED_HOSTS.includes(h)), [], 'unexpected hosts');
    assert.deepEqual(errors, []);
    await context.close();
  }
});

test('browser: slip legs copy into the form (slip unchanged); old saved tickets still show in Tickets; weekly ones only in Our Slip', { skip }, async () => {
  const old = S.makeTicket([legA, legB], 'parlay', '100', new Date(2026, 10, 20), () => 0.5).ticket;
  const wk = O.makeWeekly([legA, legB], { stake: '50' }, new Date(2026, 10, 18), () => 0.7).ticket;
  wk.legs.forEach((l) => { l.result = 'lost'; });
  const { page, context, errors } = await open(390, { fn: (list) => { try { localStorage.setItem('fts.tickets.v1', JSON.stringify(list)); } catch (e) { /* none */ } }, arg: [old, wk] });
  await page.click('.tab[data-tab="progress"]'); await page.click('.seg[data-tab="tickets"]');
  assert.equal(await page.locator('#tickets-body .my-ticket').count(), 1, 'the old practice ticket still shows');
  assert.equal(await page.locator('#tickets-body .my-ticket[data-ticket="' + old.no + '"]').count(), 1);
  assert.match(await page.locator('#tickets-body .tally').innerText(), /Tickets\s*1/);
  await page.click('.tab[data-tab="ourslip"]');
  assert.match(await page.locator('#ourslip-mine').innerText(), /Week of Nov 16 · 2 legs · \$50\.00 · Lost −\$50\.00/);
  // Add two lines from Games to the slip, then copy them into the form.
  await page.click('.tab[data-tab="learn"]'); await page.click('.seg[data-tab="games"]');
  await page.locator('.game-card[data-game="2026_12_DEN_PIT"]').getByLabel('Add DEN ML to slip').click();
  await page.locator('.game-card[data-game="2026_12_DEN_PIT"]').getByLabel('Add Over 37.5 to slip').click();
  await page.click('.tab[data-tab="ourslip"]');
  await page.click('#os-log');
  assert.equal((await page.textContent('#os-use-slip')).trim(), 'Use the legs in my slip (2)');
  await page.click('#os-use-slip');
  assert.equal(await page.locator('#ourslip-mine .os-leg-remove').count(), 2);
  assert.equal((await page.textContent('#slip-count')).trim(), '2', 'the slip itself is unchanged');
  await page.click('#os-use-slip');
  assert.equal(await page.locator('#ourslip-mine .os-leg-remove').count(), 2, 'no duplicates');
  await page.fill('#os-stake', '20'); await page.click('#os-save');
  const t = await page.locator('#ourslip-mine').innerText();
  assert.match(t, /DEN ML/); assert.match(t, /Grades itself when the final score is in\./);
  assert.equal(await page.locator('#os-form').count(), 0, 'form closes after saving');
  assert.deepEqual(errors, []);
  await context.close();
});

test('browser: storage blocked — the tab still works for this visit and says so', { skip }, async () => {
  const { page, context, errors } = await open(390, { fn: () => {
    Object.defineProperty(window, 'localStorage', { get() { throw new Error('SecurityError'); } });
  } });
  await page.click('#age-yes').catch(() => {});
  await page.click('.tab[data-tab="ourslip"]');
  assert.match(await page.locator('#ourslip-mine').innerText(), /This browser won't let the app save, so this record lasts until you close the page\./);
  await page.click('#os-log');
  await page.fill('#os-hand-label', 'A'); await page.fill('#os-hand-odds', '-110'); await page.click('#os-hand-add');
  await page.fill('#os-hand-label', 'B'); await page.fill('#os-hand-odds', '+120'); await page.click('#os-hand-add');
  await page.fill('#os-stake', '50'); await page.click('#os-save');
  assert.match(await page.locator('#ourslip-mine').innerText(), /Week of/);
  assert.deepEqual(errors, []);
  await context.close();
});

test('browser: desktop 1000px — the two cards sit side by side, main widens only on this tab', { skip }, async () => {
  const { page, context, errors } = await open(1000);
  const narrow = (await page.locator('main').boundingBox()).width;
  await page.click('.tab[data-tab="ourslip"]');
  assert.ok(await page.evaluate(() => document.body.classList.contains('is-wide')));
  const [a, b] = [await page.locator('#ourslip-mine').boundingBox(), await page.locator('#ourslip-team').boundingBox()];
  assert.equal(Math.round(a.y), Math.round(b.y), 'same row');
  assert.ok(a.x + a.width <= b.x, 'Nebula left, team right');
  assert.ok(Math.round(b.x - (a.x + a.width)) === 16, 'gap 16px');
  assert.ok((await page.locator('main').boundingBox()).width > narrow);
  await page.click('.tab[data-tab="learn"]');
  assert.equal(await page.evaluate(() => document.body.classList.contains('is-wide')), false);
  assert.deepEqual(errors, []);
  await context.close();
});

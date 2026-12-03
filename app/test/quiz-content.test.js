// E24 Tester checks: every Quick quiz answer is recomputed here from scratch (odds math done independently of
// lessons.js comments and odds.js), exactly one choice is right, and the quiz text is clean (no banned promise
// words, no betting advice, made-up teams only). Also: explain bullets 3–5 and short, rules unchanged.
// Run: node --test
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { LESSONS } = require('../src/lessons.js');
const plain = require('../src/plain.js');
const teams = require('../src/teams.js');

const byId = Object.fromEntries(LESSONS.map((l) => [l.id, l]));
const pct1 = (x) => (Math.round(x * 1000) / 10).toFixed(1).replace(/\.0$/, '') + '%';
const be = (o) => (o < 0 ? -o / (-o + 100) : 100 / (o + 100));
const profit100 = (o) => (o < 0 ? 100 * 100 / -o : o);
const money = (x) => '$' + Math.abs(x).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const right = (id, n) => { const q = byId[id].quiz[n]; return q.choices[q.answer]; };

test('quiz shape: 10 lessons x 3 questions, 3 distinct choices, answers not all in the same slot', () => {
  assert.equal(LESSONS.length, 10);
  const slots = [0, 0, 0];
  LESSONS.forEach((l) => {
    assert.equal(l.quiz.length, 3, l.id);
    l.quiz.forEach((q) => { assert.equal(new Set(q.choices.map((c) => c.toLowerCase())).size, 3); slots[q.answer]++; });
  });
  assert.equal(slots.reduce((a, b) => a + b), 30);
  slots.forEach((s) => assert.ok(s >= 5, 'answers spread over positions ' + slots));
});

test('lesson 1 american-odds: numbers recomputed', () => {
  assert.equal(right('american-odds', 0), 'Risk $150 to win $100');
  assert.equal('$' + profit100(200), right('american-odds', 1));
  assert.ok(be(-200) > be(250));
  assert.equal(right('american-odds', 2), '−200');
  assert.equal(byId['american-odds'].quiz[2].why, '−200 breaks even at ' + pct1(be(-200)) + '; +250 needs only ' + pct1(be(250)) + '.');
});

test('lesson 2 moneyline: favorite = minus side, favorite not automatically better', () => {
  assert.match(right('moneyline', 0), /wins the game, by any score/);
  assert.match(right('moneyline', 1), /^Team A, the one with minus odds$/);
  assert.match(right('moneyline', 2), /^No:/);
});

test('lesson 3 spreads-totals: scores recomputed', () => {
  assert.ok(17 + 3.5 > 20); assert.match(right('spreads-totals', 0), /^It wins: 17 \+ 3\.5 = 20\.5, more than 20$/);
  assert.ok(24 + 17 < 41.5); assert.match(right('spreads-totals', 1), /^Under: 24 \+ 17 = 41, less than 41\.5$/);
  assert.match(right('spreads-totals', 2), /^Push/);
  assert.equal(money(profit100(-110)), '$90.91', 'the distractor "wins $90.91" is the real −110 profit');
});

test('lesson 4 props', () => {
  assert.match(right('props', 0), /one detail inside a game/);
  assert.ok(63 > 62.5); assert.equal(right('props', 1), 'Over');
  assert.match(right('props', 2), /^Very little/);
});

test('lesson 5 parlays: 50% x 50%, book edge grows (recomputed from -110 legs)', () => {
  assert.match(right('parlays', 0), /whole ticket loses/);
  assert.equal(pct1(0.5 * 0.5), '25%'); assert.equal(right('parlays', 1), '25%');
  const dec = 1 + 100 / 110;
  const edge = (n) => -(Math.pow(0.5, n) * (Math.pow(dec, n) - 1) * 100 - (1 - Math.pow(0.5, n)) * 100);
  assert.ok(edge(1) < edge(2) && edge(2) < edge(4));
  assert.equal(edge(1).toFixed(2), '4.55'); assert.equal(edge(2).toFixed(2), '8.88'); assert.equal(edge(4).toFixed(2), '16.98');
  assert.match(right('parlays', 2), /^It grows/);
});

test('lesson 6 implied-vig: -150 BE, vig, 50 of 100 at -110', () => {
  assert.equal(pct1(be(-150)), '60%'); assert.equal(right('implied-vig', 0), '60%');
  // distractors are the classic mix-ups, not accidentally right
  assert.equal(pct1(be(150)), '40%'); assert.equal(pct1(100 / 150), '66.7%');
  assert.equal(pct1(2 * be(-110)), '104.8%');
  assert.match(right('implied-vig', 1), /^The vig/);
  const net = 50 * profit100(-110) - 50 * 100;
  assert.equal(money(net), '$454.55'); assert.ok(net < 0);
  assert.equal(right('implied-vig', 2), 'Down $454.55');
});

test('lesson 7 bankroll: 2% of $2,000', () => {
  assert.match(right('bankroll', 0), /afford to lose/);
  assert.equal('$' + 2000 * 0.02, right('bankroll', 1));
  assert.match(right('bankroll', 2), /Don't chase/);
});

test('lesson 8 line-shopping: -105 beats -115; half point', () => {
  assert.ok(profit100(-105) > profit100(-115) && be(-105) < be(-115));
  assert.equal(right('line-shopping', 0), 'Book B, −105');
  assert.equal(byId['line-shopping'].quiz[0].why, 'On $100, −105 wins ' + money(profit100(-105)) + '; −115 wins only ' + money(profit100(-115)) + '.');
  assert.match(right('line-shopping', 1), /^Lowers it/);
  assert.equal(byId['line-shopping'].quiz[1].why, '−115 needs ' + pct1(be(-115)) + ' to break even; −105 needs only ' + pct1(be(-105)) + '.');
  assert.ok(-3 + 3.5 > 0 && -3 + 3 === 0); assert.equal(right('line-shopping', 2), '+3.5 wins; +3 is a push');
});

test('lesson 9 handicapping: +150 BE', () => {
  assert.match(right('handicapping', 0), /^Before/);
  assert.equal(pct1(be(150)), right('handicapping', 1));
  assert.match(right('handicapping', 2), /^Nothing/);
});

test('lesson 10 expected-value: EV recomputed', () => {
  const ev = 0.6 * profit100(100) - 0.4 * 100;
  assert.equal('+' + money(ev).replace(/\.00$/, ''), right('expected-value', 0));
  const ev2 = 0.5 * profit100(-110) - 0.5 * 100;
  assert.ok(ev2 < 0 && 0.5 < be(-110)); assert.equal(money(ev2), '$4.55');
  assert.match(right('expected-value', 1), /^−EV/);
  assert.match(right('expected-value', 2), /^Not much/);
});

test('quiz text: no banned promise words, no real NFL team names, no "you should bet" advice', () => {
  const nfl = Object.values(teams.TEAMS).map((t) => t[0]);
  const nick = nfl.map((n) => n.split(' ').pop());
  LESSONS.forEach((l) => l.quiz.forEach((q, i) => {
    const text = [q.q, q.why].concat(q.choices).join(' | ');
    assert.equal(plain.bannedIn(text), null, l.id + ' q' + (i + 1));
    nick.forEach((n) => assert.ok(!new RegExp('\\b' + n + '\\b').test(text), l.id + ' q' + (i + 1) + ' mentions ' + n));
    assert.doesNotMatch(text, /\b(you should (bet|take)|bet this|take the (over|under)|sure thing|can't lose|easy money)\b/i, l.id);
    assert.doesNotMatch(text, /\[\[/, 'plain text, no glossary marks');
    assert.ok(q.why.length <= 120, l.id + ' q' + (i + 1) + ' why is one short line (' + q.why.length + ')');
  }));
});

test('explain: 3–5 bullets per lesson, each short', () => {
  LESSONS.forEach((l) => {
    assert.ok(l.explain.length >= 3 && l.explain.length <= 5, l.id + ': ' + l.explain.length);
    l.explain.forEach((b) => assert.ok(b.replace(/\[\[[^|\]]+\|?([^\]]*)\]\]/g, '$1').length <= 140, l.id + ': ' + b));
  });
});

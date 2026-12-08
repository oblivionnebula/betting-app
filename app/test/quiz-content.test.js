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

test('quiz shape: 16 lessons x 3 questions, 3 distinct choices, answers not all in the same slot', () => {
  assert.equal(LESSONS.length, 16);
  const slots = [0, 0, 0];
  LESSONS.forEach((l) => {
    assert.equal(l.quiz.length, 3, l.id);
    l.quiz.forEach((q) => { assert.equal(new Set(q.choices.map((c) => c.toLowerCase())).size, 3); slots[q.answer]++; });
  });
  assert.equal(slots.reduce((a, b) => a + b), 48);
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

// E9: lessons 11–12, every number recomputed from scratch.
test('lesson 11 closing-line-value: break-evens, no-vig close, gap, EV and the −140 distractor recomputed', () => {
  const l = byId['closing-line-value'];
  const mine = be(-110), a = be(-130), b = be(110), total = a + b, fairA = a / total;
  assert.equal(pct1(mine), '52.4%'); assert.equal(pct1(a), '56.5%'); assert.equal(pct1(b), '47.6%');
  assert.equal(pct1(total), '104.1%'); assert.equal(pct1(fairA), '54.3%');
  const gap = (fairA - mine) * 100;
  assert.equal(gap.toFixed(1), '1.9');
  const evClose = fairA * profit100(-110) - (1 - fairA) * 100;
  assert.equal(money(evClose), '$3.61'); assert.ok(evClose > 0);
  assert.equal(pct1(be(-140)), '58.3%'); assert.ok(be(-140) > fairA && mine < fairA);
  assert.equal(((be(-140) - fairA) * 100).toFixed(2), '4.06');
  // The words on screen carry exactly these numbers.
  const ex = l.example.lines;
  assert.equal(ex[0], 'Your price, −110: break-even 110 ÷ 210 = ' + pct1(mine) + '.');
  assert.equal(ex[1], 'The close: −130 = ' + pct1(a) + ' and +110 = ' + pct1(b) + '. Together ' + pct1(total) + '; with the vig out, Team A is about ' + pct1(fairA) + '.');
  assert.equal(ex[2], 'Fair close ' + pct1(fairA) + ' vs your ' + pct1(mine) + ': you beat the close by about ' + gap.toFixed(1) + ' points. If the close is right, about +' + money(evClose) + ' per $100.');
  assert.equal(l.quiz[1].q, 'Made-up: Team A\'s fair closing chance is ' + pct1(fairA) + '. Which of these prices would have beaten the close?');
  assert.deepEqual(l.quiz[1].choices.slice(0, 2), ['−140 (break-even ' + pct1(be(-140)) + ')', '−110 (break-even ' + pct1(mine) + ')']);
  assert.equal(l.quiz[1].why, '−110 needs only ' + pct1(mine) + ', below the ' + pct1(fairA) + ' fair close; −140 needs ' + pct1(be(-140)) + ', above it.');
  assert.deepEqual(l.quiz.map((q) => q.answer), [0, 1, 2]);
  assert.match(right('closing-line-value', 0), /^The last price before the game starts$/);
  assert.match(right('closing-line-value', 1), /^−110/);
  assert.match(right('closing-line-value', 2), /^You still got a good price/);
});

test('lesson 12 regression-to-mean: averages, 0 of 5 over, record sizes recomputed', () => {
  const l = byId['regression-to-mean'];
  const hot = [95, 102, 88], next = [58, 71, 49, 66, 61], sum = (xs) => xs.reduce((s, x) => s + x, 0);
  assert.equal(sum(hot), 285); assert.equal(sum(hot) / hot.length, 95);
  assert.equal(sum(next), 305); assert.equal(sum(next) / next.length, 61);
  assert.equal(next.filter((y) => y > 78.5).length, 0); assert.equal(Math.max(...next), 71);
  assert.ok(Math.abs(61 - 60) < Math.abs(61 - 95), 'drifted back near the 60-yard mean');
  const ex = l.example.lines;
  assert.equal(ex[1], 'Then 3 hot games: ' + hot.join(', ') + '. Average ' + sum(hot) + ' ÷ 3 = ' + sum(hot) / 3 + ' yards. Tiny sample.');
  assert.equal(ex[2], 'His line jumps to 78.5. Next 5 games: ' + next.join(', ') + ' = ' + sum(next) + ' ÷ 5 = ' + sum(next) / 5 + ' yards.');
  assert.match(ex[3], /^Back near 60, and 0 of 5 went over 78\.5\./);
  assert.equal(pct1(8 / 10), '80%'); assert.equal(pct1(55 / 100), '55%');
  assert.deepEqual(l.quiz.map((q) => q.answer), [2, 1, 0]);
  assert.equal(right('regression-to-mean', 0), 'Closer to 60 than to 95');
  assert.equal(right('regression-to-mean', 1), '55–45 over 100 bets');
  assert.match(right('regression-to-mean', 2), /^No: past games don't push the next one$/);
});

test('lessons 11–12: no banned words even as substrings (lock, clock, block, guarantee, free money, sure thing, can\'t lose)', () => {
  LESSONS.slice(10, 12).forEach((l) => {
    const text = JSON.stringify(l);
    assert.doesNotMatch(text, /lock|guarantee|free money|sure thing|can't lose/i, l.id);
    assert.equal(plain.bannedIn(text), null, l.id);
    assert.equal(l.video, null, l.id); assert.equal(l.tool, undefined, l.id); assert.equal(l.exercise, undefined, l.id);
  });
  assert.deepEqual(LESSONS.slice(10, 12).map((l) => [l.title, l.minutes]), [['Closing line value (CLV)', 3], ['Regression to the mean', 2]]);
});

// E12: lessons 13–14 (line movement), every number recomputed from scratch.
// A favorite at −N.5 covers when it wins by more than N.5; an Over L.5 hits when the total is more than L.5.
const covers = (spread, margin) => margin + spread > 0;
const minWin = (spread) => Math.floor(-spread) + 1;
const overNeeds = (line) => Math.floor(line) + 1;

test('lesson 13 line-movement: break-evens, 4.1-point gap, win by 3+/5+, 52+ points and margin-4 outcomes recomputed', () => {
  const l = byId['line-movement'];
  const b110 = be(-110), b130 = be(-130), gap = (b130 - b110) * 100;
  assert.equal(pct1(b110), '52.4%'); assert.equal(pct1(b130), '56.5%');
  assert.equal(gap.toFixed(2), '4.14'); assert.equal(gap.toFixed(1), '4.1');
  assert.equal(minWin(-2.5), 3); assert.equal(minWin(-4.5), 5);
  assert.equal(overNeeds(49.5), 50); assert.equal(overNeeds(51.5), 52);
  // Margin 3 or 4: −2.5 wins, −4.5 loses. 5+: both win. Under 3 or a loss: both lose.
  [3, 4].forEach((m) => { assert.ok(covers(-2.5, m), 'm' + m); assert.ok(!covers(-4.5, m), 'm' + m); });
  [5, 6, 10].forEach((m) => assert.ok(covers(-2.5, m) && covers(-4.5, m), 'm' + m));
  [2, 1, 0, -3].forEach((m) => assert.ok(!covers(-2.5, m) && !covers(-4.5, m), 'm' + m));
  const ex = l.example.lines;
  assert.equal(ex[0], 'Open: Team A −2.5 −110. Must win by ' + minWin(-2.5) + '+. Break-even 110 ÷ 210 = ' + pct1(b110) + '.');
  assert.equal(ex[1], 'Close: Team A −4.5 −110. Must win by ' + minWin(-4.5) + '+. Break-even still ' + pct1(b110) + ': the line moved, the price didn\'t.');
  assert.equal(ex[3], 'Price move: Over 49.5 at −110 → Over 49.5 at −130. Still needs ' + overNeeds(49.5) + '+ points, but break-even goes ' +
    pct1(b110) + ' → 130 ÷ 230 = ' + pct1(b130) + ', about ' + gap.toFixed(1) + ' points more.');
  assert.deepEqual(l.quiz.map((q) => q.answer), [1, 0, 2]);
  assert.equal(right('line-movement', 0), 'The line: the Over now needs ' + overNeeds(51.5) + '+ points, not ' + overNeeds(49.5) + '+');
  assert.equal(l.quiz[0].why, 'Same −110, so break-even stays ' + pct1(b110) + '; the number moved, so the bet needs ' + overNeeds(51.5) + '+ points now.');
  assert.equal(right('line-movement', 1), pct1(b130));
  assert.ok(l.quiz[1].choices.includes(pct1(b110)), 'old break-even is a wrong choice');
  assert.equal(l.quiz[1].why, '130 ÷ 230 = ' + pct1(b130) + '. The line stayed at 49.5; only the price moved.');
  assert.ok(covers(-2.5, 4)); assert.equal(right('line-movement', 2), 'Wins: 4 is more than 2.5');
});

test('lesson 14 reading-line-moves: same game, 2 points toward Team A, 5+ not 3+, 52.4% at both, answers', () => {
  const l = byId['reading-line-moves'];
  assert.equal(-2.5 - -4.5, 2);
  assert.equal(minWin(-2.5), 3); assert.equal(minWin(-4.5), 5);
  const ex = l.example.lines;
  assert.equal(ex[2], 'You can conclude: Team A got ' + (-2.5 - -4.5) + ' points more expensive. It must now win by ' + minWin(-4.5) + '+, not ' +
    minWin(-2.5) + '+, at the same ' + pct1(be(-110)) + ' break-even. The market now expects Team A to win by more.');
  assert.match(ex[0], /^A made-up website says 70% of bets were on Team B\.$/);
  assert.match(l.example.title, /^Same made-up game: Team A −2\.5 −110 at the open, −4\.5 −110 at the close$/);
  // The only "70%" is the labeled made-up website number; the only other % values are price math (52.4%)
  // and the quoted website number in quiz question 3 (80%). No statistic is presented as real.
  const all = JSON.stringify(l);
  assert.deepEqual([...new Set(all.match(/[\d.]+%/g))].sort(), ['52.4%', '70%', '80%']);
  assert.equal((all.match(/\b80%/g) || []).length, 1, '80% only in the quiz question about a website');
  assert.deepEqual(l.quiz.map((q) => q.answer), [2, 1, 0]);
  assert.equal(right('reading-line-moves', 0), 'Reverse line movement');
  assert.equal(right('reading-line-moves', 1), 'Team A now has to win by ' + minWin(-4.5) + '+ to cover');
  assert.match(right('reading-line-moves', 2), /^With care/);
});

test('lessons 13–14: no banned words even as substrings, plain titles, no video/tool/exercise, honesty points present', () => {
  const two = LESSONS.slice(12, 14);
  two.forEach((l) => {
    const text = JSON.stringify(l);
    assert.doesNotMatch(text, /lock|guarantee|free money|sure thing|can't lose/i, l.id);
    assert.equal(plain.bannedIn(text), null, l.id);
    assert.equal(l.video, null, l.id); assert.equal(l.tool, undefined, l.id); assert.equal(l.exercise, undefined, l.id);
    assert.doesNotMatch(text, /advanced/i, l.id + ': no Advanced label');
  });
  assert.deepEqual(two.map((l) => [l.title, l.minutes]), [['How lines move (open → close)', 2], ['Reading a line move', 3]]);
  assert.deepEqual(two.map((l) => l.rule), ['Check the number and the price. Either one can move.', 'A line move tells you the price changed, not who is right.']);
  const l14 = JSON.stringify(two[1]);
  assert.match(l14, /can't tell you who bet, why for sure, or who will win/, 'a move does not say who wins');
  assert.match(l14, /often unverified/, 'public % often unverifiable');
  assert.match(l14, /not who is right/, 'moved line is a price, not a tip');
  // No named sportsbook as a data source.
  two.forEach((l) => assert.doesNotMatch(JSON.stringify(l), /betmgm|draftkings|fanduel|caesars|pointsbet|bet365|espn bet|fanatics/i, l.id));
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

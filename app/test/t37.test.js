// T37: small leftovers from the T35/E18a reviews. Run: node --test
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { LESSONS } = require('../src/lessons.js');
const results = require('../src/results.js');

const live = () => JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'samples', 'app-data.json'), 'utf8'));
const text = (h) => h.replace(/<[^>]+>/g, '');
const lesson = (id) => LESSONS.find((l) => l.id === id);

test('T37: lesson 24 shows the vig-out step 60.8 ÷ 104.3 = 58%, and the line fits in 140 characters', () => {
  const line = lesson('estimate-vs-price').example.lines[2];
  assert.ok(line.includes('60.8 ÷ 104.3 = 58%'), line);
  assert.equal((60.8 / 104.3 * 100).toFixed(0), '58');
  assert.ok([...line].length <= 140, String([...line].length));
});

test('T37: lesson 22 says v3\'s 21–19 reused v2\'s bets, and the line fits in 140 characters', () => {
  const line = lesson('reading-records').example.lines.find((x) => x.includes('21–19'));
  assert.match(line, /All 40 bets were already in v2's test, so none are new/);
  assert.ok([...line].length <= 140, String([...line].length));
});

test('T37: each saved-pick card on Results labels its bullets "What we wrote before kickoff"', () => {
  const d = live(), h = results.renderResults(d);
  assert.ok(d.results.forward.length > 0);
  assert.equal(h.split('<p class="label">What we wrote before kickoff</p><ul class="why">').length - 1, d.results.forward.length);
  assert.equal(h.split('What we wrote before kickoff').length - 1, d.results.forward.length, 'not on look-back cards');
});

test('T37: more new bets than the 40 old ones (made-up 50) gives no "50 of these 40" and no negative count', () => {
  const lab = (unseen) => { const d = live(); d.lab.best.unseen = unseen; return text(results.renderLab(d).split('Rules we')[0]); }; // the goal card only
  const t = lab(50);
  assert.ok(t.includes('New bets50 / 200'), 'meter');
  assert.ok(t.includes('Not there yet. 50 new bets so far.'), t);
  assert.doesNotMatch(t, /of these 40|−\d|-\d+ /);
  assert.ok(lab(41).includes('41 new bets so far.'));
  assert.ok(lab(40).includes('40 of these 40 bets count as new.'));
  assert.ok(lab(12.7).includes('12 of these 40 bets count as new.'), 'whole bets only');
});

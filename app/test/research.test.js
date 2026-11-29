// "Why this pick" research section (Nebula, 2026-11-29): reasons for/against, last 5 games, safe source links.
const test = require('node:test'), assert = require('node:assert');
const picks = require('../src/picks.js');
const g = { id: '2026_12_TEN_JAX', awayName: 'Tennessee Titans', homeName: 'Jacksonville Jaguars', away: 'TEN', home: 'JAX',
  form: { away: null, home: { record: '7-3', ppg5: 32.8, oppg5: 19.4, overs5: 4, covers5: 3,
    last5: [{ res: 'W', us: 40, them: 23, home: true, opp: 'TEN', total: 63, totalLine: 45.5, ou: 'O', ats: 'W' }] } },
  research: { verdict: 'skip', verdict_why: 'x', for: { spread: ['A <b>'] }, against: ['B'],
    sources: [{ name: 'Good', url: 'https://example.com/a' }, { name: 'Bad', url: 'javascript:alert(1)' }] } };
test('game line wording per market', () => {
  const x = g.form.home.last5[0];
  assert.strictEqual(picks.gameLine(x, 'ml'), 'W 40–23 vs TEN');
  assert.strictEqual(picks.gameLine(x, 'total'), 'W 40–23 vs TEN · 63 pts, Over 45.5');
  assert.strictEqual(picks.gameLine(x, 'spread'), 'W 40–23 vs TEN · covered');
});
test('research html: escaped, for+against, last 5, source names only, no web addresses', () => {
  const h = picks.researchHtml({ g, market: 'spread' });
  assert.match(h, /Why we like it/); assert.match(h, /Why it could lose/); assert.match(h, /Jaguars — last 5 games/);
  assert.match(h, /A &lt;b&gt;/); assert.ok(!h.includes('<b>A'));
  assert.match(h, /News checked: Good · Bad/); assert.ok(!/https?:|javascript:/.test(h));
  assert.match(h, /covered 3 of 5/);
});
test('verdict label', () => {
  assert.strictEqual(picks.verdictText({ verdict: 'skip' }), '❌ Skip it');
  assert.strictEqual(picks.verdictText(null), '');
});

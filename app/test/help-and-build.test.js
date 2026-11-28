// Glossary wording (Nebula-approved text) and the single-file build. Run: node --test
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const glossary = require('../src/glossary.js');
const render = require('../src/render.js');
const { buildHtml, OUT } = require('../build.js');

test('approved break-even text is used exactly', () => {
  const t = glossary.TERMS['break-even'];
  assert.equal(t.story, 'You and a friend flip coins. Every loss you pay her $110, every win she pays you $100. Win exactly half and you still lose money. To come out even you must win a little more than half: 52.4% of the time.');
  assert.equal(t.screen, 'The odds are the cost of the bet; break-even turns that cost into a percentage.');
  assert.deepEqual(t.table, ['−110 = risk $110 to win $100 → 52.4%', '−115 = risk $115 to win $100 → 53.5%', '+120 = risk $100 to win $120 → 45.5%']);
  assert.equal(t.example, '10 bets at −110, $110 each: win 5, lose 5 → +$500 −$550 = down $50. Win 6, lose 4 → +$600 −$440 = up $160.');
  assert.equal(t.rule, 'Break-even is the passing grade. Only interested if you believe it hits more often than that.');
});

test('approved hit rate and Pass text', () => {
  const h = glossary.TERMS['hit-rate'];
  assert.equal(h.story + ' ' + h.rule, 'Hit rate is what happened (the past); break-even is the price. Want the first comfortably above the second, over lots of games, not just 5.');
  const p = glossary.TERMS.pass;
  assert.equal(p.story, 'Like judging a TV deal from another store\'s flyer from yesterday.');
  assert.equal(p.screen, 'No fresh BetMGM price → no verdict.');
  assert.equal(p.rule, 'Pass ≠ bad bet; it means "can\'t judge right now."');
});

test('glossary covers the DESIGN.md starter terms and every entry is complete', () => {
  ['over-under', 'half-point', 'rb1', 'qb', 'rb', 'wr', 'te', 'rushing-yards', 'passing-yards', 'receptions', 'worth-a-look',
    'demo-data', 'snapshot', 'stake', 'odds', 'minus-odds', 'plus-odds', 'break-even', 'payout', 'moneyline', 'spread', 'total',
    'prop', 'line', 'push', 'hit-miss', 'hit-rate', 'unit', 'parlay', 'leg', 'pass', 'sportsbook', 'juice', 'bankroll', 'backtest']
    .forEach((k) => assert.ok(glossary.TERMS[k], k));
  Object.entries(glossary.TERMS).forEach(([k, t]) => {
    ['term', 'short', 'story', 'screen', 'rule'].forEach((f) => assert.ok(t[f], k + '.' + f));
  });
  assert.match(render.renderHelpEntry('push'), /Video explainer coming soon/);
});

test('Ask box matches questions to glossary words', () => {
  assert.equal(glossary.findTerm('what is RB1?'), 'rb1');
  assert.equal(glossary.findTerm('what does over 62.5 mean?'), 'over-under');
  assert.equal(glossary.findTerm('What is a hit rate'), 'hit-rate');
  assert.equal(glossary.findTerm('break even?'), 'break-even');
  assert.equal(glossary.findTerm('what is juice'), 'juice');
  assert.equal(glossary.findTerm('pizza'), null);
  assert.equal(glossary.findTerm(''), null);
});

test('app/index.html matches a fresh build (run `node app/build.js` if this fails)', () => {
  assert.equal(fs.readFileSync(OUT, 'utf8'), buildHtml());
});

test('app/index.html is self-contained (works offline from a download)', () => {
  const html = buildHtml();
  assert.doesNotMatch(html, /<script[^>]+src=/i);
  assert.doesNotMatch(html, /type="module"/);
  assert.doesNotMatch(html, /XMLHttpRequest|import\(/);
  // The only fetches allowed: the free weather forecast, the free ESPN scoreboard and same-site ./news.json.
  const fetches = html.match(/\bfetch\([^)]*\)/g) || [];
  fetches.forEach((f) => assert.match(f, /^fetch\((weatherUrl\(g|ESPN_URL|NEWS_URL)\b/, 'unexpected fetch: ' + f));
  assert.equal(fetches.length, 3);
  assert.match(html, /var NEWS_URL = '\.\/news\.json';/);
  assert.match(html, /window\.BL_DEMO = /);
  // The only mention allowed is the data credit in the Disclaimer sheet (no address, no key).
  assert.doesNotMatch(html.replace('Player prop prices: EndzoneAPI. ', ''), /endzone/i);
});

test('app/index.html loads nothing from the internet', () => {
  const html = buildHtml();
  assert.doesNotMatch(html, /<link[^>]+href=["']?(https?:)?\/\//i, 'no <link href> to http(s)');
  assert.doesNotMatch(html, /<script[^>]+src=["']?(https?:)?\/\//i, 'no <script src> to http(s)');
  assert.doesNotMatch(html, /@import/i, 'no CSS @import');
  assert.doesNotMatch(html, /url\(\s*["']?(https?:)?\/\//i, 'no CSS url() to http(s)');
  assert.doesNotMatch(html, /<(img|iframe|source|audio|video)[^>]+src=["']?(https?:)?\/\//i, 'no media from http(s)');
  // Strictest check: the only web addresses allowed are the free weather service (Open-Meteo, no key, no account)
  // and ESPN's free public scoreboard (no key). news.json is same-site (a relative address).
  [html, buildHtml({ public: true }), buildHtml({ public: true, prices: true })].forEach((h) => {
    const urls = h.match(/https?:\/\/[^\s"'<>)]+/gi) || [];
    urls.forEach((u) => assert.match(u, /^(https:\/\/api\.open-meteo\.com\/|https:\/\/site\.api\.espn\.com\/apis\/site\/v2\/sports\/football\/nfl\/scoreboard$|https:\/\/github\.com\/nflverse$|https:\/\/open-meteo\.com$|https:\/\/www\.espn\.com$)/, 'unexpected address: ' + u));
    // Data-credit links (Disclaimer sheet) are tap-to-open links only, never loaded by the app.
    assert.doesNotMatch(h, /fetch\([^)]*(github\.com|https:\/\/open-meteo\.com|www\.espn\.com)/);
  });
});

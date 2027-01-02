// Public site: ESPN scoreboard mapping, refresh timing, news.json, and the public build. Run: node --test
// The fixture is hand-made from ESPN's documented shape: our workspace can't reach the real feed.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const http = require('http');
const path = require('path');
const live = require('../src/live.js');
const news = require('../src/news.js');
const games = require('../src/games.js');
const { buildHtml, withoutPrices } = require('../build.js');

const FIXTURE = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'espn-scoreboard.json'), 'utf8'));
const GAMES = [
  { id: '2026_12_DEN_PIT', away: 'DEN', home: 'PIT' }, { id: '2026_12_NO_CIN', away: 'NO', home: 'CIN' },
  { id: '2026_12_WAS_LA', away: 'WAS', home: 'LA' }, { id: '2026_12_KC_DAL', away: 'KC', home: 'DAL' },
  { id: '2026_12_NYJ_MIA', away: 'NYJ', home: 'MIA' },
];
const AT = '2026-11-27T21:30:00.000Z';

test('ESPN team codes that differ from ours are translated', () => {
  assert.equal(live.espnTeam('WSH'), 'WAS');
  assert.equal(live.espnTeam('LAR'), 'LA');
  assert.equal(live.espnTeam('JAX'), 'JAX');
  assert.equal(live.espnTeam('jac'), 'JAX');
  assert.equal(live.espnTeam('KC'), 'KC');
  assert.equal(live.espnTeam(undefined), '');
});

test('ESPN scoreboard: in progress Q3 8:42, halftime, final in OT, not started, end of quarter', () => {
  const m = live.mapScoreboard(FIXTURE, GAMES, AT);
  assert.deepEqual(Object.keys(m).sort(), GAMES.map((g) => g.id).sort(), 'unknown teams and broken events are skipped');
  assert.deepEqual(m['2026_12_DEN_PIT'], { feed: 'espn', updated_at: AT, score_source: 'ESPN', status: 'live', away_score: 17, home_score: 21, period: 'Q3', clock: '8:42 left' });
  assert.equal(m['2026_12_NO_CIN'].status, 'half');
  assert.equal(m['2026_12_NO_CIN'].period, 'Halftime');
  assert.equal(m['2026_12_NO_CIN'].clock, '');
  assert.equal(m['2026_12_NO_CIN'].away_score, 10);
  assert.equal(m['2026_12_WAS_LA'].status, 'final');
  assert.equal(m['2026_12_WAS_LA'].period, 'Final/OT');
  assert.equal(m['2026_12_WAS_LA'].home_score, 30);
  assert.equal(m['2026_12_KC_DAL'].status, 'pre');
  assert.equal(m['2026_12_KC_DAL'].away_score, null, 'no 0–0 before kickoff');
  assert.equal(m['2026_12_NYJ_MIA'].period, 'End of Q3');
  assert.equal(m['2026_12_NYJ_MIA'].clock, '');
});

test('ESPN scoreboard: plain Final, overtime clock, missing week falls back to the team pair', () => {
  const ev = (state, period, clock, detail, extra) => Object.assign({ competitions: [{ status: { period, displayClock: clock, type: { state, shortDetail: detail } },
    competitors: [{ homeAway: 'away', score: 3, team: { abbreviation: 'DEN' } }, { homeAway: 'home', score: { value: 6 }, team: { abbreviation: 'PIT' } }] }] }, extra);
  const one = (e) => live.mapScoreboard({ events: [e] }, GAMES, AT)['2026_12_DEN_PIT'];
  assert.equal(one(ev('post', 4, '0:00', 'Final')).period, 'Final');
  const ot = one(ev('in', 5, '3:10', '3:10 - OT'));
  assert.equal(ot.period, 'OT');
  assert.equal(ot.clock, '3:10 left');
  assert.equal(ot.home_score, 6);
  assert.equal(one(ev('weird', 1, '1:00', '')), undefined, 'unknown state is skipped');
  // Wrong week in the event: no id match, but only one DEN @ PIT game, so it still maps.
  assert.ok(one(ev('in', 1, '9:00', '9:00 - 1st', { season: { year: 2026, type: 2 }, week: { number: 13 } })));
  assert.equal(one(ev('in', 1, '9:00', '9:00 - 1st', { season: { year: 2025, type: 2 }, week: { number: 12 } })), undefined, 'other season: no match');
});

test('ESPN scoreboard: garbage in, empty out, never throws', () => {
  [null, undefined, 'x', 7, {}, { events: 'no' }, { events: [null, 1, 'a', { competitions: [{ competitors: [null, {}] }] }] }]
    .forEach((j) => assert.deepEqual(live.mapScoreboard(j, GAMES, AT), {}, JSON.stringify(j)));
  assert.deepEqual(live.mapScoreboard(FIXTURE, null, AT), {});
});

test('timing: every 30 s from 30 min before kickoff to 4 h 30 after, otherwise every 10 min', () => {
  const k = Date.parse('2026-11-27T20:00:00Z'), g = [{ kickoff: '2026-11-27T20:00:00Z' }];
  const min = (m) => k + m * 60000;
  assert.equal(live.pollDelay(g, min(-31)), live.SLOW_MS);
  assert.equal(live.pollDelay(g, min(-30)), live.FAST_MS);
  assert.equal(live.pollDelay(g, min(100)), live.FAST_MS);
  assert.equal(live.pollDelay(g, min(270)), live.FAST_MS);
  assert.equal(live.pollDelay(g, min(271)), live.SLOW_MS);
  assert.equal(live.pollDelay([{ kickoff: 'nope' }], min(0)), live.SLOW_MS);
  assert.equal(live.FAST_MS, 30000);
  assert.equal(live.SLOW_MS, 600000);
});

test('timing: weather every 10 min during an outdoor game, else 30 min', () => {
  const k = Date.parse('2026-11-27T20:00:00Z');
  const out = [{ kickoff: '2026-11-27T20:00:00Z', roof: 'outdoors' }], dome = [{ kickoff: '2026-11-27T20:00:00Z', roof: 'dome' }];
  assert.equal(games.weatherDelay(out, k - 60000), 30 * 60000);
  assert.equal(games.weatherDelay(out, k + 60000), 10 * 60000);
  assert.equal(games.weatherDelay(out, k + 271 * 60000), 30 * 60000);
  assert.equal(games.weatherDelay(dome, k + 60000), 30 * 60000);
});

test('poller: runs now, waits the delay, pauses while hidden, runs at once when shown', async () => {
  const flush = () => new Promise((r) => setImmediate(r));
  const doc = { hidden: false, on: null, addEventListener(t, f) { if (t === 'visibilitychange') this.on = f; } };
  let runs = 0, pending = null, cleared = 0;
  const timers = { set: (f, ms) => { pending = { f, ms }; return pending; }, clear: () => { pending = null; cleared++; } };
  live.makePoller(() => { runs++; return Promise.resolve(); }, () => 30000, doc, timers);
  await flush();
  assert.equal(runs, 1);
  assert.equal(pending.ms, 30000);
  pending.f(); await flush();
  assert.equal(runs, 2);
  doc.hidden = true; doc.on();
  assert.equal(pending, null, 'timer stopped while hidden');
  assert.equal(cleared, 1);
  doc.hidden = false; doc.on(); await flush();
  assert.equal(runs, 3, 'refreshes as soon as the tab is shown');
  assert.ok(pending);
  // A failing run keeps polling.
  let failing = 0;
  const doc2 = { hidden: false, addEventListener() {} };
  let p2 = null;
  live.makePoller(() => { failing++; throw new Error('x'); }, () => 1, doc2, { set: (f) => { p2 = f; return 1; }, clear() {} });
  await flush();
  assert.equal(failing, 1);
  p2(); await flush();
  assert.equal(failing, 2);
});

test('news.json: array of stories → cleaned stories; anything else → null', () => {
  const list = news.fromJson([{ id: 'pit-qb', headline: 'QB out', teams: [{ code: 'pit' }] }, { headline: 'No id' }, {}, null, 'x']);
  assert.deepEqual(list.map((s) => s.id), ['pit-qb', 'story-2']);
  assert.equal(list[0].teams[0].code, 'PIT');
  assert.equal(news.fromJson({ stories: [] }), null);
  assert.equal(news.NEWS_URL, './news.json');
});

test('public build: no prices by default, prices with --with-prices; normal build unchanged', () => {
  const data = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'samples', 'app-data.json'), 'utf8'));
  const bare = withoutPrices(data);
  bare.results.forward.concat(bare.results.lookback).forEach((p) => {
    assert.equal(p.odds, undefined);
    assert.equal(p.profit, undefined, 'the profit on $100 would give the price away');
    (p.why || []).forEach((w) => assert.doesNotMatch(w, /^Price/));
    assert.ok(p.line !== undefined);
  });
  assert.ok(data.results.forward[0].odds, 'does not change the input');
  const pub = buildHtml({ public: true }), priced = buildHtml({ public: true, prices: true }), normal = buildHtml();
  assert.match(pub, /window\.BL_PUBLIC = \{"prices":false\}/);
  assert.match(priced, /window\.BL_PUBLIC = \{"prices":true\}/);
  assert.doesNotMatch(normal, /window\.BL_PUBLIC = /);
  assert.doesNotMatch(pub, /"odds":-?\d/); // no prices (UFC cards keep an "odds" source note, U1)
  assert.doesNotMatch(pub, /"[ab]_odds":/); // UFC fighter prices stripped too
  assert.match(priced, /"odds":-111/);
});

let playwright = null;
try { playwright = require('playwright'); } catch (e) { playwright = null; }

const FIXTURE_DATA = path.join(__dirname, 'fixtures', 'app-data.json'); // frozen data (see fixture-app.js), so a data refresh doesn't break these
// Serves the public build plus news.json on 127.0.0.1, so "same site" really is the same site.
function serve(html, newsJson) {
  const server = http.createServer((req, res) => {
    const u = req.url.split('?')[0];
    if (u === '/' || u === '/index.html') { res.writeHead(200, { 'content-type': 'text/html' }); return res.end(html); }
    if (u === '/news.json' && newsJson !== null) { res.writeHead(200, { 'content-type': 'application/json' }); return res.end(JSON.stringify(newsJson)); }
    res.writeHead(404); res.end();
  });
  return new Promise((r) => server.listen(0, '127.0.0.1', () => r(server)));
}

test('browser (public site): ESPN score with quarter and time left, news.json, Props without prices, only allowed hosts', { skip: playwright ? false : 'playwright not available' }, async () => {
  const story = { id: 'pit-qb', headline: 'Rudolph starts', category: 'qb', teams: [{ code: 'PIT', effect: 'Backup QB.' }], published_at: new Date().toISOString(), updated_at: new Date().toISOString() };
  const server = await serve(buildHtml({ public: true, dataFile: FIXTURE_DATA }), [story]);
  const origin = 'http://127.0.0.1:' + server.address().port;
  const browser = await playwright.chromium.launch();
  try {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const requested = [];
    let espnOk = true;
    await context.route('**/*', (r) => {
      const u = r.request().url();
      if (u.startsWith(origin)) return r.continue();
      requested.push(u);
      if (u === live.ESPN_URL && espnOk) return r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(FIXTURE) });
      return r.abort();
    });
    await context.addInitScript(() => { localStorage.setItem('bl-age-ok', 'yes'); });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.goto(origin + '/');
    await page.click('.seg[data-tab="games"]'); // Learn opens on Our Picks now; these checks are on the Games cards
    const strip = page.locator('.game-card[data-game="2026_12_DEN_PIT"] .live-strip');
    await strip.waitFor();
    const text = await strip.innerText();
    assert.match(text, /LIVE/);
    assert.match(text, /DEN 17 – 21 PIT/);
    assert.equal(await strip.locator('.live-big').innerText(), 'Q3 · 8:42 left');
    // Weather and the source sit in the card's "Show me more" (simple view, 2026-11-28).
    const card = page.locator('.game-card[data-game="2026_12_DEN_PIT"]');
    assert.doesNotMatch(text, /source ESPN/);
    await card.locator(':scope > .more-btn').click();
    assert.match(await card.locator('.more .live-extra').innerText(), /Live · updates every (30s|10 min) · source ESPN/);
    assert.match(await page.locator('.game-card[data-game="2026_12_NO_CIN"] .live-strip').innerText(), /HALF[\s\S]*Halftime/);
    assert.match(await page.locator('.game-card[data-game="2026_12_NYJ_MIA"] .live-strip').innerText(), /End of Q3/);
    assert.ok(await page.locator('#live-now .live-now-item').count() >= 2);

    // News from ./news.json
    await page.locator('.seg[data-tab="news"]:not([hidden])').waitFor();
    await page.click('.seg[data-tab="news"]');
    assert.match(await page.locator('#news-body').innerText(), /Rudolph starts/);

    // Props: no prices on the public version
    await page.click('.seg[data-tab="props"]');
    assert.match(await page.locator('#screen-props').innerText(), /Prices aren't shown on the public version\./);
    assert.equal(await page.locator('#cards .card').count(), 0);

    // A failed refresh keeps the score and says so.
    espnOk = false;
    await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); });
    await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => false }); document.dispatchEvent(new Event('visibilitychange')); });
    await page.locator('.game-card[data-game="2026_12_DEN_PIT"] .live-retry').waitFor({ state: 'attached' });
    assert.match(await strip.innerText(), /DEN 17 – 21 PIT[\s\S]*Couldn't refresh — retrying/);

    assert.deepEqual(errors, []);
    requested.forEach((u) => assert.ok(u.startsWith('https://api.open-meteo.com/') || u === live.ESPN_URL, 'unexpected request: ' + u));
    assert.ok(requested.includes(live.ESPN_URL));
  } finally { await browser.close(); server.close(); }
});

test('browser (public site): no news.json → News stays hidden', { skip: playwright ? false : 'playwright not available' }, async () => {
  const server = await serve(buildHtml({ public: true, dataFile: FIXTURE_DATA }), null);
  const origin = 'http://127.0.0.1:' + server.address().port;
  const browser = await playwright.chromium.launch();
  try {
    const context = await browser.newContext();
    await context.route('**/*', (r) => (r.request().url().startsWith(origin) ? r.continue() : r.abort()));
    await context.clock.setFixedTime(new Date('2026-11-27T12:00:00Z')); // T28: the fixture's day, so the app still opens on Our Picks
    await context.addInitScript(() => { localStorage.setItem('bl-age-ok', 'yes'); });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    const got404 = page.waitForResponse((r) => r.url().endsWith('/news.json') && r.status() === 404);
    await page.goto(origin + '/');
    await got404;
    await page.waitForTimeout(100);
    assert.equal(await page.locator('.seg[data-tab="news"]').isVisible(), false);
    assert.ok(await page.locator('#screen-picks').isVisible());
    // Same disclaimer footer and sheet on the public site.
    assert.match(await page.locator('.rg-footer p').innerText(), /^Not a sportsbook\. No bets, no money\. For educational and entertainment use only — not betting advice\. 21\+\. Gambling problem\? Call 1-800-GAMBLER\.$/);
    await page.click('#btn-disclaimer');
    assert.equal(await page.locator('#sheet-title').innerText(), 'Disclaimer');
    assert.match(await page.locator('#sheet').innerText(), /Live scores on the public site: ESPN\./);
    assert.deepEqual(errors, []);
  } finally { await browser.close(); server.close(); }
});

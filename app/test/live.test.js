// Live score + weather helpers (app/src/live.js), plus a browser check with a fake database. Run: node --test
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const live = require('../src/live.js');

const NOW = Date.parse('2026-11-27T20:00:00Z');
const ago = (min) => new Date(NOW - min * 60000).toISOString();

test('weather sentence in plain words; renders only the fields that exist', () => {
  assert.equal(live.weatherSentence({ temp_f: 42, summary: 'Light rain', rain_chance_pct: 65, wind_mph: 14, gust_mph: 28 }), '42°F · light rain (65%) · wind 14 mph, gusts 28');
  assert.equal(live.weatherSentence({ temp_f: 58.4 }), '58°F');
  assert.equal(live.weatherSentence({ rain_chance_pct: 30, wind_mph: 6, gust_mph: 4 }), 'rain chance 30% · wind 6 mph');
  assert.equal(live.weatherSentence({ temp_f: '42', summary: 7 }), '');
  assert.equal(live.weatherSentence(null), '');
});

test('"x min ago"', () => {
  assert.equal(live.agoText(ago(0.5), NOW), 'just now');
  assert.equal(live.agoText(ago(12), NOW), '12 min ago');
  assert.equal(live.agoText(ago(130), NOW), '2 hr ago');
  assert.equal(live.agoText(ago(-5), NOW), 'just now'); // clock a bit ahead
  assert.equal(live.agoText('not a date', NOW), '');
});

test('stale check: only live/half games, older than 20 minutes', () => {
  assert.equal(live.isStale({ status: 'live', updated_at: ago(21) }, NOW), true);
  assert.equal(live.isStale({ status: 'half', updated_at: ago(19) }, NOW), false);
  assert.equal(live.isStale({ status: 'live' }, NOW), true);
  assert.equal(live.isStale({ status: 'final', updated_at: ago(300) }, NOW), false);
  assert.equal(live.isStale({ status: 'pre', updated_at: ago(300) }, NOW), false);
});

test('bad-weather check: wind 15+, gusts 25+, rain 60%+, 32°F or colder, outdoors only', () => {
  assert.equal(live.isBadWeather({ wind_mph: 14, gust_mph: 24, rain_chance_pct: 59, temp_f: 33 }, false), false);
  assert.equal(live.isBadWeather({ wind_mph: 15 }, false), true);
  assert.equal(live.isBadWeather({ gust_mph: 25 }, false), true);
  assert.equal(live.isBadWeather({ rain_chance_pct: 60 }, false), true);
  assert.equal(live.isBadWeather({ temp_f: 32 }, false), true);
  assert.equal(live.isBadWeather({ temp_f: 20, wind_mph: 30 }, true), false);
  assert.match(live.badWeatherNotes({ wind_mph: 20 }, false)[0], /Strong wind/);
});

test('source links: https only', () => {
  assert.equal(live.safeUrl('https://example.org/x'), 'https://example.org/x');
  ['http://example.org', 'javascript:alert(1)', ' https://x', '', null].forEach((u) => assert.equal(live.safeUrl(u), null, String(u)));
});

let playwright = null;
try { playwright = require('playwright'); } catch (e) { playwright = null; }

test('browser: fake database shows the LIVE strip, Live now row and hides the failed-forecast note', { skip: playwright ? false : 'playwright not available' }, async () => {
  const browser = await playwright.chromium.launch();
  try {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const blocked = [];
    // The page's clock sits during DEN @ PIT (kickoff 20:00Z in the frozen data), so the game really is on whatever today's date is.
    await context.clock.setFixedTime(new Date('2026-11-27T21:30:00Z'));
    await context.route('**/*', (r) => { if (r.request().url().startsWith('file:')) return r.continue(); blocked.push(r.request().url()); return r.abort(); });
    await context.addInitScript(() => {
      localStorage.setItem('bl-age-ok', 'yes');
      const docs = [{ id: '2026_12_DEN_PIT', exists: true, data: () => ({ status: 'live', away_score: 17, home_score: 21, period: '2nd', clock: '4:13',
        updated_at: new Date(Date.now() - 25 * 60000).toISOString(), score_source: 'Sample', score_source_url: 'javascript:alert(1)',
        weather: { temp_f: 42, summary: '<b>Light rain</b>', rain_chance_pct: 65, wind_mph: 14, gust_mph: 28 } }) }];
      const db = { collection: () => ({ onSnapshot: (next) => { setTimeout(() => next({ docs }), 50); return () => {}; } }) };
      window.claude = { use: () => new Promise((res) => setTimeout(() => res(db), 300)) };
    });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.goto(require('./fixture-app.js').FILE_URL); // frozen data, see fixture-app.js
    await page.click('.seg[data-tab="games"]'); // Learn opens on Our Picks now; these checks are on the Games cards
    const strip = page.locator('.game-card[data-game="2026_12_DEN_PIT"] .live-strip');
    await strip.waitFor();
    const text = await strip.innerText();
    assert.match(text, /LIVE/);
    assert.match(text, /DEN 17 – 21 PIT/);
    assert.match(text, /2nd · 4:13/);
    assert.match(text, /May be out of date/);
    // Weather and the source moved into the card's "Show me more" (simple view, 2026-11-28).
    const card = page.locator('.game-card[data-game="2026_12_DEN_PIT"]');
    assert.doesNotMatch(text, /Light rain|Updated 25 min ago/);
    await card.locator(':scope > .more-btn').click();
    const extra = card.locator('.more .live-extra');
    const xt = await extra.innerText();
    assert.match(xt, /<b>Light rain<\/b> \(65%\)/); // shown as text, not HTML
    assert.match(xt, /Strong wind/);
    assert.match(xt, /Updated 25 min ago by Claude · Sample/);
    assert.equal(await extra.locator('a').count(), 0, 'non-https link is not linked');
    await page.waitForTimeout(300);
    assert.equal(await page.locator('.game-card[data-game="2026_12_DEN_PIT"] .weather').isVisible(), false);
    assert.equal(await page.locator('.game-card[data-game="2026_12_NO_CIN"] .live-strip').count(), 0);
    const item = page.locator('#live-now .live-now-item');
    assert.equal(await item.count(), 1);
    assert.ok((await item.boundingBox()).height >= 44);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= 390));
    assert.deepEqual(errors, []);
    assert.ok(blocked.every((u) => u.startsWith('https://api.open-meteo.com/')), 'only the weather host: ' + blocked);
  } finally { await browser.close(); }
});

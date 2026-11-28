// NFL news helpers (app/src/news.js), plus a browser check with a fake database. Run: node --test
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const { pathToFileURL } = require('url');
const news = require('../src/news.js');
const live = require('../src/live.js');

const NOW = Date.parse('2026-11-27T20:00:00Z');
const ago = (min) => new Date(NOW - min * 60000).toISOString();
const story = (id, o) => news.clean(Object.assign({ headline: 'H ' + id }, o), id);

test('clean: keeps good fields, drops bad ones, never throws', () => {
  const s = news.clean({ headline: ' QB out ', category: 'QB', teams: [{ code: 'pit', effect: 'Backup starts.' }, { code: '<b>' }, null, { code: 'PIT' }, 'DEN'],
    source_url: 'javascript:alert(1)', rank: '1' }, 'pit-qb');
  assert.equal(s.headline, 'QB out');
  assert.equal(s.category, 'qb');
  assert.deepEqual(s.teams, [{ code: 'PIT', effect: 'Backup starts.' }]);
  assert.equal(s.source_url, null);
  assert.equal(s.rank, null);
  assert.equal(news.clean({ category: 'gossip', headline: 'x' }).category, 'other');
  assert.equal(news.clean({ headline: 'x' }).category, '');
  assert.equal(news.clean({}), null);
  assert.equal(news.clean(null), null);
  assert.equal(news.clean('str'), null);
});

test('sort: rank first (missing rank last), then newest published', () => {
  const list = [story('a', { published_at: ago(10) }), story('b', { rank: 2, published_at: ago(300) }), story('c', { rank: 1, published_at: ago(500) }),
    story('d', { rank: 2, published_at: ago(5) }), story('e', { published_at: ago(1) }), story('f', {})];
  assert.deepEqual(news.sortStories(list).map((s) => s.id), ['c', 'd', 'b', 'e', 'a', 'f']);
  assert.deepEqual(list.map((s) => s.id), ['a', 'b', 'c', 'd', 'e', 'f'], 'does not change the input');
});

test('team filter, team chips and game counts', () => {
  const list = [story('a', { teams: [{ code: 'PIT' }, { code: 'DEN' }] }), story('b', { teams: [{ code: 'KC' }] }), story('c', { teams: [] })];
  assert.deepEqual(news.filterStories(list, ['PIT']).map((s) => s.id), ['a']);
  assert.deepEqual(news.filterStories(list, ['KC', 'DEN']).map((s) => s.id), ['a', 'b']);
  assert.equal(news.filterStories(list, []).length, 3);
  assert.equal(news.filterStories(list, null).length, 3);
  assert.deepEqual(news.teamChips(list), ['DEN', 'KC', 'PIT']);
  assert.deepEqual(news.teamChips([]), []);
  assert.equal(news.countForGame(list, 'DEN', 'PIT'), 1);
  assert.equal(news.countForGame(list, 'NO', 'CIN'), 0);
  assert.equal(news.gameLinkText(1, 'DEN', 'PIT'), '1 news item for DEN / PIT');
  assert.equal(news.gameLinkText(3, 'DEN', 'PIT'), '3 news items for DEN / PIT');
});

test('newest updated_at, shown with the same "x min ago" as the live strip', () => {
  const list = [story('a', { updated_at: ago(40) }), story('b', { updated_at: ago(7) }), story('c', { updated_at: 'nope' })];
  assert.equal(live.agoText(news.newestUpdated(list), NOW), '7 min ago');
  assert.equal(news.newestUpdated([story('x', {})]), null);
});

let playwright = null;
try { playwright = require('playwright'); } catch (e) { playwright = null; }
const FILE_URL = pathToFileURL(path.join(__dirname, '..', 'index.html')).href;

async function open(browser, initScript) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const blocked = [];
  await context.route('**/*', (r) => { if (r.request().url().startsWith('file:')) return r.continue(); blocked.push(r.request().url()); return r.abort(); });
  await context.addInitScript(initScript);
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('dialog', (d) => { errors.push('dialog: ' + d.message()); d.dismiss(); });
  await page.goto(FILE_URL);
  await page.click('.seg[data-tab="games"]'); // Learn opens on Our Picks now; these checks are on the Games cards
  return { page, errors, blocked };
}

test('browser: fake database fills News; no HTML injection; game-card link filters to that game', { skip: playwright ? false : 'playwright not available' }, async () => {
  const browser = await playwright.chromium.launch();
  try {
    const { page, errors, blocked } = await open(browser, () => {
      localStorage.setItem('bl-age-ok', 'yes');
      window.__xss = 0;
      const t = (min) => new Date(Date.now() - min * 60000).toISOString();
      const docs = [
        { id: 'pit-qb', exists: true, data: () => ({ headline: 'Steelers QB ruled out <img src=x onerror="window.__xss=1">', summary: 'He hurt his ankle. The backup starts.',
          category: 'qb', rank: 1, published_at: t(180), updated_at: t(12), source: 'Sample Wire', source_url: 'https://example.org/pit',
          teams: [{ code: 'PIT', effect: 'Backup Mason Rudolph starts at QB.' }, { code: 'DEN', effect: 'Faces a weaker passing attack.' }] }) },
        { id: 'kc-inj', exists: true, data: () => ({ headline: 'Chiefs receiver injured', summary: 'Out two weeks.', category: 'injury', rank: 2,
          published_at: t(60), updated_at: t(30), source: 'Bad Link', source_url: 'javascript:window.__xss=2', teams: [{ code: 'KC', effect: 'One fewer target.' }] }) },
      ];
      const db = { collection: (name) => ({ onSnapshot: (next) => { setTimeout(() => next({ docs: name === 'news' ? docs : [] }), 50); return () => {}; } }) };
      window.claude = { use: () => new Promise((res) => setTimeout(() => res(db), 200)) };
    });
    const link = page.locator('.game-card[data-game="2026_12_DEN_PIT"] .news-link');
    await link.waitFor();
    assert.equal(await link.innerText(), '1 news item for DEN / PIT');
    assert.ok((await link.boundingBox()).height >= 44);
    assert.equal(await page.locator('.game-card[data-game="2026_12_NO_CIN"] .news-link').count(), 0);

    await page.click('.seg[data-tab="news"]');
    assert.ok(await page.locator('#screen-news').isVisible());
    const body = page.locator('#news-body');
    assert.match(await body.innerText(), /Updated by Claude · 12 min ago/);
    assert.deepEqual(await page.$$eval('.news-chip', (els) => els.map((e) => e.textContent)), ['All', 'DEN', 'KC', 'PIT']);
    const heads = await page.$$eval('.news-head', (els) => els.map((e) => e.textContent));
    assert.equal(heads.length, 2);
    assert.match(heads[0], /<img src=x onerror=/, 'shown as text, sorted by rank');
    assert.equal(await page.locator('#news-body img').count(), 0);
    // Simple view: headline (+ team codes) on the card; the rest behind "Show me more".
    const card1 = page.locator('.news-card').first();
    assert.doesNotMatch(await card1.innerText(), /Who it affects:|Published|Sample Wire/);
    await card1.locator('.more-btn').click();
    assert.equal(await card1.locator('.more-btn').getAttribute('aria-expanded'), 'true');
    const first = await card1.innerText();
    assert.match(first, /QB/);
    assert.match(first, /Who it affects:/);
    assert.match(first, /PIT\s*Backup Mason Rudolph starts at QB\./);
    assert.match(first, /Published 3 hr ago · Sample Wire/);
    assert.equal(await page.locator('.news-card').first().locator('a[href="https://example.org/pit"]').count(), 1);
    assert.equal(await page.locator('.news-card').nth(1).locator('a').count(), 0, 'non-https link is not linked');
    assert.match(await body.innerText(), /News is for learning\. It's already in the betting lines by the time you read it\./);
    assert.equal(await page.locator('.news-honest .term[data-term="line"]').count(), 1);

    await page.click('.news-chip:text-is("KC")');
    assert.deepEqual(await page.$$eval('.news-head', (els) => els.map((e) => e.textContent)), ['Chiefs receiver injured']);
    await page.click('.news-chip:text-is("All")');
    assert.equal(await page.locator('.news-card').count(), 2);

    await page.click('.seg[data-tab="games"]');
    await link.click();
    assert.ok(await page.locator('#screen-news').isVisible());
    assert.equal(await page.locator('.news-card').count(), 1);
    assert.deepEqual(await page.$$eval('.news-chip[aria-pressed="true"]', (els) => els.map((e) => e.textContent)), ['DEN', 'PIT']);

    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= 390));
    assert.equal(await page.evaluate(() => window.__xss), 0);
    assert.deepEqual(errors, []);
    assert.ok(blocked.every((u) => u.startsWith('https://api.open-meteo.com/')), 'only the weather host: ' + blocked);
  } finally { await browser.close(); }
});

test('browser: empty collection shows the empty note; no database keeps News hidden', { skip: playwright ? false : 'playwright not available' }, async () => {
  const browser = await playwright.chromium.launch();
  try {
    const a = await open(browser, () => {
      localStorage.setItem('bl-age-ok', 'yes');
      const db = { collection: () => ({ onSnapshot: (next) => { setTimeout(() => next({ docs: [] }), 20); return () => {}; } }) };
      window.claude = { use: () => Promise.resolve(db) };
    });
    await a.page.locator('.seg[data-tab="news"]').waitFor();
    await a.page.click('.seg[data-tab="news"]');
    await a.page.waitForTimeout(100);
    assert.match(await a.page.locator('#news-body').innerText(), /No news loaded yet\. Claude refreshes this during the day\./);
    assert.deepEqual(a.errors, []);

    const b = await open(browser, () => { localStorage.setItem('bl-age-ok', 'yes'); window.claude = { use: () => Promise.resolve(null) }; });
    await b.page.waitForTimeout(300);
    assert.equal(await b.page.locator('.seg[data-tab="news"]').isVisible(), false);
    assert.equal(await b.page.locator('#screen-news').isVisible(), false);
    assert.equal(await b.page.locator('.news-link').count(), 0);
    assert.ok(await b.page.locator('#screen-games').isVisible());
    assert.deepEqual(b.errors, []);
  } finally { await browser.close(); }
});

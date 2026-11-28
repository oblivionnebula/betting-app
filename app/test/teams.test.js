// Team colors, badges and player avatars (app/src/teams.js). Run: node --test
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const { pathToFileURL } = require('url');
const teams = require('../src/teams.js');

const CODES = ['ARI', 'ATL', 'BAL', 'BUF', 'CAR', 'CHI', 'CIN', 'CLE', 'DAL', 'DEN', 'DET', 'GB', 'HOU', 'IND', 'JAX', 'KC',
  'LA', 'LAC', 'LV', 'MIA', 'MIN', 'NE', 'NO', 'NYG', 'NYJ', 'PHI', 'PIT', 'SEA', 'SF', 'TB', 'TEN', 'WAS'];
const HEX = /^#[0-9A-F]{6}$/;

test('all 32 team codes have a full name and two valid hex colors', () => {
  assert.deepEqual(Object.keys(teams.TEAMS).sort(), CODES.slice().sort());
  CODES.forEach((c) => {
    const t = teams.get(c);
    assert.ok(t.known, c);
    assert.match(t.name, /^[A-Z][A-Za-z0-9 .]+ [A-Za-z0-9]+$/, c + ' name');
    assert.match(t.c1, HEX, c + ' primary');
    assert.match(t.c2, HEX, c + ' secondary');
    assert.notEqual(t.c1, t.c2, c + ' two different colors');
    assert.equal(teams.codeOf(t.name), c);
  });
  assert.equal(teams.get('den').name, 'Denver Broncos');
  assert.deepEqual([teams.get('DEN').c1, teams.get('DEN').c2], ['#002244', '#FB4F14'], 'Broncos: blue and orange');
  assert.deepEqual([teams.get('PIT').c1, teams.get('PIT').c2], ['#000000', '#FFB612'], 'Steelers: black and gold');
});

test('badge and avatar text is readable (4.5:1 or better) on every team color', () => {
  assert.ok(Math.abs(teams.contrast('#FFFFFF', '#000000') - 21) < 0.01);
  CODES.concat(['XYZ']).forEach((c) => {
    const t = teams.get(c);
    const ratio = teams.contrast(t.c1, teams.textOn(t.c1));
    assert.ok(ratio >= 4.5, c + ' text contrast ' + ratio.toFixed(2));
  });
  assert.equal(teams.textOn('#000000'), '#FFFFFF');
  assert.equal(teams.textOn('#D3BC8D'), '#000000');
});

test('badge HTML: team name for screen readers, code shown, unknown codes neutral, bad codes dropped', () => {
  const b = teams.badgeHtml('DEN');
  assert.match(b, /role="img" aria-label="Denver Broncos"/);
  assert.match(b, /data-code="DEN"/);
  assert.match(b, /background-color:#002244;border-color:#FB4F14;color:#FFFFFF/);
  assert.match(teams.badgeHtml('PIT', { text: true }), /aria-label="Pittsburgh Steelers"[^>]*>PIT<\/span>$/);
  assert.match(teams.badgeHtml('XYZ', { text: true }), /aria-label="XYZ"[^>]*background-color:#1F1F1F[^>]*>XYZ</);
  assert.equal(teams.badgeHtml('<b>'), '');
  assert.equal(teams.badgeHtml(null), '');
  assert.equal(teams.initials('Bo Nix'), 'BN');
  assert.equal(teams.initials('Amon-Ra St. Brown'), 'AB');
  assert.equal(teams.initials('DK Metcalf'), 'DM');
  assert.equal(teams.initials(''), '?');
  const a = teams.avatarHtml('Bo <Nix>', 'DEN');
  assert.match(a, /aria-label="Bo &lt;Nix&gt;, Denver Broncos"/);
  assert.match(a, /data-initials="BN"/);
  assert.equal(teams.accent('PIT'), '#FFB612', 'Steelers edge is gold, not black on a dark card');
  assert.equal(teams.accent('DEN'), '#FB4F14', 'Broncos edge is orange');
});

let playwright = null;
try { playwright = require('playwright'); } catch (e) { playwright = null; }
const FILE_URL = pathToFileURL(path.join(__dirname, '..', 'index.html')).href;

test('browser: badges on the game card header, news chips, props and live score; readable; no overflow at 390', { skip: playwright ? false : 'playwright not available' }, async () => {
  const browser = await playwright.chromium.launch();
  try {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
    await context.route('**/*', (r) => (r.request().url().startsWith('file:') ? r.continue() : r.abort()));
    await context.addInitScript(() => {
      localStorage.setItem('bl-age-ok', 'yes');
      const t = new Date().toISOString();
      const news = [{ id: 'pit-qb', exists: true, data: () => ({ headline: 'Steelers start backup QB', who: 'Mason Rudolph', what: ['Starter hurt.'], slip_impact: ['Fewer points.'],
        importance: 'big', published_at: t, updated_at: t, teams: [{ code: 'PIT', effect: 'Backup starts.' }, { code: 'DEN', effect: 'Easier day.' }] }) }];
      const live = [{ id: '2026_12_DEN_PIT', exists: true, data: () => ({ status: 'live', away_score: 17, home_score: 21, period: '2nd', clock: '4:13', updated_at: t }) }];
      const db = { collection: (n) => ({ onSnapshot: (next) => { setTimeout(() => next({ docs: n === 'news' ? news : n === 'live' ? live : [] }), 50); return () => {}; } }) };
      window.claude = { use: () => Promise.resolve(db) };
    });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.goto(FILE_URL);
    await page.click('.seg[data-tab="games"]');

    const card = page.locator('.game-card[data-game="2026_12_DEN_PIT"]');
    const head = card.locator('.game-title .tbadge');
    assert.deepEqual(await head.evaluateAll((els) => els.map((e) => [e.getAttribute('aria-label'), getComputedStyle(e, '::before').content])),
      [['Denver Broncos', '"DEN"'], ['Pittsburgh Steelers', '"PIT"']]);
    assert.match(await card.locator('.game-title').textContent(), /^Broncos @ Steelers · /, 'the title still reads as plain words');
    assert.equal(await card.locator('.team-edge i').count(), 2);
    // Readable: computed text color vs badge background.
    const ratios = await page.$$eval('.tbadge, .pavatar', (els) => els.map((e) => [getComputedStyle(e).color, getComputedStyle(e).backgroundColor]));
    const hex = (rgb) => '#' + rgb.match(/\d+/g).slice(0, 3).map((n) => Number(n).toString(16).padStart(2, '0')).join('').toUpperCase();
    assert.ok(ratios.length > 10);
    ratios.forEach(([fg, bg]) => assert.ok(teams.contrast(hex(fg), hex(bg)) >= 4.5, fg + ' on ' + bg));

    const score = card.locator('.live-score');
    await score.waitFor();
    assert.equal(await score.innerText(), 'DEN 17 – 21 PIT');
    assert.equal(await score.locator('.tbadge').count(), 2);

    await page.click('.seg[data-tab="news"]');
    await page.locator('.news-card').first().waitFor();
    assert.deepEqual(await page.$$eval('.news-chip', (els) => els.map((e) => e.textContent)), ['All', 'DEN', 'PIT']);
    assert.equal(await page.locator('.news-chip .tdot').count(), 2);
    assert.equal(await page.locator('.news-chip[aria-label="Denver Broncos (DEN)"]').count(), 1);
    assert.deepEqual(await page.$$eval('.news-card .news-tchip .tbadge', (els) => els.map((e) => [e.textContent, e.getAttribute('aria-label')])),
      [['PIT', 'Pittsburgh Steelers'], ['DEN', 'Denver Broncos']]);
    await page.locator('.news-card .more-btn').first().click();
    assert.equal(await page.locator('.news-wholine .pavatar[aria-label="Mason Rudolph, Pittsburgh Steelers"]').getAttribute('data-initials'), 'MR');
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= 390));

    await page.click('.tab[data-tab="learn"]');
    await page.click('.seg[data-tab="props"]');
    const prop = page.locator('#real-props article.card').first();
    assert.equal(await prop.locator('.prop-who .pavatar').getAttribute('aria-label'), 'Bo Nix, Denver Broncos');
    assert.equal(await prop.locator('.prop-who .tbadge').getAttribute('aria-label'), 'Denver Broncos');
    assert.match(await prop.innerText(), /^Will Bo Nix throw/);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= 390));
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});

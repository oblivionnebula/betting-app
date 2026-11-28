// Menu (≡, top right): opens a slide-in panel listing every area; Esc / ✕ / backdrop close it; focus comes back to ≡.
// Run: node --test
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const { pathToFileURL } = require('url');

let playwright = null;
try { playwright = require('playwright'); } catch (e) { playwright = null; }
const skip = playwright ? false : 'playwright not available';
const FILE_URL = pathToFileURL(path.join(__dirname, '..', 'index.html')).href;

let browser;
test.before(async () => { if (playwright) browser = await playwright.chromium.launch(); });
test.after(async () => { if (browser) await browser.close(); });

async function openPage(width) {
  const context = await browser.newContext({ viewport: { width: width || 390, height: 844 }, hasTouch: true, isMobile: true });
  await context.route('**/*', (r) => (r.request().url().startsWith('file:') ? r.continue() : r.abort()));
  await context.addInitScript(() => { try { localStorage.setItem('bl-age-ok', 'yes'); } catch (e) { /* none */ } });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(FILE_URL);
  return { page, context, errors };
}
const isOpen = (page) => page.locator('#menu-backdrop').isVisible();
const focusedId = (page) => page.evaluate(() => document.activeElement && document.activeElement.id);

for (const width of [360, 390]) {
  test('menu: header fits ?, %, ≡ beside the brand at ' + width + 'px (no clipping, no sideways scroll)', { skip }, async () => {
    const { page, context, errors } = await openPage(width);
    const fit = await page.evaluate(() => {
      const r = (s) => document.querySelector(s).getBoundingClientRect();
      const n = document.querySelector('.topbar .brand-name');
      return { brandRight: r('.topbar .brand-link').right, help: r('#fab-help'), calc: r('#fab-calc'), menu: r('#menu-btn'),
        clip: n.scrollWidth > n.clientWidth, sw: document.documentElement.scrollWidth, vw: window.innerWidth };
    });
    assert.ok(fit.help.left - fit.brandRight >= 0, 'brand overlaps the ? button: ' + JSON.stringify(fit));
    assert.ok(fit.help.right <= fit.calc.left && fit.calc.right <= fit.menu.left, 'order is ?, %, ≡');
    assert.ok(fit.menu.right <= fit.vw, 'menu button on screen');
    assert.ok(fit.menu.width >= 44 && fit.menu.height >= 44, '≡ is a 44px tap target');
    assert.ok(!fit.clip, 'brand name clipped');
    assert.ok(fit.sw <= fit.vw, 'sideways scroll');
    assert.equal(await page.getAttribute('#menu-btn', 'aria-label'), 'Menu');
    assert.equal(await page.getAttribute('#menu-btn', 'aria-expanded'), 'false');
    await page.click('#menu-btn');
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), 'open menu causes sideways scroll');
    assert.deepEqual(errors, []);
    await context.close();
  });
}

test('menu: opens and closes with ≡, ✕, Esc and a backdrop tap; focus returns to ≡ and stays inside while open', { skip }, async () => {
  const { page, context, errors } = await openPage();
  assert.equal(await isOpen(page), false);
  await page.click('#menu-btn');
  assert.equal(await isOpen(page), true);
  assert.equal(await page.getAttribute('#menu-btn', 'aria-expanded'), 'true');
  assert.equal(await page.getAttribute('#menu-panel', 'role'), 'dialog');
  await page.click('#menu-close');
  assert.equal(await isOpen(page), false);
  assert.equal(await page.getAttribute('#menu-btn', 'aria-expanded'), 'false');
  assert.equal(await focusedId(page), 'menu-btn');

  await page.click('#menu-btn');
  await page.keyboard.press('Escape');
  assert.equal(await isOpen(page), false);
  assert.equal(await focusedId(page), 'menu-btn');

  await page.click('#menu-btn');
  await page.mouse.click(10, 400); // the dark area left of the panel
  assert.equal(await isOpen(page), false);
  assert.equal(await focusedId(page), 'menu-btn');

  // Focus trap: Tab many times, focus never leaves the panel.
  await page.click('#menu-btn');
  for (let i = 0; i < 25; i++) {
    await page.keyboard.press(i % 3 ? 'Tab' : 'Shift+Tab');
    assert.ok(await page.evaluate(() => document.getElementById('menu-panel').contains(document.activeElement)), 'focus left the menu at step ' + i);
  }
  await page.keyboard.press('Escape');
  assert.equal(await focusedId(page), 'menu-btn');
  assert.deepEqual(errors, []);
  await context.close();
});

test('menu: groups, Learning Center first, coming-soon items are not clickable', { skip }, async () => {
  const { page, context, errors } = await openPage();
  await page.click('#menu-btn');
  assert.deepEqual(await page.$$eval('#menu-nav .menu-group', (els) => els.map((e) => e.textContent)), ['Learn', 'Practice', 'Track', 'Coming soon']);
  const labels = await page.$$eval('#menu-nav li:not([hidden]) .menu-label', (els) => els.map((e) => e.textContent));
  assert.equal(labels[0], 'Learning Center');
  ['Glossary', 'Games', 'Props', 'Parlay Builder', 'Odds Calculator', 'My Tickets', 'Results', 'Backtest'].forEach((l) => assert.ok(labels.includes(l), l));
  assert.ok(!labels.includes('Lab'), 'Lab stays hidden until it is turned on');
  assert.ok(await page.locator('.menu-main').isVisible());
  const soon = page.locator('.menu-soon');
  assert.deepEqual(await soon.locator('.menu-label').allTextContents(),
    ['Expected Value Classroom', 'Mythbusters', 'Sportsbook Simulator', 'Bankroll Academy', 'Line Movement Academy']);
  assert.equal(await soon.locator('button, a, [tabindex]').count(), 0, 'nothing in Coming soon can be tapped or focused');
  assert.equal(await soon.locator('.menu-chip').first().textContent(), 'Soon');
  await soon.first().click();
  assert.equal(await isOpen(page), true, 'tapping a coming-soon item does nothing');
  assert.deepEqual(errors, []);
  await context.close();
});

test('menu: each item reaches its view, marks it current and closes the menu', { skip }, async () => {
  const { page, context, errors } = await openPage();
  async function go(area) {
    await page.click('#menu-btn');
    await page.click('[data-menu-go="' + area + '"]');
    assert.equal(await isOpen(page), false, area + ': menu closed');
    assert.equal(await focusedId(page), 'menu-btn', area + ': focus back on ≡');
  }
  async function current() {
    await page.click('#menu-btn');
    const c = await page.$$eval('[data-menu-go][aria-current="page"]', (els) => els.map((e) => e.getAttribute('data-menu-go')));
    await page.keyboard.press('Escape');
    return c;
  }

  await go('start');
  assert.ok(await page.locator('#screen-start').isVisible());
  assert.equal(await page.textContent('#start-title'), 'Learning Center');
  assert.equal(await page.textContent('.hero-title'), 'Understand the odds');
  assert.ok(await page.locator('.lesson-row[data-lesson-open]').count() >= 1, 'Betting 101 lessons listed');
  assert.equal(await page.getAttribute('.seg[data-tab="start"]', 'aria-current'), 'page');
  assert.deepEqual(await current(), ['start']);

  await go('parlay');
  assert.ok(await page.locator('#screen-practice').isVisible());
  assert.equal(await page.getAttribute('.tab[data-tab="calculators"]', 'aria-current'), 'page');
  const top = await page.$eval('#practice-title', (e) => e.getBoundingClientRect().top);
  assert.ok(top >= 0 && top < 300, 'parlay builder scrolled into view (top ' + top + ')');
  assert.deepEqual(await current(), ['parlay']);

  await go('results');
  assert.ok(await page.locator('#screen-results').isVisible());
  assert.equal(await page.getAttribute('.tab[data-tab="progress"]', 'aria-current'), 'page');
  assert.deepEqual(await current(), ['results']);

  await go('calc');
  assert.ok(await page.locator('#screen-calc').isVisible());
  assert.deepEqual(await current(), ['calc']);

  await go('glossary');
  assert.ok(await page.locator('#screen-glossary').isVisible());

  // The bottom tab bar is unchanged and still moves the menu's "current" mark.
  assert.deepEqual(await page.$$eval('.tabbar .tab:not([hidden]) span', (els) => els.map((e) => e.textContent)), ['Learn', 'Calculators', 'Glossary', 'Progress']);
  await page.click('.tab[data-tab="progress"]');
  await page.click('.seg[data-tab="backtest"]');
  assert.deepEqual(await current(), ['backtest']);
  assert.deepEqual(errors, []);
  await context.close();
});

test('menu: Our Picks reaches the picks view when this week has picks', { skip }, async () => {
  const { page, context, errors } = await openPage();
  const picksShown = await page.evaluate(() => !document.querySelector('.seg[data-tab="picks"]').hidden);
  await page.click('.tab[data-tab="glossary"]');
  await page.click('#menu-btn');
  if (!picksShown) {
    assert.equal(await page.locator('[data-menu-go="picks"]').isVisible(), false, 'hidden when there are no picks');
  } else {
    await page.click('[data-menu-go="picks"]');
    assert.ok(await page.locator('#screen-picks').isVisible());
    assert.equal(await page.getAttribute('.seg[data-tab="picks"]', 'aria-current'), 'page');
  }
  assert.deepEqual(errors, []);
  await context.close();
});

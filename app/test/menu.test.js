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
  ['Glossary', 'Expected Value Classroom', 'Sportsbook Simulator', 'Bet Slip', 'My Practice Bets', 'Games', 'Props', 'Parlay Builder', 'Odds Calculator', 'Results', 'Backtest'].forEach((l) => assert.ok(labels.includes(l), l));
  assert.ok(!labels.includes('Lab'), 'Lab stays hidden until it is turned on');
  assert.ok(!labels.includes('My Tickets'), 'renamed to My Practice Bets');
  const practice = await page.$$eval('#menu-nav .menu-list[aria-labelledby="menu-g1"] li:not([hidden]) .menu-label', (els) => els.map((e) => e.textContent));
  assert.deepEqual(practice.slice(0, 2), ['Bet Slip', 'My Practice Bets'], 'Bet Slip and My Practice Bets at the top of Practice');
  assert.ok(await page.locator('.menu-main').isVisible());
  const soon = page.locator('.menu-soon');
  assert.deepEqual(await soon.locator('.menu-label').allTextContents(),
    ['Mythbusters', 'Bankroll Academy', 'Line Movement Academy']);
  const learn = await page.$$eval('#menu-nav .menu-list[aria-labelledby="menu-g0"] button.menu-item .menu-label', (els) => els.map((e) => e.textContent));
  assert.deepEqual(learn, ['Learning Center', 'Glossary', 'Expected Value Classroom', 'Sportsbook Simulator'], 'built areas are real buttons under Learn');
  assert.equal(await page.locator('#menu-nav .menu-list:not(.menu-soon-list) .menu-chip').count(), 0, 'no Soon chip on working items');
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

test('menu: Bet Slip opens the practice slip (empty state, then one leg with a count badge); My Practice Bets opens saved tickets', { skip }, async () => {
  const { page, context, errors } = await openPage();
  await page.click('#menu-btn');
  assert.equal(await page.textContent('[data-menu-go="slip"] .menu-count'), '0');
  assert.match(await page.getAttribute('[data-menu-go="slip"]', 'aria-label'), /^Bet Slip, 0 practice legs$/);
  await page.click('[data-menu-go="slip"]');
  assert.equal(await isOpen(page), false, 'menu closed');
  assert.ok(await page.locator('#sheet-backdrop').isVisible(), 'slip sheet open');
  assert.equal(await page.textContent('#sheet-title'), 'Your practice slip');
  assert.match(await page.textContent('#sheet-body'), /No real bets, no money/);
  assert.equal((await page.textContent('#sheet-body .slip-empty')).trim(), 'Your slip is empty. Tap + on any game to add a practice pick.');
  await page.click('#sheet-close');
  assert.equal(await focusedId(page), 'menu-btn', 'focus back on ≡ after closing the slip');

  await page.click('.tab[data-tab="learn"]');
  await page.click('.seg[data-tab="games"]');
  await page.locator('#screen-games .slip-add.side-add').first().click();
  await page.click('#menu-btn');
  assert.equal(await page.textContent('[data-menu-go="slip"] .menu-count'), '1');
  assert.match(await page.getAttribute('[data-menu-go="slip"]', 'aria-label'), /1 practice leg$/);
  await page.click('[data-menu-go="slip"]');
  assert.equal(await page.locator('#sheet-body .slip-legs .leg').count(), 1);
  await page.click('#sheet-close');

  await page.click('#menu-btn');
  await page.click('[data-menu-go="tickets"]');
  assert.ok(await page.locator('#screen-tickets').isVisible());
  assert.equal(await page.textContent('#tickets-title'), 'My Practice Bets');
  // The Progress segment stays "Tickets": "My Practice Bets" wraps to two lines there at 390px.
  assert.equal(await page.textContent('.seg[data-tab="tickets"]'), 'Tickets');
  assert.deepEqual(errors, []);
  await context.close();
});

test('Games: our practice pick has a 2px lime outline, an OUR PICK tag and says so to screen readers; slip fill stays different', { skip }, async () => {
  const { page, context, errors } = await openPage();
  await page.click('.tab[data-tab="learn"]');
  await page.click('.seg[data-tab="games"]');
  const pick = page.locator('#screen-games .slip-add.side-add.is-pick').first();
  assert.ok(await pick.count(), 'at least one pick button');
  assert.equal(await page.locator('#screen-games .slip-add.side-add.is-pick').count(), await page.locator('#screen-games .side-add .pick-tag').count(), 'one tag per pick');
  assert.equal(await page.locator('#screen-games .slip-add.side-add:not(.is-pick) .pick-tag').count(), 0, 'no tag on other sides');
  assert.match(await pick.getAttribute('aria-label'), /^Our practice pick\. Add .+ to slip$/);
  const st = await pick.evaluate((e) => { const c = getComputedStyle(e), t = getComputedStyle(e.querySelector('.pick-tag'));
    return { w: c.borderTopWidth, col: c.borderTopColor, bg: c.backgroundColor, tag: e.querySelector('.pick-tag').textContent, tt: t.textTransform, tcol: t.color, tbg: t.backgroundColor, tw: t.fontWeight }; });
  assert.equal(st.w, '2px');
  assert.equal(st.col, 'rgb(163, 255, 18)');
  assert.notEqual(st.bg, 'rgb(163, 255, 18)', 'outline only, no lime fill until it is in the slip');
  assert.equal(st.tag, 'Our pick'); assert.equal(st.tt, 'uppercase');
  assert.equal(st.tcol, 'rgb(10, 10, 10)'); assert.equal(st.tbg, 'rgb(163, 255, 18)'); assert.equal(st.tw, '700');
  const other = await page.$eval('#screen-games .slip-add.side-add:not(.is-pick)', (e) => getComputedStyle(e).borderTopColor);
  assert.notEqual(other, 'rgb(163, 255, 18)', 'other sides are not outlined in lime');
  await pick.click();
  const inSlip = await pick.evaluate((e) => ({ bg: getComputedStyle(e).backgroundColor, ring: getComputedStyle(e).outlineColor, tag: getComputedStyle(e.querySelector('.pick-tag')).backgroundColor }));
  assert.equal(inSlip.bg, 'rgb(163, 255, 18)', 'lime fill = in your slip');
  assert.equal(inSlip.tag, 'rgb(10, 10, 10)', 'tag flips to black so it still shows on the fill');
  assert.match(await page.textContent('#screen-games .intro'), /Green outline = our pick/);
  assert.match(await page.textContent('#screen-games .honest'), /outlined in green/);
  assert.doesNotMatch(await page.textContent('#screen-games'), /outlined in white/);
  assert.deepEqual(errors, []);
  await context.close();
});

test('Our Picks: the "Our practice pick" line has a lime left border', { skip }, async () => {
  const { page, context, errors } = await openPage();
  const shown = await page.evaluate(() => !document.querySelector('.seg[data-tab="picks"]').hidden);
  if (shown) {
    await page.click('.tab[data-tab="learn"]');
    await page.click('.seg[data-tab="picks"]');
    const b = await page.$eval('#screen-picks .pick-big.pick-ours', (e) => ({ w: getComputedStyle(e).borderLeftWidth, c: getComputedStyle(e).borderLeftColor, t: e.textContent }));
    assert.equal(b.w, '4px'); assert.equal(b.c, 'rgb(163, 255, 18)'); assert.match(b.t, /^Our practice pick: /);
  }
  assert.deepEqual(errors, []);
  await context.close();
});

test('menu: Expected Value Classroom opens Betting 101 lesson 10; Sportsbook Simulator opens Compare two prices (keyboard, 390px)', { skip }, async () => {
  const { page, context, errors } = await openPage(390);
  // Keyboard only: open the menu, focus the item, press Enter.
  async function goKey(area) {
    await page.focus('#menu-btn');
    await page.keyboard.press('Enter');
    assert.equal(await isOpen(page), true, area + ': menu open');
    await page.focus('[data-menu-go="' + area + '"]');
    await page.keyboard.press('Enter');
    assert.equal(await isOpen(page), false, area + ': menu closed');
  }
  async function current() {
    await page.click('#menu-btn');
    const c = await page.$$eval('[data-menu-go][aria-current="page"]', (els) => els.map((e) => e.getAttribute('data-menu-go')));
    await page.keyboard.press('Escape');
    return c;
  }
  const inView = (sel) => page.$eval(sel, (e) => { const r = e.getBoundingClientRect(); return r.top >= 0 && r.bottom <= window.innerHeight; });

  await goKey('ev-class');
  assert.ok(await page.locator('#screen-start').isVisible());
  assert.equal(await page.getAttribute('.seg[data-tab="start"]', 'aria-current'), 'page');
  assert.equal(await page.textContent('#lesson-title'), 'Expected value');
  assert.equal(await focusedId(page), 'lesson-title', 'focus on the lesson heading');
  assert.ok(await inView('#lesson-title'), 'lesson heading on screen');
  assert.ok(await page.locator('#ev-odds').isVisible(), 'EV calculator is there');
  assert.deepEqual(await current(), ['ev-class']);

  await goKey('compare');
  assert.ok(await page.locator('#screen-calc').isVisible());
  assert.equal(await page.getAttribute('.tab[data-tab="calculators"]', 'aria-current'), 'page');
  assert.equal(await page.textContent('#compare-title'), 'Compare two prices');
  assert.equal(await focusedId(page), 'compare-title', 'focus on the Compare two prices heading');
  assert.ok(await inView('#compare-title'), 'Compare two prices heading on screen');
  assert.ok(await page.locator('#compare-mount').isVisible());
  assert.deepEqual(await current(), ['compare']);
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), 'no sideways scroll');
  assert.deepEqual(errors, []);
  await context.close();
});

test('menu (E26): at 360px, EV Classroom and Sportsbook Simulator work twice in a row, from Progress and from inside another lesson', { skip }, async () => {
  const { page, context, errors } = await openPage(360);
  const go = async (area) => { await page.click('#menu-btn'); await page.click('[data-menu-go="' + area + '"]'); };
  const notCovered = (sel) => page.$eval(sel, (e) => { const r = e.getBoundingClientRect(); const hit = document.elementFromPoint(r.left + 4, r.top + r.height / 2); return (hit === e || e.contains(hit)) && r.bottom <= window.innerHeight; });
  async function ev(tag) {
    assert.equal(await page.textContent('#lesson-title'), 'Expected value', tag);
    assert.equal(await focusedId(page), 'lesson-title', tag + ': focus on heading');
    assert.ok(await notCovered('#lesson-title'), tag + ': heading on screen, not under the top bar');
  }
  async function cmp(tag) {
    assert.ok(await page.locator('#screen-calc').isVisible(), tag);
    assert.equal(await focusedId(page), 'compare-title', tag + ': focus on heading');
    assert.ok(await notCovered('#compare-title'), tag + ': heading on screen, not under the top bar');
  }
  await go('ev-class'); await ev('first');
  await go('ev-class'); await ev('twice');
  await go('compare'); await cmp('first');
  await go('compare'); await cmp('twice');
  await page.click('.tab[data-tab="progress"]'); await go('ev-class'); await ev('from Progress');
  await page.click('.tab[data-tab="progress"]'); await go('compare'); await cmp('from Progress');
  await go('start'); await page.click('[data-lesson-back] >> nth=0');
  await page.click('[data-lesson-open]:not([data-lesson-open="expected-value"]) >> nth=0');
  assert.notEqual(await page.textContent('#lesson-title'), 'Expected value');
  await go('ev-class'); await ev('from another lesson');
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), 'no sideways scroll');
  assert.deepEqual(errors, []);
  await context.close();
});

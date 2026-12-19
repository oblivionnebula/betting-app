// "What this page does" intro at the top of every page, with a Hide / Show intro toggle remembered per page.
// Run: node --test
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const glossary = require('../src/glossary.js');

let playwright = null;
try { playwright = require('playwright'); } catch (e) { playwright = null; }
const skip = playwright ? false : 'playwright not available';
const { FILE_URL } = require('./fixture-app.js'); // frozen data, see fixture-app.js
const { startServer } = require('./serve.js'); // reload test only: file:// reloads lose saves in headless Chromium (T18)
const TPL = fs.readFileSync(path.join(__dirname, '..', 'src', 'index.template.html'), 'utf8');
const PAGES = ['start', 'picks', 'games', 'props', 'news', 'calc', 'glossary', 'results', 'backtest', 'tickets', 'lab'];

function sections() {
  const out = {};
  const re = /<section class="screen" id="screen-([a-z]+)"[\s\S]*?<\/section>/g;
  let m;
  while ((m = re.exec(TPL))) out[m[1]] = m[0];
  return out;
}

test('every page (Learn, Calculators, Glossary, Progress, Lab) has one intro right under its title', () => {
  const s = sections();
  PAGES.forEach((p) => {
    assert.ok(s[p], 'missing section ' + p);
    const intros = s[p].match(/class="page-intro"/g) || [];
    assert.equal(intros.length, 1, p + ' should have exactly one intro');
    assert.match(s[p], /<\/h2>\s*<aside class="page-intro" data-intro="/, p + ': intro should come right after the page title');
    assert.ok(s[p].includes('data-intro="' + p + '"'), p + ': data-intro name');
  });
  // Every screen that is a page in the app has an intro (Practice parlay sits under Calculators' intro;
  // UFC's and Our Slip's one-line intro is their group-head lede, per docs/specs/u1-ufc-tab.md and s1-our-slip.md).
  Object.keys(s).filter((k) => k !== 'practice' && k !== 'ufc' && k !== 'ourslip').forEach((k) => assert.ok(PAGES.includes(k), 'new page without an intro: ' + k));
});

test('intro text: same title, 2-3 short bullets in everyday words, no hype', () => {
  const s = sections();
  PAGES.forEach((p) => {
    assert.match(s[p], /<p class="page-intro-title" [^>]*>What this page does<\/p>/, p);
    const list = /<ul class="page-intro-list"[^>]*>([\s\S]*?)<\/ul>/.exec(s[p])[1];
    const items = list.match(/<li>[\s\S]*?<\/li>/g);
    assert.ok(items.length >= 2 && items.length <= 3, p + ': 2-3 bullets');
    items.forEach((li) => {
      const text = li.replace(/<[^>]+>/g, '').trim();
      assert.ok(text.split(/\s+/).length <= 14, p + ': bullet too long: ' + text);
      assert.doesNotMatch(text, /bet this|\block\b|guarantee|sure thing|can't lose/i, p + ': ' + text);
    });
    (list.match(/data-term="([a-z0-9-]+)"/g) || []).forEach((t) => {
      const key = t.slice(11, -1);
      assert.ok(glossary.TERMS[key], p + ': underlined word without a glossary entry: ' + key);
    });
  });
});

let server;
test.before(async () => { server = await startServer(); });
test.after(async () => { if (server) await server.close(); });

async function openPage(context, url) {
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(url || FILE_URL);
  return { page, errors };
}

test('browser (served on 127.0.0.1): intro shows by default, Hide is remembered per page after reload', { skip }, async () => {
  const browser = await playwright.chromium.launch();
  try {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
    await context.route('**/*', (r) => (server.isOwn(r.request().url()) ? r.continue() : r.abort()));
    await context.addInitScript(() => { try { localStorage.setItem('bl-age-ok', 'yes'); } catch (e) { /* none */ } });
    const { page, errors } = await openPage(context, server.urlFor(FILE_URL));
    await page.click('.seg[data-tab="games"]');
    const games = page.locator('[data-intro="games"]');
    assert.equal(await games.locator('.page-intro-list').isVisible(), true);
    assert.equal(await games.locator('.intro-toggle').innerText(), 'Hide');
    await games.locator('.intro-toggle').click();
    assert.equal(await games.locator('.page-intro-list').isVisible(), false);
    assert.equal(await games.locator('.intro-toggle').innerText(), 'Show intro');
    assert.equal(await games.locator('.intro-toggle').getAttribute('aria-expanded'), 'false');
    assert.equal(await games.locator('.page-intro-title').isVisible(), true, 'title stays so the toggle makes sense');
    const box = await games.locator('.intro-toggle').boundingBox();
    assert.ok(box.height >= 44, 'toggle is a 44px touch target');
    await page.reload();
    await page.click('.seg[data-tab="games"]');
    assert.equal(await page.locator('[data-intro="games"] .page-intro-list').isVisible(), false, 'Hide remembered');
    await page.click('.tab[data-tab="glossary"]');
    assert.equal(await page.locator('[data-intro="glossary"] .page-intro-list').isVisible(), true, 'other pages unaffected');
    await page.click('.tab[data-tab="learn"]');
    await page.click('.seg[data-tab="games"]');
    await page.locator('[data-intro="games"] .intro-toggle').click();
    await page.reload();
    await page.click('.seg[data-tab="games"]');
    assert.equal(await page.locator('[data-intro="games"] .page-intro-list').isVisible(), true, 'Show intro remembered');
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= 390));
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});

test('browser: intros still work when the browser blocks storage', { skip }, async () => {
  const browser = await playwright.chromium.launch();
  try {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
    await context.route('**/*', (r) => (r.request().url().startsWith('file:') ? r.continue() : r.abort()));
    await context.addInitScript(() => {
      Object.defineProperty(window, 'localStorage', { get() { throw new Error('blocked'); } });
    });
    const { page, errors } = await openPage(context);
    await page.click('#age-yes');
    await page.click('.tab[data-tab="calculators"]');
    const calc = page.locator('[data-intro="calc"]');
    assert.equal(await calc.locator('.page-intro-list').isVisible(), true);
    await calc.locator('.intro-toggle').click();
    assert.equal(await calc.locator('.page-intro-list').isVisible(), false);
    assert.equal(await calc.locator('.intro-toggle').innerText(), 'Show intro');
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});

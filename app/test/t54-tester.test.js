// T54 tester checks: extra edge cases beyond app/test/t54-bet-type-words.test.js.
// - double-click (T49 behaviour) on the new Related words, from the Glossary tab and from the Games card headings
// - Space key opens a new related word; related chains walk across all six words
// - Parlay sheet at 320px: neither the page nor the sheet body scrolls sideways
// - the new text renders escaped (apostrophes, minus signs) and has no leftover template markers
// Browser checks are served over http by test/serve.js; every outside request is blocked. Fixture data only. Run: node --test
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const glossary = require('../src/glossary.js');
const render = require('../src/render.js');
const { buildHtml } = require('../build.js');
const { startServer } = require('./serve.js');

let playwright = null;
try { playwright = require('playwright'); } catch (e) { playwright = null; }
const skip = playwright ? false : 'playwright not available';

const T = glossary.TERMS;
const SIX = ['moneyline', 'spread', 'total', 'parlay', 'leg', 'combined-odds'];

test('T54 tester: new text has no template leftovers, double spaces or ASCII-hyphen minus prices', () => {
  SIX.forEach((k) => {
    ['technical', 'misconception'].forEach((f) => {
      const t = T[k][f];
      assert.ok(!/undefined|NaN|\$\{|TODO|  /.test(t), k + '.' + f + ' leftover');
      assert.ok(!/(^|\s)-\d/.test(t), k + '.' + f + ' uses "-" instead of "−" for a minus price');
      assert.ok(/[.)]$/.test(t), k + '.' + f + ' ends with a full stop');
    });
  });
});

test('T54 tester: help sheet escapes the new text (apostrophes) and keeps the related order', () => {
  SIX.forEach((k) => {
    const h = render.renderHelpEntry(k);
    ['technical', 'misconception'].forEach((f) => {
      const t = T[k][f];
      assert.ok(h.includes(t.replace(/'/g, '&#39;')) || h.includes(t), k + '.' + f + ' shown in full');
    });
    const order = T[k].related.map((r) => h.indexOf('data-open-term="' + r + '"'));
    order.forEach((i) => assert.ok(i > 0, k));
    assert.deepEqual(order.slice().sort((a, b) => a - b), order, k + ' related order');
  });
});

let FILE, srv, browser;
async function setup() {
  if (browser) return;
  FILE = path.join(__dirname, '..', '.test-t54t-' + process.pid + '.html');
  fs.writeFileSync(FILE, buildHtml({ dataFile: path.join(__dirname, 'fixtures', 'app-data.json'), ufcDir: path.join(__dirname, 'fixtures', 'ufc') }));
  srv = await startServer();
  browser = await playwright.chromium.launch();
}
test.after(async () => {
  if (browser) await browser.close();
  if (srv) await srv.close();
  if (FILE) { try { fs.unlinkSync(FILE); } catch (e) { /* gone */ } }
});

async function open(width) {
  await setup();
  const ctx = await browser.newContext({ viewport: { width, height: 800 } });
  await ctx.route('**/*', (r) => (srv.isOwn(r.request().url()) ? r.continue() : r.abort()));
  await ctx.addInitScript(() => { try { localStorage.setItem('bl-age-ok', 'yes'); localStorage.setItem('fts-tip-dismissed', '1'); } catch (e) { /* none */ } });
  const p = await ctx.newPage();
  p.errors = [];
  p.on('pageerror', (e) => p.errors.push(String(e)));
  await p.goto(srv.urlFor(FILE));
  return { ctx, p };
}
const title = async (p) => (await p.textContent('#sheet-title')).trim();
const re = (k) => new RegExp('^' + T[k].term.replace(/[()/.]/g, '\\$&') + '$');
const related = (p, k) => p.locator('#sheet-body .gloss-related .word[data-open-term="' + k + '"]');
async function openFromGlossary(p, k) {
  await p.evaluate(() => window.BL.ui.selectTab('glossary'));
  await p.fill('#gloss-search', '');
  await p.locator('.gloss-item[data-open-term="' + k + '"]').click();
  assert.match(await title(p), re(k));
}

for (const width of [320, 1280]) {
  test('T54 tester ' + width + 'px: double-click on the new Related words opens only that word', { skip, timeout: 120000 }, async () => {
    const { ctx, p } = await open(width);
    try {
      // Pairs where the next sheet has a related word at the same spot that would steal a 2nd click.
      const pairs = [['parlay', 'leg'], ['leg', 'parlay'], ['moneyline', 'spread'], ['spread', 'moneyline'],
        ['spread', 'push'], ['total', 'over-under'], ['combined-odds', 'correlation'], ['moneyline', 'break-even'], ['parlay', 'juice']];
      for (const [from, to] of pairs) {
        await openFromGlossary(p, from);
        await related(p, to).dblclick();
        assert.match(await title(p), re(to), from + ' -> dblclick ' + to);
        await p.keyboard.press('Escape');
      }
      // Chain through all six by single clicks: moneyline -> spread -> moneyline; parlay -> leg -> combined-odds -> parlay.
      await openFromGlossary(p, 'moneyline');
      for (const k of ['spread', 'moneyline']) { await related(p, k).click(); assert.match(await title(p), re(k)); }
      await p.keyboard.press('Escape');
      await openFromGlossary(p, 'parlay');
      for (const k of ['leg', 'combined-odds', 'parlay', 'combined-odds', 'leg']) { await related(p, k).click(); assert.match(await title(p), re(k)); }
      // Space opens a related word too.
      await related(p, 'correlation').focus();
      await p.keyboard.press('Space');
      assert.match(await title(p), re('correlation'));
      await p.keyboard.press('Escape');
      assert.deepEqual(p.errors, []);
    } finally { await ctx.close(); }
  });

  test('T54 tester ' + width + 'px: Games card heading -> double-click Push; Parlay sheet fits', { skip, timeout: 120000 }, async () => {
    const { ctx, p } = await open(width);
    try {
      await p.evaluate(() => { window.BL.ui.selectTab('learn'); window.BL.ui.selectTab('games'); window.scrollTo(0, 0); });
      const card = p.locator('#games-list .game-card').filter({ has: p.locator('.term[data-term="total"]') }).first();
      await card.locator('.more-btn').first().click();
      for (const k of ['total', 'spread']) {
        await card.locator('.term[data-term="' + k + '"]').first().click();
        assert.match(await title(p), re(k));
        await related(p, 'push').dblclick();
        assert.match(await title(p), /^Push$/, k + ' -> dblclick Push');
        await p.keyboard.press('Escape');
      }
      await card.locator('.term[data-term="moneyline"]').first().click();
      await related(p, 'spread').click();
      assert.match(await title(p), re('spread'));
      assert.ok((await p.locator('#sheet-body').innerText()).toLowerCase().includes('common mix-up'));
      await p.keyboard.press('Escape');

      await openFromGlossary(p, 'parlay');
      const fit = await p.evaluate(() => {
        const b = document.getElementById('sheet-body');
        return { page: document.documentElement.scrollWidth <= window.innerWidth, body: b.scrollWidth <= b.clientWidth + 1 };
      });
      assert.ok(fit.page, 'page no sideways scroll'); assert.ok(fit.body, 'sheet body no sideways scroll');
      assert.deepEqual(p.errors, []);
    } finally { await ctx.close(); }
  });
}

// T49: a fast double-click (or double tap) on a "Related words" button opens only the word that was tapped. Before the
// fix, the 2nd click landed on whatever word sat in the same spot on the newly opened sheet (Receiving yards ->
// Receptions -> WR). Single click, Enter and Space still open the word.
// Browser checks are served over http by test/serve.js; every outside request is blocked. Fixture data only. Run: node --test
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const glossary = require('../src/glossary.js');
const { buildHtml } = require('../build.js');
const { startServer } = require('./serve.js');

let playwright = null;
try { playwright = require('playwright'); } catch (e) { playwright = null; }
const skip = playwright ? false : 'playwright not available';

const T = glossary.TERMS;

test('T49: the source ignores the 2nd click of a double click on a [data-open-term] button', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'src', 'ui.js'), 'utf8');
  assert.match(src, /if \(t\.matches\('\[data-open-term\]'\)\) \{\s*if \(e\.detail > 1\) return;/);
});

let FILE, srv, browser;
async function setup() {
  if (browser) return;
  FILE = path.join(__dirname, '..', '.test-t49-' + process.pid + '.html');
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
  await p.evaluate(() => window.BL.ui.selectTab('glossary'));
  return { ctx, p };
}

const title = async (p) => (await p.textContent('#sheet-title')).trim();
const re = (k) => new RegExp('^' + T[k].term.replace(/[()/]/g, '\\$&') + '$');
const related = (p, k) => p.locator('#sheet-body .gloss-related .word[data-open-term="' + k + '"]');

async function openFromGlossary(p, k) {
  await p.fill('#gloss-search', '');
  await p.locator('.gloss-item[data-open-term="' + k + '"]').click();
  assert.match(await title(p), re(k));
}

for (const width of [320, 1280]) {
  test('T49 browser ' + width + 'px: double-click on a Related word opens only that word', { skip }, async () => {
    const { ctx, p } = await open(width);
    try {
      // Receiving yards -> double-click Receptions -> stays on Receptions (not WR / TE).
      await openFromGlossary(p, 'receiving-yards');
      await related(p, 'receptions').dblclick();
      assert.match(await title(p), re('receptions'), 'Receiving yards -> Receptions');
      await p.keyboard.press('Escape');

      // Older linked words: Juice -> double-click Hold -> stays on Hold.
      await openFromGlossary(p, 'juice');
      await related(p, 'hold').dblclick();
      assert.match(await title(p), re('hold'), 'Juice -> Hold');
      await p.keyboard.press('Escape');

      // Double-click on a Glossary list word opens that word.
      await p.fill('#gloss-search', '');
      await p.locator('.gloss-item[data-open-term="receiving-yards"]').dblclick();
      assert.match(await title(p), re('receiving-yards'), 'Glossary list double-click');
      await p.keyboard.press('Escape');
      assert.deepEqual(p.errors, []);
    } finally { await ctx.close(); }
  });

  test('T49 browser ' + width + 'px: single click, Enter and Space still open a Related word', { skip }, async () => {
    const { ctx, p } = await open(width);
    try {
      await openFromGlossary(p, 'receiving-yards');
      await related(p, 'receptions').click();
      assert.match(await title(p), re('receptions'), 'single click');
      // Two separate single clicks in a row each navigate (Receptions -> Receiving yards -> Receptions).
      await related(p, 'receiving-yards').click();
      assert.match(await title(p), re('receiving-yards'), 'second single click');

      await related(p, 'wr').focus();
      await p.keyboard.press('Enter');
      assert.match(await title(p), re('wr'), 'Enter');
      await p.keyboard.press('Escape');

      await openFromGlossary(p, 'juice');
      await related(p, 'hold').focus();
      await p.keyboard.press('Space');
      assert.match(await title(p), re('hold'), 'Space');
      await p.keyboard.press('Escape');
      assert.deepEqual(p.errors, []);
    } finally { await ctx.close(); }
  });
}

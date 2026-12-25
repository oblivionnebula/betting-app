// T48: the five player-stat words (passing / rushing / receiving yards, receptions, anytime touchdown) get the E6
// sections "The exact meaning", "Common mix-up" and "Related words" (spec docs/specs/t48-stat-words-what-matters.md).
// Browser checks are served over http by test/serve.js; every outside request is blocked. Fixture data only. Run: node --test
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const glossary = require('../src/glossary.js');
const render = require('../src/render.js');
const odds = require('../src/odds.js');
const plain = require('../src/plain.js');
const S = require('../src/library-search.js');
const { LESSONS } = require('../src/lessons.js');
const { buildHtml } = require('../build.js');
const { startServer } = require('./serve.js');

let playwright = null;
try { playwright = require('playwright'); } catch (e) { playwright = null; }
const skip = playwright ? false : 'playwright not available';

const T = glossary.TERMS;
const FIVE = ['passing-yards', 'rushing-yards', 'receiving-yards', 'receptions', 'anytime-td'];
const NEW_FIELDS = ['technical', 'misconception', 'related'];

test('T48: the five stat words have an exact meaning, a common mix-up and related words', () => {
  FIVE.forEach((k) => {
    assert.ok(typeof T[k].technical === 'string' && T[k].technical.length > 20, k + '.technical');
    assert.ok(typeof T[k].misconception === 'string' && T[k].misconception.length > 20, k + '.misconception');
    assert.ok(Array.isArray(T[k].related) && T[k].related.length >= 2, k + '.related');
  });
});

test('T48: related words are real glossary words, not the word itself, not repeated', () => {
  FIVE.forEach((k) => {
    T[k].related.forEach((r) => {
      assert.ok(T[r], k + ' -> unknown related word ' + r);
      assert.notEqual(r, k, k + ' relates to itself');
    });
    assert.equal(new Set(T[k].related).size, T[k].related.length, k + ' repeats a related word');
  });
  assert.deepEqual(T['receiving-yards'].related, ['receptions', 'wr', 'te']);
});

test('T48: the help sheet shows the three headings and a tappable button per related word', () => {
  FIVE.forEach((k) => {
    const h = render.renderHelpEntry(k);
    assert.match(h, /<h3 class="eyebrow">The exact meaning<\/h3><p class="gloss-technical">/, k);
    assert.match(h, /<h3 class="eyebrow">Common mix-up<\/h3><p class="gloss-mixup">/, k);
    assert.match(h, /<h3 class="eyebrow">Related words<\/h3><ul class="words gloss-related">/, k);
    T[k].related.forEach((r) => assert.ok(h.includes('<button type="button" class="word" data-open-term="' + r + '">'), k + ' -> ' + r));
    assert.ok(h.indexOf('On this screen') < h.indexOf('The exact meaning'), k + ': old sections first');
    assert.ok(h.indexOf('Related words') < h.indexOf('Video explainer coming soon'), k);
  });
});

test('T48: "+200 needs about 33.3%" matches the app\'s own break-even math', () => {
  const pct = odds.formatPct(odds.breakEven(200));
  assert.equal(pct, '33.3%');
  assert.ok(T['anytime-td'].misconception.includes('+200 needs about ' + pct + ' to break even'));
});

test('T48: no promise words in the new text', () => {
  FIVE.forEach((k) => {
    ['technical', 'misconception'].forEach((f) => assert.equal(plain.bannedIn(T[k][f]), null, k + '.' + f));
  });
});

// Acceptance 3: search reads term, aliases and short meaning only, so the new text adds no results.
test('T48: Glossary tab and library search give the same results with or without the new text', () => {
  const stripped = {};
  Object.keys(T).forEach((k) => {
    const copy = Object.assign({}, T[k]);
    if (FIVE.includes(k)) NEW_FIELDS.forEach((f) => delete copy[f]);
    stripped[k] = copy;
  });
  const tab = (terms, q) => Object.keys(terms).filter((k) => (terms[k].term + ' ' + (terms[k].aliases || []).join(' ') + ' ' + terms[k].short).toLowerCase().includes(q));
  ['yards', 'catch', 'touchdown'].forEach((q) => {
    assert.deepEqual(tab(T, q), tab(stripped, q), 'Glossary tab: ' + q);
    const now = S.search(q, { terms: T, findTerm: glossary.findTerm, lessons: LESSONS });
    const before = S.search(q, { terms: stripped, findTerm: glossary.findTerm, lessons: LESSONS });
    assert.deepEqual(now, before, 'library search: ' + q);
  });
});

// ---- Browser: acceptance 1 and 4 at 320 / 390 / 1280 ----
let FILE, srv, browser;
async function setup() {
  if (browser) return;
  FILE = path.join(__dirname, '..', '.test-t48-' + process.pid + '.html');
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

async function noSideScroll(p, width) {
  assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), 'no sideways scroll at ' + width);
}

for (const width of [320, 390, 1280]) {
  test('T48 browser ' + width + 'px: Props card -> Receiving yards sheet -> Receptions; keyboard reaches each related word', { skip }, async () => {
    const { ctx, p } = await open(width);
    try {
      await p.evaluate(() => window.BL.ui.selectTab('props'));
      const card = p.locator('#real-props article.card').filter({ has: p.locator('.term[data-term="receiving-yards"]') }).first();
      await card.locator('.more-btn').click();
      await card.locator('.term[data-term="receiving-yards"]').first().click();
      assert.ok(await p.locator('#sheet-backdrop').isVisible());
      assert.match((await p.textContent('#sheet-title')).trim(), /^Receiving yards$/);
      const body = await p.locator('#sheet-body').innerText();
      assert.match(body, /The exact meaning/i);
      assert.match(body, /Common mix-up/i);
      assert.match(body, /Related words/i);
      const words = p.locator('#sheet-body .gloss-related .word');
      assert.deepEqual((await words.allInnerTexts()).map((s) => s.trim()), T['receiving-yards'].related.map((k) => T[k].term));
      await noSideScroll(p, width);
      await p.locator('#sheet-body .gloss-related .word[data-open-term="receptions"]').click();
      assert.match((await p.textContent('#sheet-title')).trim(), /^Receptions$/);
      await p.keyboard.press('Escape');

      // Glossary tab, keyboard only: each of the five words shows the sections; Tab reaches every related word, Enter opens it.
      await p.evaluate(() => window.BL.ui.selectTab('glossary'));
      for (const k of FIVE) {
        await p.fill('#gloss-search', '');
        await p.locator('.gloss-item[data-open-term="' + k + '"]').focus();
        await p.keyboard.press('Enter');
        assert.match((await p.textContent('#sheet-title')).trim(), new RegExp('^' + T[k].term + '$'));
        const text = await p.locator('#sheet-body').innerText();
        ['The exact meaning', 'Common mix-up', 'Related words'].forEach((hd) => assert.ok(text.toLowerCase().includes(hd.toLowerCase()), k + ': ' + hd));
        await noSideScroll(p, width);
        for (const r of T[k].related) {
          let reached = false;
          for (let i = 0; i < 40 && !reached; i++) {
            await p.keyboard.press('Tab');
            reached = await p.evaluate((key) => { const a = document.activeElement; return !!a && a.matches('#sheet-body .gloss-related .word[data-open-term="' + key + '"]'); }, r);
          }
          assert.ok(reached, k + ': Tab reaches ' + r);
        }
        // Enter on the last related word opens it.
        const last = T[k].related[T[k].related.length - 1];
        await p.keyboard.press('Enter');
        assert.match((await p.textContent('#sheet-title')).trim(), new RegExp('^' + T[last].term.replace(/[()]/g, '\\$&') + '$'), k + ' -> ' + last);
        await p.keyboard.press('Escape');
      }
      assert.deepEqual(p.errors, []);
    } finally { await ctx.close(); }
  });
}

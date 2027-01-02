// T54: the six basic bet words (moneyline, spread, total, parlay, leg, combined odds) get the E6 sections
// "The exact meaning", "Common mix-up" and "Related words" (spec docs/specs/t54-bet-type-words.md).
// Browser checks are served over http by test/serve.js; every outside request is blocked. Fixture data only. Run: node --test
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const glossary = require('../src/glossary.js');
const render = require('../src/render.js');
const odds = require('../src/odds.js');
const parlay = require('../src/parlay.js');
const plain = require('../src/plain.js');
const teams = require('../src/teams.js');
const S = require('../src/library-search.js');
const { LESSONS } = require('../src/lessons.js');
const { buildHtml } = require('../build.js');
const { startServer } = require('./serve.js');

let playwright = null;
try { playwright = require('playwright'); } catch (e) { playwright = null; }
const skip = playwright ? false : 'playwright not available';

const T = glossary.TERMS;
const SIX = ['moneyline', 'spread', 'total', 'parlay', 'leg', 'combined-odds'];
const NEW_FIELDS = ['technical', 'misconception', 'related'];

test('T54: the six bet words have an exact meaning, a common mix-up and related words (within the size limits)', () => {
  SIX.forEach((k) => {
    assert.ok(typeof T[k].technical === 'string' && T[k].technical.length > 20, k + '.technical');
    assert.ok(typeof T[k].misconception === 'string' && T[k].misconception.length > 20, k + '.misconception');
    assert.ok(T[k].technical.length <= 320, k + '.technical is ' + T[k].technical.length + ' chars');
    assert.ok(T[k].misconception.length <= 220, k + '.misconception is ' + T[k].misconception.length + ' chars');
    assert.ok(Array.isArray(T[k].related) && T[k].related.length >= 2, k + '.related');
  });
});

test('T54: related words are real glossary words, not the word itself, not repeated', () => {
  SIX.forEach((k) => {
    T[k].related.forEach((r) => {
      assert.ok(T[r], k + ' -> unknown related word ' + r);
      assert.notEqual(r, k, k + ' relates to itself');
    });
    assert.equal(new Set(T[k].related).size, T[k].related.length, k + ' repeats a related word');
  });
  assert.ok(T.spread.related.includes('push'));
  assert.ok(T.total.related.includes('push'));
});

test('T54: the help sheet shows the three headings in E6 order (after the story, before the video note)', () => {
  SIX.forEach((k) => {
    const h = render.renderHelpEntry(k);
    assert.match(h, /<h3 class="eyebrow">The exact meaning<\/h3><p class="gloss-technical">/, k);
    assert.match(h, /<h3 class="eyebrow">Common mix-up<\/h3><p class="gloss-mixup">/, k);
    assert.match(h, /<h3 class="eyebrow">Related words<\/h3><ul class="words gloss-related">/, k);
    T[k].related.forEach((r) => assert.ok(h.includes('<button type="button" class="word" data-open-term="' + r + '">'), k + ' -> ' + r));
    const story = h.indexOf(render.esc ? render.esc(T[k].story) : T[k].story.replace(/'/g, '&#39;'));
    const exact = h.indexOf('The exact meaning'), mix = h.indexOf('Common mix-up'), rel = h.indexOf('Related words');
    assert.ok(h.indexOf('On this screen') < exact, k + ': old sections first');
    if (story >= 0) assert.ok(story < exact, k + ': story before exact meaning');
    assert.ok(exact < mix && mix < rel, k + ': exact, mix-up, related');
    assert.ok(rel < h.indexOf('Video explainer coming soon'), k + ': related before the video note');
  });
});

test('T54: numbers match the app\'s own odds and parlay math', () => {
  const be300 = odds.formatPct(odds.breakEven(-300));
  assert.equal(be300, '75.0%');
  assert.ok(T.moneyline.misconception.includes('−300 favorite needs ' + be300 + ' to break even'));

  const dec = parlay.toDecimal(-110) * parlay.toDecimal(-110);
  const american = parlay.toAmerican(dec);
  assert.equal(Math.floor(american), 264);
  const be = odds.formatPct(1 / dec);
  assert.equal(be, '27.4%');
  assert.ok(T.parlay.technical.includes('two −110 legs pay about +' + Math.floor(american) + ', which needs ' + be + ' to break even'));

  assert.equal(Math.pow(0.5, 4), 0.0625);
  assert.ok(T.leg.misconception.includes('6.25%'));
  assert.equal(Math.round(1 / Math.pow(0.5, 4)), 16);
  assert.ok(T.leg.misconception.includes('1 ticket in 16'));

  // Spread and total examples: Team A 24, Team B 21.
  assert.ok(21 + 3.5 > 24 && 24 - 21 < 4 && 24 + 21 > 44.5 && 24 + 21 === 45);
  assert.ok(T.spread.technical.includes('21 + 3.5 = 24.5'));
  assert.ok(T.total.technical.includes('a 24–21 final is 45 points'));
  assert.equal(45 + 0, 23 + 22);
});

test('T54: examples are made up (Made-up / Team A / Team B) and name no real team', () => {
  const hasNumbers = /[+−-]\d{3}\b|\d+–\d+|\d+\.5\b|Team [AB]/;
  const realNames = [];
  Object.keys(teams.TEAMS).forEach((code) => {
    const full = teams.TEAMS[code][0];
    realNames.push(full, full.split(' ').slice(-1)[0]);
  });
  SIX.forEach((k) => {
    ['technical', 'misconception'].forEach((f) => {
      const t = T[k][f];
      if (hasNumbers.test(t)) assert.match(t, /made-up|Team [AB]\b/i, k + '.' + f + ' example must say made-up');
      realNames.forEach((n) => assert.ok(!new RegExp('\\b' + n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b', 'i').test(t), k + '.' + f + ' names ' + n));
    });
  });
});

test('T54: no promise words in the new text', () => {
  SIX.forEach((k) => {
    ['technical', 'misconception'].forEach((f) => assert.equal(plain.bannedIn(T[k][f]), null, k + '.' + f));
  });
});

// Acceptance 3: search reads term, aliases and short meaning only, so the new text adds no results.
test('T54: Glossary tab and library search give the same results with or without the new text', () => {
  const stripped = {};
  Object.keys(T).forEach((k) => {
    const copy = Object.assign({}, T[k]);
    if (SIX.includes(k)) NEW_FIELDS.forEach((f) => delete copy[f]);
    stripped[k] = copy;
  });
  const tab = (terms, q) => Object.keys(terms).filter((k) => (terms[k].term + ' ' + (terms[k].aliases || []).join(' ') + ' ' + terms[k].short).toLowerCase().includes(q));
  ['spread', 'parlay', 'odds', 'total'].forEach((q) => {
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
  FILE = path.join(__dirname, '..', '.test-t54-' + process.pid + '.html');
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
  const outside = [];
  await ctx.route('**/*', (r) => (srv.isOwn(r.request().url()) ? r.continue() : (outside.push(r.request().url()), r.abort())));
  await ctx.addInitScript(() => { try { localStorage.setItem('bl-age-ok', 'yes'); localStorage.setItem('fts-tip-dismissed', '1'); } catch (e) { /* none */ } });
  const p = await ctx.newPage();
  p.errors = [];
  p.outside = outside;
  p.on('pageerror', (e) => p.errors.push(String(e)));
  await p.goto(srv.urlFor(FILE));
  return { ctx, p };
}

async function noSideScroll(p, width) {
  assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), 'no sideways scroll at ' + width);
}
const titleRe = (k) => new RegExp('^' + T[k].term.replace(/[()/.]/g, '\\$&') + '$');

for (const width of [320, 390, 1280]) {
  test('T54 browser ' + width + 'px: Learn > Games card -> Spread / Total / Moneyline sheets -> Push; keyboard reaches each related word', { skip, timeout: 120000 }, async () => {
    const { ctx, p } = await open(width);
    try {
      await p.evaluate(() => { window.BL.ui.selectTab('learn'); window.BL.ui.selectTab('games'); window.scrollTo(0, 0); });
      const card = p.locator('#games-list .game-card').filter({ has: p.locator('.term[data-term="spread"]') }).first();
      await card.locator('.more-btn').first().click();
      for (const k of ['spread', 'total', 'moneyline']) {
        await card.locator('.term[data-term="' + k + '"]').first().click();
        assert.ok(await p.locator('#sheet-backdrop').isVisible(), k + ' sheet open');
        assert.match((await p.textContent('#sheet-title')).trim(), titleRe(k));
        const body = await p.locator('#sheet-body').innerText();
        ['The exact meaning', 'Common mix-up', 'Related words'].forEach((hd) => assert.ok(body.toLowerCase().includes(hd.toLowerCase()), k + ': ' + hd));
        const words = p.locator('#sheet-body .gloss-related .word');
        assert.deepEqual((await words.allInnerTexts()).map((s) => s.trim()), T[k].related.map((r) => T[r].term));
        await noSideScroll(p, width);
        if (k !== 'moneyline') {
          await p.locator('#sheet-body .gloss-related .word[data-open-term="push"]').click();
          assert.match((await p.textContent('#sheet-title')).trim(), /^Push$/);
        }
        await p.keyboard.press('Escape');
        assert.ok(!(await p.locator('#sheet-backdrop').isVisible()), k + ' sheet closed');
      }

      // Glossary tab, keyboard only: each of the six words shows the sections; Tab reaches every related word, Enter opens it.
      await p.evaluate(() => window.BL.ui.selectTab('glossary'));
      for (const k of SIX) {
        await p.fill('#gloss-search', '');
        await p.locator('.gloss-item[data-open-term="' + k + '"]').focus();
        await p.keyboard.press('Enter');
        assert.match((await p.textContent('#sheet-title')).trim(), titleRe(k));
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
        const last = T[k].related[T[k].related.length - 1];
        await p.keyboard.press('Enter');
        assert.match((await p.textContent('#sheet-title')).trim(), titleRe(last), k + ' -> ' + last);
        await p.keyboard.press('Escape');
      }
      assert.deepEqual(p.errors, []);
      // All outside requests are blocked; the app's own live-score check (ESPN) is the only one it tries.
      assert.deepEqual(p.outside.filter((u) => !u.startsWith('https://site.api.espn.com/')), [], 'no new outside requests');
    } finally { await ctx.close(); }
  });
}

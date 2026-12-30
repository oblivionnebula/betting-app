// T54b: Over/Under, Odds, Minus odds, Plus odds and Prop get the E6 sections
// "The exact meaning", "Common mix-up" and "Related words" (spec docs/specs/t54b-more-bet-words.md).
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
const teams = require('../src/teams.js');
const S = require('../src/library-search.js');
const { LESSONS } = require('../src/lessons.js');
const { buildHtml } = require('../build.js');
const { startServer } = require('./serve.js');

let playwright = null;
try { playwright = require('playwright'); } catch (e) { playwright = null; }
const skip = playwright ? false : 'playwright not available';

const T = glossary.TERMS;
const FIVE = ['over-under', 'odds', 'minus-odds', 'plus-odds', 'prop'];
const NEW_FIELDS = ['technical', 'misconception', 'related'];
const TEXT_FIELDS = ['technical', 'misconception'];

test('T54b: the five words have an exact meaning, a common mix-up and related words (within the size limits)', () => {
  FIVE.forEach((k) => {
    assert.ok(typeof T[k].technical === 'string' && T[k].technical.length > 20, k + '.technical');
    assert.ok(typeof T[k].misconception === 'string' && T[k].misconception.length > 20, k + '.misconception');
    assert.ok(T[k].technical.length <= 320, k + '.technical is ' + T[k].technical.length + ' chars');
    assert.ok(T[k].misconception.length <= 220, k + '.misconception is ' + T[k].misconception.length + ' chars');
    assert.ok(Array.isArray(T[k].related) && T[k].related.length >= 2, k + '.related');
  });
});

test('T54b: related words are real glossary words, not the word itself, not repeated, never Pass', () => {
  FIVE.forEach((k) => {
    T[k].related.forEach((r) => {
      assert.ok(T[r], k + ' -> unknown related word ' + r);
      assert.notEqual(r, k, k + ' relates to itself');
    });
    assert.equal(new Set(T[k].related).size, T[k].related.length, k + ' repeats a related word');
    assert.ok(!T[k].related.includes('pass'), k + ' must not relate to pass');
  });
  assert.deepEqual(T['over-under'].related, ['line', 'half-point', 'push', 'total', 'prop']);
  assert.deepEqual(T.odds.related, ['minus-odds', 'plus-odds', 'break-even', 'implied-probability', 'payout']);
  assert.deepEqual(T['minus-odds'].related, ['odds', 'plus-odds', 'break-even', 'moneyline']);
  assert.deepEqual(T['plus-odds'].related, ['odds', 'minus-odds', 'break-even', 'payout']);
  assert.deepEqual(T.prop.related, ['over-under', 'line', 'anytime-td', 'hit-rate']);
});

test('T54b: the help sheet shows the three headings in E6 order (after the story and "On this screen", before the video note)', () => {
  FIVE.forEach((k) => {
    const h = render.renderHelpEntry(k);
    assert.match(h, /<h3 class="eyebrow">The exact meaning<\/h3><p class="gloss-technical">/, k);
    assert.match(h, /<h3 class="eyebrow">Common mix-up<\/h3><p class="gloss-mixup">/, k);
    assert.match(h, /<h3 class="eyebrow">Related words<\/h3><ul class="words gloss-related">/, k);
    let last = -1;
    T[k].related.forEach((r) => {
      const at = h.indexOf('<button type="button" class="word" data-open-term="' + r + '">');
      assert.ok(at > last, k + ' -> ' + r + ' in listed order');
      last = at;
    });
    const story = h.indexOf(render.esc ? render.esc(T[k].story) : T[k].story.replace(/'/g, '&#39;'));
    const exact = h.indexOf('The exact meaning'), mix = h.indexOf('Common mix-up'), rel = h.indexOf('Related words');
    assert.ok(h.indexOf('On this screen') < exact, k + ': old sections first');
    if (story >= 0) assert.ok(story < exact, k + ': story before exact meaning');
    assert.ok(exact < mix && mix < rel, k + ': exact, mix-up, related');
    assert.ok(rel < h.indexOf('Video explainer coming soon'), k + ': related before the video note');
  });
});

test('T54b: numbers match the app\'s own odds math', () => {
  const pct = (a) => odds.formatPct(odds.breakEven(a));
  const money = (a, s) => '$' + Math.round(odds.profit(a, s));

  assert.equal(pct(-110), '52.4%');
  assert.equal(pct(120), '45.5%');
  assert.ok(T.odds.technical.includes('−110 needs ' + pct(-110)));
  assert.ok(T.odds.technical.includes('+120 needs ' + pct(120)));
  const both = odds.formatPct(2 * odds.breakEven(-110));
  assert.equal(both, '104.8%');
  assert.ok(T.odds.misconception.includes('needs ' + pct(-110) + ' each, ' + both + ' together'));

  const ou = T['over-under'].misconception;
  assert.equal(pct(-115), '53.5%');
  assert.equal(pct(-105), '51.2%');
  const ouBoth = odds.formatPct(odds.breakEven(-115) + odds.breakEven(-105));
  assert.equal(ouBoth, '104.7%');
  assert.ok(ou.includes('need ' + pct(-115) + ' and ' + pct(-105) + ' to break even: ' + ouBoth + ' together'));
  assert.ok(63 > 62.5 && 62.5 > 62 && T['over-under'].technical.includes('63 is Over, 62 is Under'));

  assert.equal(odds.profit(-125, 50), 40);
  assert.equal(pct(-125), '55.6%');
  assert.ok(T['minus-odds'].technical.includes('$50 at −125 wins ' + money(-125, 50)));
  assert.ok(T['minus-odds'].technical.includes('125 ÷ 225 = ' + pct(-125)));
  assert.equal(pct(-200), '66.7%');
  assert.ok(T['minus-odds'].misconception.includes('−200 needs ' + pct(-200)));
  assert.equal(odds.profit(-200, 200), 100); // one loss of $200 = two wins of $100

  assert.equal(odds.profit(150, 20), 30);
  assert.equal(pct(150), '40.0%');
  assert.ok(T['plus-odds'].technical.includes('$20 at +150 wins ' + money(150, 20)));
  assert.ok(T['plus-odds'].technical.includes('100 ÷ 250 = ' + pct(150)));
  assert.equal(pct(250), '28.6%');
  assert.ok(T['plus-odds'].misconception.includes('+250 needs ' + pct(250)));
});

test('T54b: text hygiene (made-up, no real teams, typographic minus, clean endings)', () => {
  const hasNumbers = /[+−-]\d{3}\b|\d+\.5\b/;
  const realNames = [];
  Object.keys(teams.TEAMS).forEach((code) => {
    const full = teams.TEAMS[code][0];
    realNames.push(full, full.split(' ').slice(-1)[0]);
  });
  FIVE.forEach((k) => {
    TEXT_FIELDS.forEach((f) => {
      const t = T[k][f];
      const where = k + '.' + f;
      if (hasNumbers.test(t)) assert.match(t, /made-up/i, where + ' example must say made-up');
      realNames.forEach((n) => assert.ok(!new RegExp('\\b' + n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b', 'i').test(t), where + ' names ' + n));
      assert.ok(!/(^|[\s(])-\d/.test(t), where + ' uses "-" for a minus price');
      assert.ok(!/undefined|NaN|  /.test(t), where + ' has undefined/NaN/double space');
      assert.match(t, /[.)]$/, where + ' ends with . or )');
    });
  });
});

test('T54b: no promise words in the new text', () => {
  FIVE.forEach((k) => {
    TEXT_FIELDS.forEach((f) => assert.equal(plain.bannedIn(T[k][f]), null, k + '.' + f));
  });
});

// Acceptance 4: search reads term, aliases and short meaning only, so the new text adds no results.
test('T54b: Glossary tab and library search give the same results with or without the new text', () => {
  const stripped = {};
  Object.keys(T).forEach((k) => {
    const copy = Object.assign({}, T[k]);
    if (FIVE.includes(k)) NEW_FIELDS.forEach((f) => delete copy[f]);
    stripped[k] = copy;
  });
  const tab = (terms, q) => Object.keys(terms).filter((k) => (terms[k].term + ' ' + (terms[k].aliases || []).join(' ') + ' ' + terms[k].short).toLowerCase().includes(q));
  ['odds', 'over', 'under', 'prop', 'minus'].forEach((q) => {
    assert.deepEqual(tab(T, q), tab(stripped, q), 'Glossary tab: ' + q);
    const now = S.search(q, { terms: T, findTerm: glossary.findTerm, lessons: LESSONS });
    const before = S.search(q, { terms: stripped, findTerm: glossary.findTerm, lessons: LESSONS });
    assert.deepEqual(now, before, 'library search: ' + q);
  });
});

test('T54b: Break-even, Hit rate and Pass stay untouched (no new sections)', () => {
  ['break-even', 'hit-rate', 'pass'].forEach((k) => {
    NEW_FIELDS.forEach((f) => assert.ok(!(f in T[k]), k + ' must not have ' + f));
  });
});

// ---- Browser: acceptance 1, 2 and 5 at 320 / 390 / 1280 ----
let FILE, srv, browser;
async function setup() {
  if (browser) return;
  FILE = path.join(__dirname, '..', '.test-t54b-' + process.pid + '.html');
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

async function sheetHasSections(p, k, width) {
  assert.ok(await p.locator('#sheet-backdrop').isVisible(), k + ' sheet open');
  assert.match((await p.textContent('#sheet-title')).trim(), titleRe(k));
  const body = (await p.locator('#sheet-body').innerText()).toLowerCase();
  ['The exact meaning', 'Common mix-up', 'Related words'].forEach((hd) => assert.ok(body.includes(hd.toLowerCase()), k + ': ' + hd));
  const words = p.locator('#sheet-body .gloss-related .word');
  assert.deepEqual((await words.allInnerTexts()).map((s) => s.trim()), T[k].related.map((r) => T[r].term));
  await noSideScroll(p, width);
}

for (const width of [320, 390, 1280]) {
  test('T54b browser ' + width + 'px: Start here odds -> Minus odds; Best Props Props -> Over/Under; keyboard reaches each related word', { skip, timeout: 120000 }, async () => {
    const { ctx, p } = await open(width);
    try {
      // Acceptance 1: Learn > Start here intro "odds" -> Minus odds.
      await p.evaluate(() => { window.BL.ui.selectTab('learn'); window.BL.ui.selectTab('start'); window.scrollTo(0, 0); });
      await p.locator('#intro-start-list .term[data-term="odds"]').click();
      await sheetHasSections(p, 'odds', width);
      await p.locator('#sheet-body .gloss-related .word[data-open-term="minus-odds"]').click();
      await sheetHasSections(p, 'minus-odds', width);
      await p.keyboard.press('Escape');
      assert.ok(!(await p.locator('#sheet-backdrop').isVisible()), 'sheet closed');

      // Acceptance 2: Best Props intro "Props" -> Over/Under.
      await p.evaluate(() => { window.BL.ui.selectTab('learn'); window.BL.ui.selectTab('props'); window.scrollTo(0, 0); });
      await p.locator('#intro-props-list .term[data-term="prop"]').click();
      await sheetHasSections(p, 'prop', width);
      await p.locator('#sheet-body .gloss-related .word[data-open-term="over-under"]').click();
      await sheetHasSections(p, 'over-under', width);
      await p.keyboard.press('Escape');

      // Acceptance 3 and 5: Glossary tab, keyboard only: each word shows the sections; Tab reaches every related word, Enter opens it.
      await p.evaluate(() => window.BL.ui.selectTab('glossary'));
      for (const k of FIVE) {
        await p.fill('#gloss-search', '');
        await p.locator('.gloss-item[data-open-term="' + k + '"]').focus();
        await p.keyboard.press('Enter');
        await sheetHasSections(p, k, width);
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

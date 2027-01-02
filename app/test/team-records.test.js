// G1 "How they're doing" (Nebula, 2026-12-06): team records, division place, points a game, last 5 and last meetings on the
// face of every Games card and Our Picks card. Data from scripts/pick_reasons.py (games.csv); drawn by games.formHtml.
// Exact words use frozen inputs (fixtures/g1-games.json, games.csv through Nov 30) so a data refresh doesn't move them.
// Run: node --test
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const games = require('../src/games.js');
const picks = require('../src/picks.js');
const glossary = require('../src/glossary.js');

const FIX = require('./fixtures/g1-games.json');
const DATA_FILE = path.join(__dirname, '..', 'samples', 'app-data.json');
const byId = (id) => JSON.parse(JSON.stringify(FIX.upcoming.find((g) => g.id === id)));
const BEFORE = Date.parse('2026-12-02T12:00:00Z');
const text = (html) => html.replace(/<caption[\s\S]*?<\/caption>/g, '').replace(/<[^>]+>/g, ' ').replace(/&#39;/g, '\'').replace(/\s+/g, ' ').trim();

test('Lions @ Falcons: the exact panel words (records, splits, division place, points, last 5, last meetings)', () => {
  const html = games.formHtml(byId('2026_13_DET_ATL'), FIX, BEFORE);
  const t = text(html);
  assert.match(t, /^How they're doing Records through Mon Nov 30 · from free NFL results \(nflverse\), regular season only\. /);
  assert.match(html, /<caption class="visually-hidden">Season numbers for the Lions and the Falcons<\/caption>/);
  assert.match(t, /Record 8–3 Home 5–1 · Away 2–2 · Neutral site 1–0 3–8 Home 1–4 · Away 2–3 · Neutral site 0–1 /);
  assert.match(t, /Division place 2nd of 4, tied NFC North 2nd of 4, tied NFC South /);
  assert.match(t, /Points a game 29\.4 scored 23\.5 allowed 19\.5 scored 26\.0 allowed /);
  assert.match(t, /Last 5 games · newest first Lions L 35–39 vs Bears W 31–21 vs Buccaneers W 35–10 vs Patriots \(neutral site\) W 19–9 at Dolphins W 19–15 vs Vikings /);
  assert.match(t, /Falcons L 14–28 at Vikings L 13–35 vs Chiefs L 17–34 vs Bengals \(neutral site\) L 0–16 at Buccaneers W 29–20 vs 49ers /);
  assert.match(t, /Last meetings Sep 24, 2023 · Lions 20, Falcons 6 · in Detroit Dec 26, 2021 · Falcons 20, Lions 16 · in Atlanta Oct 25, 2020 · Lions 23, Falcons 22 · in Atlanta Lions won 2 of the last 3\. Old games had different players, so they say little about this one\.$/);
  // Color is never the only signal: the letter is always written, and each chip carries its result class.
  assert.equal((html.match(/class="form-chip is-W num">W /g) || []).length, 5);
  assert.equal((html.match(/class="form-chip is-L num">L /g) || []).length, 5);
});

test('Jaguars @ Bears: untied places, no neutral games for the Bears, a neutral-site meeting', () => {
  const t = text(games.formHtml(byId('2026_13_JAX_CHI'), FIX, BEFORE));
  assert.match(t, /Record 8–3 Home 4–0 · Away 3–2 · Neutral site 1–1 9–2 Home 5–1 · Away 4–1 Division place/);
  assert.match(t, /Division place 1st of 4 AFC South 1st of 4 NFC North /);
  assert.match(t, /Points a game 29\.5 scored 17\.0 allowed 27\.4 scored 21\.1 allowed /);
  assert.match(t, /Oct 13, 2024 · Bears 35, Jaguars 16 · at Tottenham Stadium \(neutral site\) Dec 27, 2020 · Bears 41, Jaguars 17 · in Jacksonville Oct 16, 2016 · Jaguars 17, Bears 16 · in Chicago Bears won 2 of the last 3\./);
});

test('row heads and section heads are glossary buttons; the 6 new words exist with the spec\'s short lines', () => {
  const html = games.formHtml(byId('2026_13_DET_ATL'), FIX, BEFORE);
  ['record', 'division-place', 'points-per-game'].forEach((k) => assert.match(html, new RegExp('<th scope="row"><button type="button" class="term" data-term="' + k + '">')));
  ['last-5', 'head-to-head'].forEach((k) => assert.match(html, new RegExp('<h4><button type="button" class="term" data-term="' + k + '">')));
  assert.equal((html.match(/<button/g) || []).length, 5, 'only the term buttons: chips and meetings are not buttons');
  const SHORT = {
    record: 'Wins–losses this season (ties added at the end, like 6–4–1).',
    'division-place': 'Where the team sits among the 4 teams in its group, by record only. Equal records show as tied.',
    'points-per-game': 'Average points the team scored, and let the other team score, per game.',
    'last-5': 'Their 5 most recent games: W = won, L = lost, then the score.',
    'head-to-head': 'The last times these two teams played each other.',
    'neutral-site': 'Played somewhere that\'s neither team\'s home, like London.' };
  Object.keys(SHORT).forEach((k) => {
    assert.equal(glossary.TERMS[k].short, SHORT[k], k);
    ['story', 'screen', 'rule'].forEach((f) => assert.doesNotMatch(glossary.TERMS[k][f], /\block\b|sure thing|guarantee|will win/i, k + '.' + f));
  });
  assert.equal(glossary.findTerm('what is a division place?'), 'division-place');
  assert.equal(glossary.findTerm('head to head'), 'head-to-head');
  assert.equal(glossary.findTerm('what is a neutral site'), 'neutral-site');
});

test('states: no form = no panel; one team with no games; no meetings; ties and splits; old file without recordsThrough', () => {
  const g = byId('2026_13_DET_ATL');
  assert.equal(games.formHtml(Object.assign({}, g, { form: undefined }), FIX, BEFORE), '');
  const none = byId('2026_13_DET_ATL'); none.form.home = null; none.form.meetings = [];
  const t = text(games.formHtml(none, FIX, BEFORE));
  assert.match(t, /Record 8–3 .* No games yet this season\. Division place/);
  assert.match(t, /Falcons No games yet this season\./);
  assert.match(t, /Last meetings No meetings in our data \(since 1999\)\.$/);
  assert.match(text(games.formHtml(g, {}, BEFORE)), /^How they're doing from free NFL results/, 'no recordsThrough: the source line still shows');
  const m = (aw, as, hm, hs, extra) => Object.assign({ date: '2020-01-05', away: aw, home: hm, awayScore: as, homeScore: hs, neutral: false, city: 'Detroit', playoff: false }, extra);
  const name = (c) => ({ DET: 'Lions', ATL: 'Falcons' }[c]);
  assert.equal(games.meetingText(m('ATL', 20, 'DET', 20), name), 'Jan 5, 2020 · Lions 20, Falcons 20 (tie) · in Detroit');
  assert.equal(games.meetingText(m('ATL', 27, 'DET', 20, { playoff: true }), name), 'Jan 5, 2020 · Falcons 27, Lions 20 · in Detroit · Playoffs');
  assert.equal(games.meetingSummary([m('ATL', 27, 'DET', 20), m('ATL', 10, 'DET', 20)], 'DET', 'Lions', 'Falcons'), 'Split 1–1.');
  assert.equal(games.meetingSummary([m('ATL', 20, 'DET', 20)], 'DET', 'Lions', 'Falcons'), 'The last meeting was a tie.');
  assert.equal(games.meetingSummary([m('ATL', 2, 'DET', 20)], 'DET', 'Lions', 'Falcons'), 'Lions won the only meeting in our data.');
  assert.equal(games.dateWords('2026-11-30'), 'Mon Nov 30');
  assert.equal(games.dateWords('2023-09-24', true), 'Sep 24, 2023');
});

test('stale: a team\'s game that kicked off and isn\'t in the records yet gets a rose line; this card\'s own game doesn\'t', () => {
  const kcla = byId('2026_13_KC_LA');
  const later = Object.assign(byId('2026_13_KC_LA'), { id: '2026_14_X', date: '2026-12-13', kickoff: '2026-12-13T21:00:00Z' });
  const data = { recordsThrough: FIX.recordsThrough, upcoming: [kcla, later] };
  const after = Date.parse('2026-12-05T12:00:00Z');
  const h = games.formHtml(later, data, after);
  assert.match(h, /<p class="small miss form-stale">Chiefs: Doesn&#39;t include their game on Thu Dec 3 yet\.<\/p>/);
  assert.match(h, /Rams: Doesn&#39;t include their game on Thu Dec 3 yet\./);
  assert.match(h, /Records through Mon Nov 30/, 'the date line stays');
  assert.doesNotMatch(games.formHtml(later, data, BEFORE), /form-stale/, 'before kickoff: nothing missing');
  assert.doesNotMatch(games.formHtml(kcla, data, after), /form-stale/, 'its own game is the one being shown');
});

test('the panel sits on the card face after the question rows, before Show me more (Games, Our Picks, Most likely)', () => {
  const g = byId('2026_13_DET_ATL');
  const face = (html) => html.split('class="more-btn"')[0];
  const card = games.gameCard(g, FIX, BEFORE);
  assert.ok(face(card).indexOf('form-panel') > face(card).lastIndexOf('plain-row'), 'Games: after the question rows');
  const ml = picks.likelyCardHtml({ g, side: 'AWAY', bucket: { winPct: 70, per100: -2 } }, FIX, BEFORE);
  assert.match(face(ml), /form-panel/, 'Most likely: on the face');
  assert.equal(typeof picks.last5Html, 'undefined', 'the old Show me more last-5 block is gone');
});

let playwright = null;
try { playwright = require('playwright'); } catch (e) { playwright = null; }

test('browser 320 and 390px on the real sample data: every Games card has the panel, fits, 44px term buttons, tab order', { skip: playwright ? false : 'playwright not available' }, async () => {
  const { buildHtml } = require('../build.js');
  const { pathToFileURL } = require('url');
  const data = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
  const file = path.join(__dirname, '..', '.test-g1-' + process.pid + '.html');
  fs.writeFileSync(file, buildHtml({ dataFile: DATA_FILE }));
  const browser = await playwright.chromium.launch();
  try {
    for (const width of [320, 390]) {
      const context = await browser.newContext({ viewport: { width, height: 800 }, hasTouch: true, isMobile: true });
      await context.route('**/*', (r) => (r.request().url().startsWith('file:') ? r.continue() : r.abort()));
      await context.clock.setFixedTime(new Date('2026-12-02T12:00:00Z'));
      await context.addInitScript(() => localStorage.setItem('bl-age-ok', 'yes'));
      const page = await context.newPage();
      const errors = [];
      page.on('pageerror', (e) => errors.push(String(e)));
      await page.goto(pathToFileURL(file).href);
      await page.click('.seg[data-tab="games"]');
      const cards = page.locator('.game-card');
      assert.equal(await cards.count(), data.upcoming.length);
      assert.equal(await page.locator('.game-card > .form-panel').count(), data.upcoming.length, width + ': a panel on every card face');
      const first = cards.first().locator('.form-panel');
      assert.ok(await first.isVisible(), 'visible without tapping');
      for (const b of await first.locator('th[scope="row"] .term, h4 .term').all()) {
        assert.ok((await b.boundingBox()).height >= 44, width + ': term button 44px tall');
      }
      const rec = await first.locator('.form-rec').first().evaluate((e) => getComputedStyle(e).fontWeight);
      assert.equal(rec, '800');
      const lossColor = await page.locator('.form-chip.is-L').first().evaluate((e) => getComputedStyle(e).color);
      assert.equal(lossColor, 'rgb(244, 63, 94)');
      const winColor = await page.locator('.form-chip.is-W').first().evaluate((e) => getComputedStyle(e).color);
      assert.equal(winColor, 'rgb(16, 185, 129)');
      // Tab order inside the panel: only the five term buttons, top to bottom.
      const keys = await first.evaluate((p) => Array.from(p.querySelectorAll('button, a, [tabindex]')).map((b) => b.getAttribute('data-term')));
      assert.deepEqual(keys, ['record', 'division-place', 'points-per-game', 'last-5', 'head-to-head']);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth), false, width + ': no sideways scroll');
      assert.doesNotMatch(await first.innerText(), /\block\b|sure thing|guarantee|will win|power ranking/i);
      assert.deepEqual(errors, []);
      await context.close();
    }
  } finally {
    await browser.close();
    try { fs.unlinkSync(file); } catch (e) { /* gone */ }
  }
});

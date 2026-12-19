// Tess's checks for T33 (Games finals) and T34 (320px fit, glossary lines, 0-bet rules). Made-up tickets only.
// The build-level week checks are in scripts/test_recent_finals_tess.py. Run: node --test app/test/t33-t34-tester.test.js
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');
const games = require('../src/games.js');
const results = require('../src/results.js');
const slip = require('../src/slip.js');
const { TERMS } = require('../src/glossary.js');
const { LESSONS } = require('../src/lessons.js');

let playwright = null;
try { playwright = require('playwright'); } catch (e) { playwright = null; }
const skip = playwright ? false : 'playwright not available';
const ROOT = path.join(__dirname, '..', '..');
const DATA = JSON.parse(fs.readFileSync(path.join(ROOT, 'app', 'samples', 'app-data.json'), 'utf8'));
const REAL_URL = pathToFileURL(path.join(ROOT, 'app', 'index.html')).href; // the file Nebula opens
const copy = (o) => JSON.parse(JSON.stringify(o));

async function open(width, hash, init, arg) {
  const browser = await playwright.chromium.launch();
  const context = await browser.newContext({ viewport: { width, height: 844 } });
  await context.route('**/*', (r) => (r.request().url().startsWith('file:') ? r.continue() : r.abort()));
  await context.addInitScript(() => { try { localStorage.setItem('bl-age-ok', 'yes'); } catch (e) { /* none */ } });
  if (init) await context.addInitScript(init, arg);
  const page = await context.newPage(), errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(REAL_URL + (hash || ''));
  await page.evaluate(() => document.fonts.ready);
  return { browser, page, errors };
}

test('T33: shown finals match games.csv, score for score, with the whole week there', () => {
  const lines = fs.readFileSync(path.join(ROOT, 'data', 'nflverse', 'games.csv'), 'utf8').trim().split(/\r?\n/).map((l) => l.split(','));
  const col = (n) => lines[0].indexOf(n), last = games.lastFullWeek(DATA);
  const want = lines.filter((r) => r[col('season')] === '2026' && Number(r[col('week')]) === last.week)
    .map((r) => [r[col('game_id')], r[col('away_score')], r[col('home_score')]].join(' ')).sort();
  assert.deepEqual(last.games.map((g) => [g.id, g.final.away, g.final.home].join(' ')).sort(), want);
  const html = games.renderGames(DATA).split('class="finals"')[1];
  const text = html.split('<li>').slice(1).map((x) => [...x.matchAll(/<span class="num">(\d+)<\/span>/g)].map((m) => m[1]).join('-')).sort();
  assert.deepEqual(text, want.map((w) => w.split(' ').slice(1).join('-')).sort());
});

test('T33: a saved ticket on a game the screen no longer shows still settles', () => {
  const g = DATA.lastweek[0], week = games.lastFullWeek(DATA).week, shownIds = games.lastFullWeek(DATA).games.map((x) => x.id);
  const find = (id) => { const x = DATA.lastweek.find((y) => y.id === id); return x ? x.final : null; };
  const leg = (side) => ({ label: side, market: 'moneyline', side, line: null, odds: -110, gameId: g.id, game: g.away + ' @ ' + g.home, kickoff: g.kickoff });
  const homeWon = g.final.home > g.final.away;
  const grade = (side) => slip.gradeTicket(slip.makeTicket([leg(side)], 'singles', '10', new Date(g.kickoff)).ticket, find).status;
  assert.equal(grade('HOME'), homeWon ? 'won' : 'lost');
  assert.equal(grade('AWAY'), homeWon ? 'lost' : 'won');
  assert.ok(g.week === week || !shownIds.includes(g.id));
});

test('T33: empty, missing and odd lists never crash or leak NaN/undefined', () => {
  [[], undefined, null].forEach((lastweek) => {
    const h = games.renderGames(Object.assign({}, DATA, { lastweek, upcoming: [] }));
    assert.match(h, /Scores show here once every game of a week is over\./);
    assert.doesNotMatch(h, /NaN|undefined/);
  });
  const g = DATA.lastweek[0], zero = Object.assign({}, g, { final: { away: 0, home: 0 } }), none = Object.assign({}, g, { id: 'x', final: undefined });
  const h = games.renderGames(Object.assign({}, DATA, { lastweek: [zero, none], lastFullWeek: g.week, upcoming: [] }));
  assert.equal(h.split('class="finals"')[1].split('<li>').length - 1, 1, 'a 0-0 final shows; a game with no score does not');
});

test('T34: glossary lines are true: lessons, card, screen place, no closing line saved on a bet', () => {
  assert.match(LESSONS[10].title, /CLV/);
  const r = results.renderResults(DATA);
  assert.match(r, /Game lines: week \d+/);
  assert.match(r, /closing lines/);
  assert.match(r, /at \$100 a bet/);
  assert.match(results.renderBacktests(DATA), /including ones that failed/);
  const tpl = fs.readFileSync(path.join(__dirname, '..', 'src', 'index.template.html'), 'utf8');
  assert.match(tpl, /aria-label="Progress">[^\n]*data-tab="backtest"/);
  const t = slip.makeTicket([{ label: 'A', market: 'moneyline', side: 'HOME', odds: -110 }], 'singles', '10', new Date()).ticket;
  assert.ok(!/clos/i.test(Object.keys(t).concat(Object.keys(t.legs[0])).join()));
  ['unit', 'backtest', 'closing-line'].forEach((k) => assert.ok(TERMS[k].screen));
});

const ZERO = Object.assign({}, DATA.backtests[0], { name: 'New rule', bets: 0, won: 0, lost: 0 });
test('T34: a rule with 0 bets shows a dash in the Lab, with and without a needed %', () => {
  [53.5, null].forEach((needed) => {
    const h = results.renderLab(Object.assign(copy(DATA), { backtests: [Object.assign({}, ZERO, { needed })] }));
    assert.doesNotMatch(h, /NaN|undefined/);
    assert.match(h, /0–0<\/td><td class="num">—</);
  });
});

test('T34: a rule with 0 bets never shows NaN on the Backtest screen, and its win % is a dash', () => {
  const h = results.renderBacktests(Object.assign(copy(DATA), { backtests: [ZERO] })).split('New rule')[1];
  assert.doesNotMatch(h, /NaN/);
  assert.match(h, /<span class="num big">—<\/span><span class="small">won<\/span>/);
});

test('T33 browser: week 13 ticket settles in Tickets though Games no longer lists the game; double-tap is harmless', { skip }, async () => {
  const g = DATA.lastweek[0], homeWon = g.final.home > g.final.away;
  const t = slip.makeTicket([{ label: g.homeName + ' to win', market: 'moneyline', side: 'HOME', odds: -110, gameId: g.id, game: g.away + ' @ ' + g.home, kickoff: g.kickoff }], 'singles', '10', new Date(g.kickoff)).ticket;
  const store = {}; slip.saveTickets({ setItem: (k, v) => { store[k] = v; }, getItem: (k) => store[k] || null, removeItem: () => {} }, [t]);
  const { browser, page, errors } = await open(390, '', (s) => { Object.keys(s).forEach((k) => localStorage.setItem(k, s[k])); }, store);
  try {
    await page.evaluate(() => { const p = document.querySelector('.tab[data-tab="progress"]'), s = document.querySelector('.seg[data-tab="tickets"]'); p.click(); s.click(); s.click(); });
    const cards = await page.evaluate(() => [...document.querySelectorAll('#tickets-body .my-ticket .card-top .chip')].map((e) => e.className));
    assert.deepEqual(cards, ['chip st-' + (homeWon ? 'won' : 'lost')]);
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});

[320, 359, 360, 390, 1280].forEach((width) => {
  test('T34 browser at ' + width + 'px: real data, no sideways scroll on any tab, header taps 44px+ and never overlapping', { skip }, async () => {
    const { browser, page, errors } = await open(width, '#lab');
    try {
      const bad = await page.evaluate(() => {
        const out = [], box = (e) => e.getBoundingClientRect();
        const taps = [document.querySelector('.topbar .brand-link'), ...document.querySelectorAll('.fabs .fab')].map(box);
        taps.forEach((r) => { if (r.width < 44 || r.height < 44) out.push('small tap ' + r.width + 'x' + r.height); });
        taps.slice(1).forEach((r) => { if (r.left < taps[0].right && r.right > taps[0].left) out.push('button covers the brand link'); });
        [...new Set([...document.querySelectorAll('[data-tab]')].map((e) => e.dataset.tab))].forEach((t) => {
          const b = document.querySelector('.tab[data-tab="' + t + '"]') || document.querySelector('.seg[data-tab="' + t + '"]');
          if (!b) return; b.click();
          if (document.documentElement.scrollWidth > innerWidth) out.push(t + ' scrolls sideways');
          document.querySelectorAll('.bt-stats > div, .lab-table td').forEach((e) => { if (e.clientWidth && e.scrollWidth > e.clientWidth + 1) out.push(t + ' spills: ' + e.textContent); });
          document.querySelectorAll('.lab-table').forEach((e) => {
            const c = e.closest('.card'); if (box(e).width && box(e).right > box(c).right - parseFloat(getComputedStyle(c).paddingRight)) out.push(t + ' table past the card padding');
          });
        });
        return out;
      });
      assert.deepEqual(bad, []);
      assert.deepEqual(errors, []);
    } finally { await browser.close(); }
  });
});

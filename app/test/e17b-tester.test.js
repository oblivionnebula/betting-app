// Tess's checks for E17b (Backtest / Live paper pick labels) and the late fixes around it, on top of record-labels.test.js.
// Numbers on the cards are rebuilt from the data, so a label change can't move a record. Odd data, real browser at
// 320, 390 and 1280 px, keyboard, and the Games day headings (R2 fix) on today's data. Run: node --test
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const results = require('../src/results.js');
const games = require('../src/games.js');
const { LESSONS } = require('../src/lessons.js');
const { DATA_FILE, FILE_URL } = require('./fixture-app.js'); // frozen data, see fixture-app.js

let playwright = null;
try { playwright = require('playwright'); } catch (e) { playwright = null; }
const skip = playwright ? false : 'playwright not available';
const LIVE_FILE = path.join(__dirname, '..', 'samples', 'app-data.json'); // today's data, refreshed weekly
const load = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const SETS = [['frozen data', DATA_FILE], ['today\'s data', LIVE_FILE]];
const cards = (h) => h.match(/<article class="card[\s\S]*?<\/article>/g) || [];
const kinds = (h) => (h.match(/data-kind="[a-z]+"/g) || []).map((m) => m.slice(11, -1));
const text = (h) => h.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').replace(/ ([.,:])/g, '$1');

SETS.forEach(([name, file]) => {
  test('Tess E17b: every record still shows its own numbers and verdict next to its label (' + name + ')', () => {
    const d = load(file), R = d.results, g = R.gamelines_lastweek;
    const r = cards(results.renderResults(d));
    assert.equal(r.length, R.forward.length + R.lookback.length + (g && g.week ? 1 : 0));
    R.forward.forEach((p, i) => {
      assert.deepEqual(kinds(r[i]), ['paper']);
      [p.player, String(p.line), 'Grade ' + p.grade + ' · ' + p.score + '/100', p.result || 'Waiting for the final'].forEach((s) => assert.ok(text(r[i]).includes(s), s));
    });
    R.lookback.forEach((p, i) => {
      const c = r[R.forward.length + i];
      assert.deepEqual(kinds(c), ['backtest']);
      [p.player, String(p.line), p.result, 'actual ' + p.actual + ' yards'].forEach((s) => assert.ok(text(c).includes(s), s));
    });
    const won = R.lookback.filter((x) => x.result === 'Won').length;
    assert.ok(text(results.renderResults(d)).includes('Record: ' + won + '–' + (R.lookback.length - won) + '.'));
    if (g && g.week) [g.spread, g.total, g.moneyline, '$' + Math.abs(g.pnl)].forEach((s) => assert.ok(text(r[r.length - 1]).includes(s), s));

    const b = cards(results.renderBacktests(d)), lab = text(results.renderLab(d));
    d.mostLikely.buckets.forEach((x) => assert.ok(text(b[0]).includes(x.winPct.toFixed(1) + '%')));
    d.backtests.forEach((x, i) => {
      const pct = (x.won / (x.won + x.lost) * 100).toFixed(1) + '%', need = x.needed ? x.needed + '%' : '—';
      const want = x.won + '–' + x.lost + ' won–lost ' + pct + ' won ' + need + ' needed';
      assert.ok(text(b[i + 1]).includes(want), want);
      assert.ok(text(b[i + 1]).includes(x.verdict), x.verdict);
      assert.ok(lab.includes(x.won + '–' + x.lost + ' ' + pct + ' ' + need), x.name + ' in the Lab');
    });
    assert.ok(lab.includes(d.lab.best.won + '–' + d.lab.best.lost + ' = ' + d.lab.best.pct + '%'));
  });
});

test('Tess E17b: the Lab\'s to-do list names dates, not "today", which goes stale', () => {
  const next = load(LIVE_FILE).lab.next;
  assert.ok(next.length);
  assert.doesNotMatch(next.join(' '), /\b(today|tonight|this week|yesterday)\b/i);
});

test('Tess E17b: missing pieces never leave a stray label or a broken number', () => {
  const tries = {
    'no locked picks': (d) => { d.results.forward = []; }, 'no look-back': (d) => { d.results.lookback = []; },
    'no graded week': (d) => { d.results.gamelines_lastweek = null; }, 'graded week key missing': (d) => { delete d.results.gamelines_lastweek; },
    'no records at all': (d) => { d.results = { forward: [], lookback: [] }; d.backtests = []; d.mostLikely = null; },
    'huge record': (d) => { d.backtests[0].won = 1e9; d.backtests[0].lost = 1; },
    'even week': (d) => { d.results.gamelines_lastweek = { season: 2026, week: 9, pnl: 0, spread: '0–0', total: '1–1', moneyline: '0–0' }; },
  };
  Object.keys(tries).forEach((k) => {
    const d = load(DATA_FILE); tries[k](d);
    const r = results.renderResults(d), b = results.renderBacktests(d), g = d.results.gamelines_lastweek;
    assert.equal(kinds(r).length, d.results.forward.length + d.results.lookback.length + (g && g.week ? 1 : 0), k);
    assert.equal(kinds(r).filter((x) => x === 'paper').length, d.results.forward.length, k);
    assert.equal(kinds(b).length, d.backtests.length + (d.mostLikely ? 1 : 0), k);
    [r, b].forEach((h) => { assert.equal(kinds(h).length, cards(h).length, k); assert.doesNotMatch(h, /undefined|NaN|null/, k); });
  });
  const d = load(DATA_FILE); d.lab = null;
  assert.equal(results.renderLab(d), '');
});

test('Tess E17b: late wording fixes in lesson 21 and the Betting 101 intro stay true', () => {
  const lines = LESSONS[20].example.lines;
  assert.equal(lines[0], 'Round 1: 7 rules, written down first, then tested, mostly on 2016–2025 games. None passed.');
  assert.match(lines[1], /^The best-looking one: its single legs won 76\.4% and needed 73\.85%\. It still failed:/);
  const tpl = fs.readFileSync(path.join(__dirname, '..', 'src', 'index.template.html'), 'utf8');
  const intro = /id="intro-start-list">([\s\S]*?)<\/ul>/.exec(tpl)[1];
  assert.match(intro, /<li>Betting 101: short beginner lessons, then Expected value with a calculator\.<\/li>/);
  assert.doesNotMatch(intro, /\b(nine|ten|\d\d) short\b/, 'no lesson count to go stale');
});

test('Tess R2: today\'s games are in kickoff order and each day heading appears once', () => {
  const d = load(LIVE_FILE), t = d.upcoming.map((g) => Date.parse(g.kickoff));
  assert.ok(t.every((x) => !isNaN(x)));
  assert.deepEqual(t, t.slice().sort((a, b) => a - b));
  const heads = (games.renderGames(d).match(/<h2 class="day-head">[^<]*/g) || []).map((h) => h.replace(/<[^>]*>/, ''));
  assert.equal(new Set(heads).size, heads.length, heads.join(' / '));
});

[320, 390, 1280].forEach((width) => {
  test('Tess E17b browser at ' + width + 'px: one visible label per record, clear of other text, skipped by the keyboard', { skip }, async () => {
    const browser = await playwright.chromium.launch();
    try {
      const context = await browser.newContext({ viewport: { width, height: 844 } });
      await context.route('**/*', (r) => (r.request().url().startsWith('file:') ? r.continue() : r.abort()));
      await context.addInitScript(() => { try { localStorage.setItem('bl-age-ok', 'yes'); } catch (e) { /* none */ } });
      const page = await context.newPage(), errors = [];
      page.on('pageerror', (e) => errors.push(String(e)));
      await page.goto(FILE_URL + '#lab');
      const d = load(DATA_FILE), g = d.results.gamelines_lastweek;
      const want = { results: d.results.forward.length + d.results.lookback.length + (g && g.week ? 1 : 0), backtest: d.backtests.length + 1, lab: 3 };
      for (const tab of Object.keys(want)) {
        // Open the screen with the keyboard: focus its button (Progress first), press Enter.
        if (tab !== 'lab') await page.evaluate(() => document.querySelector('.tab[data-tab="progress"], .tab[data-tab="results"]').click());
        const btn = page.locator(tab === 'lab' ? '#tab-lab' : '.seg[data-tab="' + tab + '"]');
        if (await btn.isVisible()) { await btn.focus(); await page.keyboard.press('Enter'); } else await btn.evaluate((e) => e.click());
        const got = await page.evaluate((t) => {
          const s = document.getElementById('screen-' + t), chips = [...s.querySelectorAll('.chip-kind')];
          return {
            shown: chips.filter((c) => c.offsetParent).length,
            perCard: [...s.querySelectorAll('article')].every((a) => a.querySelectorAll('.chip-kind').length === 1),
            // inside its card, on one line, and above whatever comes next
            bad: chips.filter((c) => {
              const r = c.getBoundingClientRect(), k = c.closest('.card').getBoundingClientRect(), n = c.parentElement.nextElementSibling.getBoundingClientRect();
              return r.left < k.left || r.right > k.right || r.bottom > n.top || r.height > 32;
            }).length,
            focusable: chips.filter((c) => c.tabIndex >= 0 || c.closest('button, a')).length,
            fits: document.documentElement.scrollWidth <= innerWidth,
          };
        }, tab);
        assert.deepEqual(got, { shown: want[tab], perCard: true, bad: 0, focusable: 0, fits: true }, tab);
      }
      assert.deepEqual(errors, []);
    } finally { await browser.close(); }
  });
});

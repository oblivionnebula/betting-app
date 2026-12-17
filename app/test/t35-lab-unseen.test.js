// T35: the Lab's 200-bet goal counts only bets on games the rule had never seen. All 40 Median Gap v3 bets are also v2
// bets, so that count is 0. Run: node --test
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { pathToFileURL } = require('url');
const results = require('../src/results.js');
const propsReal = require('../src/props-real.js');
const { buildHtml } = require('../build.js');

let playwright = null;
try { playwright = require('playwright'); } catch (e) { playwright = null; }
const skip = playwright ? false : 'playwright not available';
const json = (p) => JSON.parse(fs.readFileSync(path.join(__dirname, '..', '..', p), 'utf8'));
const live = () => json('app/samples/app-data.json');
const text = (h) => h.replace(/<[^>]+>/g, '');
const newBets = (h) => /<span>New bets<\/span><span class="num">([^<]*)<\/span><\/div><div class="bar"><span style="width:([^"]*)"/.exec(h).slice(1);
const NOTE = "Not there yet. These 40 bets reused games we had already looked at, so they don't count toward the 200. Even on those, 52.5% could easily be luck: the likely true range is about 37–68%.";

test('T35: every v3 bet is also a v2 bet (same player, date, side, line and result), and none had weather data', () => {
  const key = (r) => [r.player, r.date, r.side, r.open, r.actual].join('|');
  const v2 = new Set(json('backtests/median_gap_v2_results.json').primary_rows.filter((r) => r.side !== 'SKIP').map(key));
  const v3 = json('backtests/median_gap_v3_rows.json').filter((r) => r.side !== 'SKIP');
  assert.deepEqual([v2.size, v3.length, v3.filter((r) => r.won).length], [99, 40, 21]);
  assert.equal(v3.filter((r) => !v2.has(key(r))).length, live().lab.best.unseen, 'bets v2 had not already used');
  v3.forEach((r) => assert.deepEqual([r.wind, r.temp], [null, null]));
});

test('T35: the Lab shows 0 / 200 new bets and keeps the old-games record', () => {
  const d = live(), h = results.renderLab(d);
  assert.deepEqual(d.lab.best, { name: 'Median Gap v3 (receiving yards)', pct: 52.5, bets: 40, won: 21, lost: 19, unseen: 0 });
  assert.deepEqual(newBets(h), ['0 / 200', '0.0%']);
  assert.ok(text(h).includes('Win % on old games52.5% / 55%'));
  assert.ok(text(h).includes('21–19 = 52.5% over 40 bets.'));
  assert.ok(h.includes('<p class="small">' + NOTE + '</p>'));
  assert.doesNotMatch(h, /Bets tested|40 \/ 200/);
});

test('T35: a missing count is 0, never the old bets; a real count fills the bar and stops at 100%', () => {
  const at = (unseen) => { const d = live(); if (unseen === undefined) delete d.lab.best.unseen; else d.lab.best.unseen = unseen; return newBets(results.renderLab(d)); };
  assert.deepEqual(at(undefined), ['0 / 200', '0.0%']);
  assert.deepEqual(at(null), ['0 / 200', '0.0%']);
  assert.deepEqual(at(50), ['50 / 200', '25.0%']);
  assert.deepEqual(at(250), ['250 / 200', '100.0%']);
});

test('T35: the "reused games" sentence shows only at 0 new bets; odd counts (negative, not a number) are 0', () => {
  const note = (unseen) => { const d = live(); d.lab.best.unseen = unseen; const h = results.renderLab(d); return [newBets(h)[0], text(/<p class="small">(Not there yet[\s\S]*?)<\/p>/.exec(h)[1])]; };
  [0, -1, -40, NaN, Infinity, 'abc'].forEach((u) => assert.deepEqual(note(u), ['0 / 200', NOTE], String(u)));
  const tail = ' 52.5% could easily be luck: the likely true range is about 37–68%.';
  assert.deepEqual(note(12), ['12 / 200', 'Not there yet. 12 of these 40 bets count as new.' + tail]);
  assert.deepEqual(note(1), ['1 / 200', 'Not there yet. 1 of these 40 bets counts as new.' + tail]);
});

test('T35: line movement is called a hint, not proof, on the Lab list and the v2 card', () => {
  const d = live();
  assert.equal(d.lab.next[2], "Track line movement: do we beat the closing line? In v3's old games the line moved our way 19 times and against us 9, but those bets were already in v2's test. A hint to check on new bets, not proof.");
  assert.equal(d.backtests.find((x) => x.name.startsWith('Median Gap v2')).detail, "50.5%. The line moved our way 46 times vs 27. That's a good sign for the price, not proof, and the bets still lost money.");
  assert.doesNotMatch(results.renderLab(d) + results.renderBacktests(d), /real signal|best early signal|2 to 1/);
});

test('T35: Learn > Props says the 40 tested bets were not new, on every card that shows the test record', () => {
  const h = text(propsReal.renderRealProps(live().realProps)), all = h.split('Rule-tested picks: 21-19 (52.5%) in 40 bets').length - 1;
  assert.equal(all, live().realProps.props.filter((p) => p.graded).length); assert.ok(all > 0);
  assert.equal(h.split('promising, not proven (all 40 were reused from an earlier test, so none are new)').length - 1, all);
});

test('T35: the v3 card says its bets are not new and that we had no weather data', () => {
  const b = live().backtests.find((x) => x.name.startsWith('Median Gap v3'));
  assert.equal(b.what, 'v2 plus: targets not falling, team not a big favorite, no known bad weather (we had no weather data for these 40 bets).');
  assert.equal(b.detail, "52.5%, and the line moved our way 19 times vs 9. But all 40 bets were also in v2's test, so none are new. Needs 200 new bets.");
  assert.deepEqual([b.bets, b.won, b.lost, b.needed, b.verdict], [40, 21, 19, 53.5, 'Promising, not proven']);
});

[320, 390].forEach((width) => {
  test('T35 browser at ' + width + 'px: goal card fits, each meter label on one line', { skip }, async () => {
    const file = path.join(os.tmpdir(), 't35-' + process.pid + '-' + width + '.html');
    fs.writeFileSync(file, buildHtml());
    const browser = await playwright.chromium.launch();
    try {
      const context = await browser.newContext({ viewport: { width, height: 844 } });
      await context.route('**/*', (r) => (r.request().url().startsWith('file:') ? r.continue() : r.abort()));
      await context.addInitScript(() => { try { localStorage.setItem('bl-age-ok', 'yes'); } catch (e) { /* none */ } });
      const page = await context.newPage(), errors = [];
      page.on('pageerror', (e) => errors.push(String(e)));
      await page.goto(pathToFileURL(file).href + '#lab');
      await page.evaluate(() => document.fonts.ready);
      await page.click('.tab[data-tab="lab"]');
      const got = await page.evaluate(() => {
        const card = document.querySelector('.lab-goal'), k = card.getBoundingClientRect();
        return {
          rows: [...card.querySelectorAll('.meter-row')].map((r) => r.innerText.replace(/\s+/g, ' ')),
          tall: [...card.querySelectorAll('.meter-row span')].filter((s) => { const t = document.createRange(); t.selectNodeContents(s); return new Set([...t.getClientRects()].map((x) => Math.round(x.top))).size > 1; }).length,
          out: [...card.querySelectorAll('*')].filter((e) => e.getBoundingClientRect().right > k.right + 0.5).length,
          bar: card.querySelectorAll('.bar span')[1].getBoundingClientRect().width,
          fits: document.documentElement.scrollWidth <= innerWidth, seen: k.width > 0,
        };
      });
      assert.deepEqual(got, { rows: ['Win % on old games 52.5% / 55%', 'New bets 0 / 200'], tall: 0, out: 0, bar: 0, fits: true, seen: true });
      if (process.env.T35_SHOTS) {
        await page.locator('.lab-goal').screenshot({ path: path.join(process.env.T35_SHOTS, 't35-lab-' + width + '.png') });
        await page.click('.tab[data-tab="progress"]'); await page.click('.seg[data-tab="backtest"]');
        await page.locator('#screen-backtest article', { hasText: 'Median Gap v3' }).screenshot({ path: path.join(process.env.T35_SHOTS, 't35-v3-' + width + '.png') });
      }
      assert.deepEqual(errors, []);
    } finally { await browser.close(); fs.unlinkSync(file); }
  });
});

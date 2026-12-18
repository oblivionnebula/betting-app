// Tess's checks for T35 (v3 has 0 of 200 new bets), T36 item 5 (snap-count source) and E18a (lessons 23–24).
// Recomputed from the raw files, not copied from the Builder's tests. Run: node --test app/test/t35-e18a-tester.test.js
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');
const results = require('../src/results.js');
const glossary = require('../src/glossary.js');
const { LESSONS } = require('../src/lessons.js');
const { startServer } = require('./serve.js');

let playwright = null;
try { playwright = require('playwright'); } catch (e) { playwright = null; }
const skip = playwright ? false : 'playwright not available';
const ROOT = path.join(__dirname, '..', '..');
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');
const json = (p) => JSON.parse(read(p));
const data = () => json('app/samples/app-data.json');
const REAL_URL = pathToFileURL(path.join(ROOT, 'app', 'index.html')).href; // the file Nebula opens
const SHOTS = process.env.TESS_SHOTS;

// ---- T35 ----
test('Tess T35: from the raw rows, 0 of the 40 v3 bets are on a player-game v2 had not bet, and none had weather', () => {
  const game = (r) => r.player + '|' + r.date, isBet = (r) => r.side === 'OVER' || r.side === 'UNDER';
  const v2 = new Map(json('backtests/median_gap_v2_results.json').primary_rows.filter(isBet).map((r) => [game(r), r]));
  const v3 = json('backtests/median_gap_v3_rows.json').filter(isBet);
  assert.deepEqual([v2.size, v3.length, new Set(v3.map(game)).size], [99, 40, 40]);
  let won = 0;
  v3.forEach((r) => {
    const o = v2.get(game(r));
    assert.ok(o, 'new to v3: ' + game(r));
    assert.deepEqual([r.side, r.open, r.close, r.actual], [o.side, o.open, o.close, o.actual], game(r));
    assert.notEqual(r.actual, r.open, 'no pushes');
    if ((r.actual > r.open) === (r.side === 'OVER')) won++;
    assert.ok(r.wind === null && r.temp === null && r.bad_weather === false, game(r) + ' has weather');
  });
  assert.equal(won, 21);
  const moved = (s) => v3.filter((r) => Math.sign((r.close - r.open) * (r.side === 'OVER' ? 1 : -1)) === s).length;
  assert.deepEqual([moved(1), moved(-1)], [19, 9], '"2 to 1" our way');
  const p = won / 40, half = 1.96 * Math.sqrt(p * (1 - p) / 40);
  assert.deepEqual([Math.round((p - half) * 100), Math.round((p + half) * 100)], [37, 68]);
});

const meter = (best) => {
  const d = data(); Object.assign(d.lab.best, best); if ('unseen' in best && best.unseen === undefined) delete d.lab.best.unseen;
  return /<span>New bets<\/span><span class="num">([^<]*)<\/span><\/div><div class="bar"><span style="width:([^"]*)"/.exec(results.renderLab(d)).slice(1);
};
test('Tess T35: the new-bets meter never falls back to the old bets', () => {
  [undefined, null, 0, '', NaN, false].forEach((u) => [1, 40, 5000].forEach((bets) =>
    assert.deepEqual(meter({ unseen: u, bets }), ['0 / 200', '0.0%'], String(u) + ' with ' + bets + ' old bets')));
  [[1, '0.5%'], [40, '20.0%'], [199, '99.5%'], [200, '100.0%'], [1e9, '100.0%']].forEach(([u, w]) => assert.deepEqual(meter({ unseen: u }), [u + ' / 200', w]));
});

test('Tess T35: too few wins or losses shows no range and no broken text', () => {
  [[0, 0], [1, 0], [4, 36]].forEach(([won, lost]) => {
    const d = data(); Object.assign(d.lab.best, { won, lost, bets: won + lost, pct: won + lost ? +(won / (won + lost) * 100).toFixed(1) : 0 });
    const card = results.renderLab(d).split('Rules we')[0];
    assert.doesNotMatch(card, /NaN|undefined|Infinity|likely true range/);
  });
  const d = data(); delete d.lab; assert.equal(results.renderLab(d), '');
});

test('Tess T36 item 5: the snap-count file gained the source name and nothing else (hash of the rest = the file before)', () => {
  const s = json('data/results/2026_12_DEN_PIT-offense-snaps.json');
  assert.equal(s.original_source.name, 'Pro-Football-Reference');
  delete s.original_source;
  assert.equal(require('crypto').createHash('sha256').update(JSON.stringify(s)).digest('hex'), '523d6335c1c6754b2e4bce5fef3f09582e1e619e9789945f3ce0eab69e3896e5');
});

// ---- E18a: parse the spec, then compare whole lessons in order (not just "the sentence is somewhere in the spec") ----
function fromSpec(head, next) {
  const all = read('docs/specs/e18-handicapping-classroom.md'), s = all.slice(all.indexOf(head), all.indexOf(next));
  const code = (line) => /`([^`]*)`/.exec(line)[1];
  const list = (start) => {
    const out = [];
    for (const l of s.slice(s.indexOf(start)).split('\n').slice(1)) { if (!/^ {2}\d+\. /.test(l)) break; out.push(l); }
    return out;
  };
  const one = (start) => { const i = s.indexOf(start); return i < 0 ? undefined : code(s.slice(i + start.length).split('\n')[0]); };
  const h = /`id: '([^']+)'`, title `([^`]+)`, minutes `(\d)`/.exec(s);
  const example = { title: one('- example.title:'), lines: list('- example.lines:').map(code) };
  if (one('- example.label:')) example.label = one('- example.label:');
  return {
    id: h[1], title: h[2], minutes: Number(h[3]), explain: list('- explain:').map(code), example, rule: one('- rule:'), video: null,
    quiz: list('- quiz (').map((l) => {
      const m = /^ {2}\d+\. `([^`]*)` — \[(.*)\] — why `([^`]*)`$/.exec(l), c = [...m[2].matchAll(/`([^`]*)`(\*?)/g)];
      return { q: m[1], choices: c.map((x) => x[1]), answer: c.findIndex((x) => x[2]), why: m[3] };
    }),
  };
}
test('Tess E18a: lessons 23 and 24 equal the spec, field for field and in order', () => {
  const want = [fromSpec('### Lesson 23', '### Lesson 24'), fromSpec('### Lesson 24', '### Files and tests (E18a)')];
  want.forEach((w) => assert.deepEqual([w.explain.length, w.example.lines.length, w.quiz.length], [5, 4, 3], 'spec parsed whole'));
  want[1].tool = 'estimate-first'; // E18c: lesson 24 gets the "Try it: estimate first" card
  assert.deepEqual(JSON.parse(JSON.stringify(LESSONS.slice(22, 24))), want); // E18b adds 25–26 after them
});

test('Tess E18a: every sum printed in lessons 23–24 works out when the app text itself is evaluated', () => {
  const [a, b] = LESSONS.slice(22, 24), num = (s) => Number(s.replace('−', '-'));
  let pct = 50;
  const steps = [...a.example.lines[1].matchAll(/([+−]\d+) → (\d+)%/g)];
  assert.equal(steps.length, 3);
  steps.forEach((m) => { pct += num(m[1]); assert.equal(pct, Number(m[2]), m[0]); });
  assert.equal(pct, 55);
  const eq = [...JSON.stringify([a, b]).matchAll(/(\d+(?:\.\d+)?)%? ([÷+−]) (\d+(?:\.\d+)?)%?(?: ([+−]) (\d+))? = (\d+(?:\.\d+)?)(%?)/g)];
  assert.equal(eq.length, 6, eq.map((m) => m[0]).join(' ; '));
  eq.forEach((m) => {
    let v = { '÷': Number(m[1]) / Number(m[3]) * 100, '+': Number(m[1]) + Number(m[3]), '−': Number(m[1]) - Number(m[3]) }[m[2]];
    if (m[4]) v += (m[4] === '+' ? 1 : -1) * Number(m[5]);
    const places = (m[6].split('.')[1] || '').length, gap = Math.abs(v); // "48 − 50 = 2 points below" prints the size of the gap
    assert.equal(gap.toFixed(places), m[6], m[0]);
  });
  const need = { A: 155 / 255, B: 100 / 230 }, cut = need.A + need.B, avg = (p) => p * 130 - (1 - p) * 100;
  assert.deepEqual([(need.A * 100 - 55).toFixed(1), (45 - need.B * 100).toFixed(1)], ['5.8', '1.5']);
  assert.deepEqual([Math.round(need.A / cut * 100), Math.round(need.B / cut * 100)], [58, 42]);
  assert.deepEqual([avg(0.45).toFixed(2), avg(0.42).toFixed(2)], ['3.50', '-3.40']);
});

// ---- Browser ----
let server;
test.before(async () => { server = await startServer(); });
test.after(async () => { if (server) await server.close(); });
async function open(url, width, init) {
  const browser = await playwright.chromium.launch();
  const context = await browser.newContext({ viewport: { width, height: 844 }, hasTouch: width < 1000 });
  const asked = [];
  await context.route('**/*', (r) => { const u = r.request().url(); asked.push(u); return u.startsWith('file:') || server.isOwn(u) ? r.continue() : r.abort(); });
  await context.addInitScript(init || (() => { try { localStorage.setItem('bl-age-ok', 'yes'); } catch (e) { /* none */ } }));
  const page = await context.newPage(), errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(url);
  if (await page.locator('#age-yes').isVisible().catch(() => false)) await page.click('#age-yes');
  await page.evaluate(() => document.fonts.ready);
  return { browser, page, errors, asked };
}
const sideways = (page) => page.evaluate(() => {
  const w = document.documentElement.clientWidth;
  return [document.documentElement.scrollWidth > w ? 'page scrolls' : ''].concat([...document.querySelectorAll('#main *, .lab-goal *')]
    .filter((e) => { const r = e.getBoundingClientRect(); return r.width && r.right > w + 0.5 && !e.closest('[class*=scroll], .segs, .subnav, nav'); })
    .map((e) => e.tagName + '.' + e.className)).filter(Boolean).slice(0, 5);
});

for (const width of [320, 390, 1280]) {
  test('Tess T35 browser at ' + width + 'px: Lab says 0 / 200, v3 card agrees, nothing cut off', { skip }, async () => {
    const { browser, page, errors } = await open(REAL_URL + '#lab', width);
    try {
      await page.click('.tab[data-tab="lab"]');
      const card = (await page.locator('.lab-goal').innerText()).replace(/\s+/g, ' ');
      assert.match(card, /New bets 0 \/ 200/); assert.match(card, /21–19 = 52\.5% over 40 bets/);
      assert.match(card, /about 37–68%/); assert.match(card, /don't count toward the 200/);
      assert.doesNotMatch(card, /40 \/ 200|Bets tested/);
      assert.equal(await page.locator('.lab-goal .bar span').nth(1).evaluate((e) => e.getBoundingClientRect().width), 0);
      assert.equal(await page.locator('#screen-lab').evaluate((e) => e.scrollWidth <= e.clientWidth), true);
      assert.deepEqual(await sideways(page), []);
      if (SHOTS) await page.locator('.lab-goal').screenshot({ path: path.join(SHOTS, 'lab-' + width + '.png') });
      await page.click('.tab[data-tab="progress"]'); await page.click('.seg[data-tab="backtest"]');
      const v3 = page.locator('#screen-backtest article', { hasText: 'Median Gap v3' });
      const t = (await v3.innerText()).replace(/\s+/g, ' ');
      assert.match(t, /37–68%/); assert.match(t, /none are new\. Needs 200 new bets/); assert.match(t, /no weather data for these 40 bets/);
      if (SHOTS) await v3.screenshot({ path: path.join(SHOTS, 'v3-' + width + '.png') });
      assert.deepEqual(await sideways(page), []);
      assert.deepEqual(errors, []);
    } finally { await browser.close(); }
  });

  test('Tess E18a browser at ' + width + 'px: 22 → 23 → 24, labels, sheets, footer, fit, no request made by the lessons', { skip }, async () => {
    const { browser, page, errors, asked } = await open(REAL_URL, width);
    try {
      await page.click('.seg[data-tab="start"]');
      const rows = page.locator('[data-lesson-open]');
      assert.equal(await rows.count(), 26);
      assert.deepEqual(await page.locator('.lesson-row .chip-video').evaluateAll((e) => e.map((x) => x.closest('[data-lesson-open]').dataset.lessonOpen)), LESSONS.filter((l) => l.video).map((l) => l.id));
      await rows.nth(21).click();
      assert.doesNotMatch(await page.textContent('#lesson-end'), /every lesson/);
      const start = asked.length;
      for (const i of [22, 23]) {
        await page.click('[data-lesson-next]');
        assert.match(await page.textContent('.lesson-progress'), new RegExp('Lesson ' + (i + 1) + ' of 26'));
        assert.ok(await page.locator('#lesson-title').evaluate((e) => { const y = e.getBoundingClientRect().top; return y >= 0 && y < 200; }), 'lesson title is in view after Next');
        const ex = (await page.locator('.lesson-example').innerText());
        assert.ok(ex.toLowerCase().startsWith(i === 22 ? 'example — made-up teams and numbers' : 'example — made-up prices'), ex.slice(0, 60));
        if (i === 22) assert.doesNotMatch(ex, /[+−-]\d{3}|\$/, 'no odds in lesson 23');
        else assert.match(ex, /60\.8%[\s\S]*43\.5%[\s\S]*\+\$3\.50[\s\S]*−\$3\.40[\s\S]*proves nothing, and skipping the game is fine/);
        const all = await page.locator('#main').innerText();
        assert.doesNotMatch(all, /\[\[|\]\]|undefined|NaN|you should bet|bet on Team|take Team/i);
        for (const [k, name] of [[['projection', 'Projection'], ['record', 'Record']], [['break-even', 'Break-even'], ['edge', 'Estimated edge'], ['juice', 'Juice']]][i - 22]) {
          await page.click('.lesson-explain .term[data-term="' + k + '"]');
          const sheet = await page.locator('#sheet').innerText();
          assert.ok(sheet.includes(glossary.TERMS[k].term) && sheet.toLowerCase().includes(name.toLowerCase()), k + ': ' + sheet.slice(0, 60));
          assert.deepEqual((await sideways(page)), []);
          await page.keyboard.press('Escape'); await page.mouse.move(0, 0); await page.keyboard.press('Escape');
        }
        assert.deepEqual(await sideways(page), []);
        assert.match(await page.locator('.rg-footer').innerText(), /1-800-GAMBLER/);
        if (SHOTS) await page.screenshot({ path: path.join(SHOTS, 'lesson' + (i + 1) + '-' + width + '.png'), fullPage: true });
      }
      assert.equal(await page.locator('[data-lesson-next="change-your-mind"]').count(), 1, 'E18b: lesson 24 leads on to lesson 25');
      assert.doesNotMatch(await page.textContent('#lesson-end'), /every lesson/, 'E18b: end-of-course note is on lesson 26');
      assert.deepEqual(asked.slice(start).filter((u) => !u.startsWith('file:')), []);
      assert.deepEqual(errors, []);
    } finally { await browser.close(); }
  });
}

test('Tess E18a browser: double-clicks answer once; broken or missing saved quiz data does not crash 23–24', { skip }, async () => {
  const { browser, page, errors } = await open(server.urlFor(REAL_URL), 390);
  try {
    for (const bad of ['{"lessons":{"own-estimate":null,"estimate-vs-price":{"done":"yes","quiz":{"best":99}}}}', 'not json', '[]']) {
      await page.evaluate((v) => localStorage.setItem('bl.learn.v1', v), bad);
      await page.reload(); await page.click('.seg[data-tab="start"]');
      assert.equal(await page.locator('[data-lesson-open]').count(), 26, bad);
    }
    await page.evaluate(() => localStorage.removeItem('bl.learn.v1'));
    await page.reload(); await page.click('.seg[data-tab="start"]');
    await page.click('[data-lesson-open="estimate-vs-price"]');
    const L = LESSONS[23];
    for (const [i, q] of L.quiz.entries()) {
      await page.dblclick('[data-quiz-pick="' + (i === 1 ? (q.answer + 1) % 3 : q.answer) + '"]');
      await page.locator('[data-quiz-next]').click();
    }
    assert.match(await page.textContent('#quiz-score'), /You got 2 of 3\./);
    await page.dblclick('[data-lesson-done]').catch(() => {});
    await page.reload(); await page.click('.seg[data-tab="start"]');
    assert.equal(await page.locator('[data-lesson-open="estimate-vs-price"] .lesson-status').innerText(), 'Done · quiz 2/3');
    assert.equal(await page.locator('[data-lesson-open="own-estimate"] .lesson-status').innerText(), 'Not started');
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});

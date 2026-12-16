// T14: results of the practice picks saved before kickoff, on Progress > Results. Today's data for the real results,
// the frozen fixture (never graded) for the waiting state. Run: node --test
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { pathToFileURL } = require('url');
const results = require('../src/results.js');
const { buildHtml } = require('../build.js');
const { DATA_FILE, FILE_URL } = require('./fixture-app.js');

let playwright = null;
try { playwright = require('playwright'); } catch (e) { playwright = null; }
const skip = playwright ? false : 'playwright not available';
const LIVE_FILE = path.join(__dirname, '..', 'samples', 'app-data.json');
const load = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const cards = (h) => h.match(/<article class="card[\s\S]*?<\/article>/g) || [];
const text = (h) => h.replace(/<[^>]+>/g, ' ').replace(/&#39;/g, "'").replace(/\s+/g, ' ').replace(/ ([.,:])/g, '$1');
const LINE = "We saved these 8 practice picks before kickoff: 4 won, 4 lost, down $35.45 if you'd risked $100 on each. One game is too few to tell if the rule works.";

test('every saved pick shows its result and actual yards; reasons come from the data word for word', () => {
  const d = load(LIVE_FILE), h = results.renderResults(d), c = cards(h);
  const want = { 'Jaylen Waddle': 'Lost 53 yards', 'Evan Engram': 'Won 0 yards', 'Darnell Washington': 'Lost 0 yards', 'Pat Bryant': 'Won 42 yards',
    'DK Metcalf': 'Won 36 yards', 'Roman Wilson': 'Won 37 yards', 'Pat Freiermuth': 'Lost 1 yard', 'Jaylen Warren': 'Lost 0 yards' };
  assert.equal(d.results.forward.length, 8);
  d.results.forward.forEach((p, i) => {
    const t = text(c[i]), chip = /<span class="chip (chip-look|chip-pass|chip-wait)">([^<]*)<\/span>/.exec(c[i]);
    const [result, yards] = want[p.player].split(/ (.*)/);
    assert.deepEqual([chip[2], chip[1]], [result, result === 'Won' ? 'chip-look' : 'chip-pass'], p.player);
    assert.ok(t.includes('Grade ' + p.grade + ' · ' + p.score + '/100 · actual ' + yards + ' '), t);
    p.why.concat(p.watch, p.note).forEach((w) => assert.ok(t.includes(w.replace(/ ([.,:])/g, '$1')), w));
  });
  assert.ok(text(c[2]).includes('He played 37 offense snaps but had no catches, so the pick counts.'));
  assert.doesNotMatch(h, /Waiting for the final/);
  assert.ok(text(h).includes(LINE));
  assert.ok(text(h).includes('Dollars use the prices saved then, not closing prices.'));
  assert.doesNotMatch(text(h), /C.or.better|\bedge\b/i);
});

test('a pick without a result still waits (frozen data, nothing graded)', () => {
  const d = load(DATA_FILE), h = results.renderResults(d);
  assert.equal(h.match(/Waiting for the final/g).length, d.results.forward.length);
  assert.doesNotMatch(cards(h).slice(0, d.results.forward.length).join(''), /actual|undefined/);
  assert.doesNotMatch(h, /Dollars use/);
});

test('push, void and waiting cards use the grey chip; a void shows no yards', () => {
  const d = load(LIVE_FILE), f = d.results.forward;
  Object.assign(f[0], { result: 'Push', actual: 42, profit: 0 });
  Object.assign(f[1], { result: 'Void', actual: null, profit: 0, note: "He didn't play, so the pick is void." });
  f[2] = load(DATA_FILE).results.forward[2];
  const c = cards(results.renderResults(d));
  ['Push', 'Void', 'Waiting for the final'].forEach((s, i) => assert.ok(c[i].includes('<span class="chip chip-wait">' + s + '</span>'), s));
  assert.doesNotMatch(c[1], /actual|null/);
});

test('summary sentence: one pick, up, even, pushes, voids, partly graded, nothing graded', () => {
  const s = (o) => results.forwardSummary(Object.assign({ picks: 8, won: 4, lost: 4, pushes: 0, voids: 0, waiting: 0, stake: 100, profit: -35.45 }, o));
  const end = ' One game is too few to tell if the rule works.', start = 'We saved these 8 practice picks before kickoff';
  assert.equal(s({}), LINE);
  assert.equal(s({ won: 8, lost: 0, profit: 1234.5 }), start + ": 8 won, 0 lost, up $1,234.50 if you'd risked $100 on each." + end);
  assert.equal(s({ picks: 1, won: 0, lost: 1, profit: -100 }), "We saved this practice pick before kickoff: 0 won, 1 lost, down $100 if you'd risked $100." + end);
  assert.equal(s({ profit: 0 }), start + ": 4 won, 4 lost, no money up or down if you'd risked $100 on each." + end);
  assert.equal(s({ won: 3, lost: 2, pushes: 1, voids: 2, profit: 85 }), start + ": 3 won, 2 lost, 1 push (money back), 2 void (no bet), up $85 if you'd risked $100 on each." + end);
  assert.equal(s({ won: 1, lost: 2, pushes: 2, waiting: 3, profit: -110 }), start + ": 1 won, 2 lost, 2 pushes (money back), 3 still waiting, down $110 so far if you'd risked $100 on each." + end);
  assert.equal(s({ won: 0, lost: 0, waiting: 8, profit: 0 }), start + '. No results yet.');
});

test('no saved picks: no "Locked before kickoff" heading, note or summary', () => {
  const d = load(LIVE_FILE);
  d.results.forward = [];
  assert.doesNotMatch(results.renderResults(d), /Locked before kickoff|locked at 2:45am|forward-summary/);
});

test('Lab: the finished forward test is gone from "What we test next", and the v3 line is true', () => {
  const next = load(LIVE_FILE).lab.next;
  assert.doesNotMatch(next.join(' '), /Steelers|every week|Keep logging/);
  assert.equal(next[next.length - 1], 'Save more v3 picks before kickoff, until it reaches 200 bets. Needs new player-prop prices.');
});

[320, 390, 1280].forEach((width) => {
  test('browser at ' + width + 'px: results fit, chips stay inside their cards; ungraded picks still wait', { skip }, async () => {
    const file = path.join(os.tmpdir(), 't14-' + process.pid + '-' + width + '.html');
    fs.writeFileSync(file, buildHtml());
    const browser = await playwright.chromium.launch();
    try {
      for (const [url, graded] of [[pathToFileURL(file).href, true], [FILE_URL, false]]) {
        const context = await browser.newContext({ viewport: { width, height: 844 } });
        await context.route('**/*', (r) => (r.request().url().startsWith('file:') ? r.continue() : r.abort()));
        await context.addInitScript(() => { try { localStorage.setItem('bl-age-ok', 'yes'); } catch (e) { /* none */ } });
        const page = await context.newPage(), errors = [];
        page.on('pageerror', (e) => errors.push(String(e)));
        await page.goto(url);
        await page.click('.tab[data-tab="progress"]');
        const got = await page.evaluate(() => {
          const list = [...document.querySelectorAll('#results-list article')].filter((a) => a.querySelector('[data-kind="paper"]'));
          const line = document.querySelector('.forward-summary');
          return {
            chips: list.map((a) => a.querySelector('.card-top .chip').innerText),
            out: list.filter((a) => { const k = a.getBoundingClientRect(); return [...a.querySelectorAll('*')].some((e) => { const r = e.getBoundingClientRect(); return r.left < k.left || r.right > k.right; }); }).length,
            line: line && line.offsetParent ? line.innerText : null,
            above: !line || line.getBoundingClientRect().bottom <= list[0].getBoundingClientRect().top,
            fits: document.documentElement.scrollWidth <= innerWidth,
          };
        });
        const chips = graded ? ['Lost', 'Won', 'Lost', 'Won', 'Won', 'Won', 'Lost', 'Lost'] : Array(8).fill('Waiting for the final');
        assert.deepEqual(got, { chips, out: 0, line: graded ? LINE : null, above: true, fits: true });
        assert.deepEqual(errors, []);
        if (process.env.T14_SHOTS && graded) await page.screenshot({ path: path.join(process.env.T14_SHOTS, 't14-' + width + '.png'), fullPage: true });
        await context.close();
      }
    } finally { await browser.close(); fs.unlinkSync(file); }
  });
});

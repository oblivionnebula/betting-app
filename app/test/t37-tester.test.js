// T37 Tess: tester checks for the lesson 22/24 lines, the Results label and the Lab count. Run: node --test
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const { pathToFileURL } = require('url');
const { buildHtml } = require('../build.js');
const { LESSONS } = require('../src/lessons.js');
const results = require('../src/results.js');

let playwright = null;
try { playwright = require('playwright'); } catch (e) { playwright = null; }
const skip = playwright ? false : 'playwright not available';
const ROOT = path.join(__dirname, '..', '..');
const DATA = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'samples', 'app-data.json'), 'utf8'));
const live = () => JSON.parse(JSON.stringify(DATA));
const text = (h) => h.replace(/<[^>]+>/g, '');
const lesson = (id) => LESSONS.find((l) => l.id === id);
const PROMISE = /lock|guarantee|free money|sure thing|can't lose|will win|proven edge/i;
const LABEL = 'What we wrote before kickoff';
const NEW24 = 'Take out the cut: 60.8% + 43.5% = 104.3%. 60.8 ÷ 104.3 = 58%: the market says about 58% / 42%. At 42%, Team B averages −$3.40, not +$3.50.';
const NEW22 = 'Next version, v3: 21–19 = 52.5%, down $74. All 40 bets were already in v2\'s test, so none are new. Range: about 37–68%. Also not proven.';

test('T37 Tess: lesson 24 math from its own prices (−155 / +130) and 45% / 42%', () => {
  const ex = lesson('estimate-vs-price').example.lines;
  assert.equal(ex[2], NEW24);
  assert.match(ex[0], /−155 needs 155 ÷ 255 = 60\.8%/); assert.match(ex[1], /\+130 needs 100 ÷ 230 = 43\.5%/);
  const a = 155 / 255 * 100, b = 100 / 230 * 100;
  assert.equal(a.toFixed(1), '60.8'); assert.equal(b.toFixed(1), '43.5');
  assert.equal((60.8 + 43.5).toFixed(1), '104.3');
  assert.equal(Math.round(60.8 / 104.3 * 100), 58); assert.equal(Math.round(43.5 / 104.3 * 100), 42);
  assert.equal(Math.round(a / (a + b) * 100), 58, 'unrounded inputs agree');
  const avg = (p) => p * 130 - (1 - p) * 100;
  assert.equal(avg(0.45).toFixed(2), '3.50'); assert.equal(avg(0.42).toFixed(2), '-3.40');
});

test('T37 Tess: lesson 22 line 4 is the spec text, its numbers and v3 facts hold', () => {
  const ex = lesson('reading-records').example.lines;
  assert.equal(ex[3], NEW22);
  assert.equal((21 / 40 * 100).toFixed(1), '52.5');
  const p = 21 / 40, m = 1.96 * Math.sqrt(p * (1 - p) / 40);
  assert.equal(Math.round((p - m) * 100) + '–' + Math.round((p + m) * 100), '37–68');
  assert.equal(DATA.lab.best.unseen, 0, 'data agrees: none are new');
});

test('T37 Tess: specs carry the exact app lines', () => {
  assert.ok(fs.readFileSync(path.join(ROOT, 'docs/specs/e18-handicapping-classroom.md'), 'utf8').includes('`' + NEW24 + '`'));
  assert.ok(fs.readFileSync(path.join(ROOT, 'docs/specs/e17-research-classroom.md'), 'utf8').includes('`' + NEW22 + '`'));
});

test('T37 Tess: every example line in lessons 22 and 24 fits 140 visible characters; new texts have no promise words', () => {
  ['reading-records', 'estimate-vs-price'].forEach((id) => lesson(id).example.lines.forEach((l) => assert.ok([...l].length <= 140, id + ': ' + [...l].length)));
  [NEW22, NEW24, LABEL, '50 new bets so far.'].forEach((t) => assert.doesNotMatch(t, PROMISE, t));
});

// Pinned to the T37 commit and its parent (not HEAD), so this keeps working after T37 and later nights are committed.
const T37_COMMIT = '2eb2e86b1c987f0b1f980ea02aa60ae2f4a45b33';
const T37_PARENT = '88dbdd91627904d78bcab9081d93cbe443d17144';
test('T37 Tess: freeze fixtures changed only the lesson 22 / 24 lines (T37 commit vs its parent)', () => {
  const head = (f) => JSON.parse(execFileSync('git', ['show', T37_PARENT + ':app/test/fixtures/' + f], { cwd: ROOT, encoding: 'utf8' }));
  const now = (f) => JSON.parse(execFileSync('git', ['show', T37_COMMIT + ':app/test/fixtures/' + f], { cwd: ROOT, encoding: 'utf8' }));
  const diffs = (a, b, at = '') => {
    if (typeof a !== 'object' || a === null) return a === b ? [] : [at];
    const keys = new Set(Object.keys(a).concat(Object.keys(b || {})));
    return [...keys].flatMap((k) => diffs(a[k], (b || {})[k], at + '/' + k));
  };
  const i22 = LESSONS.findIndex((l) => l.id === 'reading-records'), i24 = LESSONS.findIndex((l) => l.id === 'estimate-vs-price');
  assert.deepEqual(diffs(head('lessons-before-e18a.json'), now('lessons-before-e18a.json')), ['/' + i22 + '/example/lines/3']);
  assert.deepEqual(diffs(head('lessons-before-e18b.json'), now('lessons-before-e18b.json')), ['/' + i22 + '/example/lines/3', '/' + i24 + '/example/lines/2']);
  // Every other frozen fixture is untouched.
  const changed = execFileSync('git', ['diff', '--name-only', T37_PARENT, T37_COMMIT, '--', 'app/test/fixtures'], { cwd: ROOT, encoding: 'utf8' }).trim().split('\n').sort();
  assert.deepEqual(changed, ['app/test/fixtures/lessons-before-e18a.json', 'app/test/fixtures/lessons-before-e18b.json']);
  // The freeze still bites: any other change to lessons 1–24 differs from the fixture.
  const b = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'lessons-before-e18b.json'), 'utf8')), live24 = JSON.parse(JSON.stringify(LESSONS.slice(0, 24)));
  live24[23].tool = b[23].tool; // E18c adds a tool to 24 (the existing freeze test accounts for this)
  assert.equal(diffs(b, live24).length, 0);
  live24[0].example.lines[0] += ' x';
  assert.equal(diffs(b, live24).length, 1);
});

test('T37 Tess: the label is on each saved Broncos–Steelers card, directly above its bullets, and nowhere else', () => {
  const d = live(), h = results.renderResults(d);
  assert.ok(d.results.forward.every((p) => /Broncos.*Steelers/.test(p.game)));
  const arts = h.split('<article').slice(1);
  const paper = arts.filter((a) => a.includes('paper')), labelled = arts.filter((a) => a.includes(LABEL));
  assert.equal(labelled.length, d.results.forward.length);
  labelled.forEach((a) => { assert.equal(a.split(LABEL).length, 2); assert.match(a, /What we wrote before kickoff<\/p><ul class="why">/); });
  assert.equal(h.split(LABEL).length - 1, d.results.forward.length, 'look-back / game-line cards have none');
  assert.ok(paper.length >= d.results.forward.length);
  // No saved picks: no label. A pick with no bullets still renders without errors.
  const none = live(); none.results.forward = [];
  assert.ok(!results.renderResults(none).includes(LABEL));
  const empty = live(); empty.results.forward = [Object.assign({}, empty.results.forward[0], { why: [] })];
  assert.doesNotMatch(results.renderResults(empty), /undefined|NaN/);
});

test('T37 Tess: Lab counting at 0, 1, 39, 40, 41, 50, 200, 250, non-integers and junk', () => {
  const lab = (unseen) => { const d = live(); d.lab.best.unseen = unseen; return text(results.renderLab(d).split('Rules we')[0]); };
  const cases = {
    0: ['New bets0 / 200', 'These 40 bets reused games'],
    1: ['New bets1 / 200', '1 of these 40 bets counts as new.'],
    39: ['New bets39 / 200', '39 of these 40 bets count as new.'],
    40: ['New bets40 / 200', '40 of these 40 bets count as new.'],
    41: ['New bets41 / 200', 'Not there yet. 41 new bets so far.'],
    50: ['New bets50 / 200', 'Not there yet. 50 new bets so far.'],
    200: ['New bets200 / 200', '200 new bets so far.'],
    250: ['New bets250 / 200', '250 new bets so far.'],
    0.5: ['New bets0 / 200', 'These 40 bets reused games'],
    1.9: ['New bets1 / 200', '1 of these 40 bets counts as new.'],
    40.9: ['New bets40 / 200', '40 of these 40 bets count as new.'],
    50.5: ['New bets50 / 200', '50 new bets so far.'],
  };
  Object.entries(cases).forEach(([n, want]) => {
    const t = lab(Number(n));
    want.forEach((w) => assert.ok(t.includes(w), n + ' wants "' + w + '" in: ' + t));
    assert.doesNotMatch(t, /\d+\.\d+ (new|of these)|of these 40 bets count as new\.[^]*new bets so far|NaN|undefined|Infinity/, n);
    if (Math.floor(Number(n)) > 40) assert.doesNotMatch(t, /of these 40/, n);
  });
  [-5, NaN, Infinity, null, undefined, '', 'abc'].forEach((n) => assert.ok(lab(n).includes('New bets0 / 200'), String(n)));
  assert.ok(lab('50').includes('50 new bets so far.'), 'numeric string');
  const w = (n) => { const d = live(); d.lab.best.unseen = n; return /New bets[^]*?style="width:([\d.]+)%/.exec(results.renderLab(d))[1]; };
  assert.equal(w(250), '100.0', 'bar capped');
  assert.equal(w(50), '25.0');
});

test('T37 Tess: app/index.html equals a fresh build', () => {
  assert.equal(fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8'), buildHtml());
});

async function open(width, data, run) {
  const json = path.join(os.tmpdir(), 't37-tess-' + process.pid + '-' + width + '.json');
  const html = path.join(__dirname, '..', '.test-t37-tess-' + process.pid + '-' + width + '.html');
  fs.writeFileSync(json, JSON.stringify(data));
  fs.writeFileSync(html, buildHtml({ dataFile: json }));
  const browser = await playwright.chromium.launch();
  try {
    const context = await browser.newContext({ viewport: { width, height: 844 } });
    await context.route('**/*', (r) => (r.request().url().startsWith('file:') ? r.continue() : r.abort()));
    await context.addInitScript(() => { try { localStorage.setItem('bl-age-ok', 'yes'); } catch (e) { /* none */ } });
    const page = await context.newPage(), errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(pathToFileURL(html).href);
    await page.evaluate(() => document.fonts.ready);
    await run(page);
    assert.deepEqual(errors, [], 'page errors');
  } finally { await browser.close(); fs.unlinkSync(json); fs.unlinkSync(html); }
}

[320, 390].forEach((width) => {
  test('T37 Tess at ' + width + 'px: label sits inside its card, above the bullets; Lab at 250 new bets fits; no sideways scroll', { skip }, () => {
    const d = live(); d.lab.best.unseen = 250;
    return open(width, d, async (page) => {
      const r = await page.evaluate((LABEL) => {
        document.querySelector('.tab[data-tab="progress"], .tab[data-tab="results"]').click();
        const seg = document.querySelector('.seg[data-tab="results"]'); if (seg) seg.click();
        const labels = [...document.querySelectorAll('#screen-results p.label')].filter((p) => p.textContent === LABEL);
        const bad = labels.filter((p) => {
          const r = p.getBoundingClientRect(), k = p.closest('.card').getBoundingClientRect(), ul = p.nextElementSibling.getBoundingClientRect();
          return !p.offsetParent || r.left < k.left || r.right > k.right || r.bottom > ul.top + 0.5 || p.nextElementSibling.className !== 'why';
        }).length;
        const resultsScroll = document.documentElement.scrollWidth;
        document.getElementById('tab-lab').click();
        return { labels: labels.length, bad, resultsScroll, labScroll: document.documentElement.scrollWidth,
          lab: document.getElementById('screen-lab').textContent };
      }, LABEL);
      assert.equal(r.labels, d.results.forward.length);
      assert.equal(r.bad, 0);
      assert.ok(r.resultsScroll <= width, 'results ' + r.resultsScroll);
      assert.ok(r.labScroll <= width, 'lab ' + r.labScroll);
      assert.ok(r.lab.includes('250 new bets so far.'));
    });
  });
});

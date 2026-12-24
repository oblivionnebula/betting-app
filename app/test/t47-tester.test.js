// T47 (Tess): try to break the slider tiles fix (Payout gets its own row under 560px). Widths 300..1280, every
// slider stop at $5 and $500, keyboard use, tile order/labels, other readouts unchanged, no sideways scroll.
// "Before" = same build with the T47 CSS swapped back to the old 3-column line. Fixture data only.
// Served over http by test/serve.js; every outside request is blocked. Run: node --test test/t47-tester.test.js
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { buildHtml } = require('../build.js');
const { startServer } = require('./serve.js');

let playwright = null;
try { playwright = require('playwright'); } catch (e) { playwright = null; }
const skip = playwright ? false : 'playwright not available';

const NEW_CSS = '.slider-card .readout { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; margin: 4px 0 14px; }\n' +
  '.slider-card .readout > div:last-child { grid-column: 1 / -1; }\n' +
  '@media (min-width: 560px) {\n' +
  '  .slider-card .readout { grid-template-columns: repeat(3, minmax(0, 1fr)); }\n' +
  '  .slider-card .readout > div:last-child { grid-column: auto; }\n' +
  '}';
const OLD_CSS = '.slider-card .readout { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; margin: 4px 0 14px; }';

const WIDTHS = [300, 320, 360, 375, 390, 414, 559, 560, 600, 768, 1024, 1280];
let srv, browser, FILE_NEW, FILE_OLD;
async function setup() {
  if (browser) return;
  const html = buildHtml({ dataFile: path.join(__dirname, 'fixtures', 'app-data.json'), ufcDir: path.join(__dirname, 'fixtures', 'ufc') });
  assert.ok(html.includes(NEW_CSS), 'build contains the T47 CSS block exactly once');
  assert.equal(html.split(NEW_CSS).length, 2);
  FILE_NEW = path.join(__dirname, '..', '.test-t47t-new-' + process.pid + '.html');
  FILE_OLD = path.join(__dirname, '..', '.test-t47t-old-' + process.pid + '.html');
  fs.writeFileSync(FILE_NEW, html);
  fs.writeFileSync(FILE_OLD, html.replace(NEW_CSS, OLD_CSS));
  srv = await startServer();
  browser = await playwright.chromium.launch();
}
test.after(async () => {
  if (browser) await browser.close();
  if (srv) await srv.close();
  for (const f of [FILE_NEW, FILE_OLD]) { if (f) { try { fs.unlinkSync(f); } catch (e) { /* gone */ } } }
});

async function open(width, which) {
  await setup();
  const ctx = await browser.newContext({ viewport: { width, height: 800 } });
  ctx.outside = [];
  await ctx.route('**/*', (r) => { const u = r.request().url(); if (srv.isOwn(u)) return r.continue(); ctx.outside.push(u); return r.abort(); });
  await ctx.addInitScript(() => { try { localStorage.setItem('bl-age-ok', 'yes'); localStorage.setItem('fts-tip-dismissed', '1'); } catch (e) { /* none */ } });
  const p = await ctx.newPage();
  p.errors = [];
  p.on('pageerror', (e) => p.errors.push(String(e)));
  await p.goto(srv.urlFor(which === 'old' ? FILE_OLD : FILE_NEW));
  await p.evaluate(() => window.BL.ui.selectTab('calculators'));
  await p.evaluate(() => document.fonts.ready);
  return { ctx, p };
}

// In-page: walk every odds stop (0..80) at each stake, measure every tile. Returns the worst overflow seen.
function sweep(p, stakes) {
  return p.evaluate((stakes) => {
    const oi = document.querySelector('#sl-odds'), si = document.querySelector('#sl-stake');
    const ids = ['ro-odds', 'ro-be', 'ro-pay'];
    const bad = [];
    let worst = -Infinity, rows = new Set(), seen = 0;
    for (const st of stakes) {
      si.value = st; si.dispatchEvent(new Event('input', { bubbles: true }));
      for (let i = +oi.min; i <= +oi.max; i++) {
        oi.value = i; oi.dispatchEvent(new Event('input', { bubbles: true }));
        seen++;
        const tops = [];
        for (const id of ids) {
          const dd = document.getElementById(id), tile = dd.parentElement;
          const t = tile.getBoundingClientRect();
          const range = document.createRange(); range.selectNodeContents(dd);
          const tr = range.getBoundingClientRect();
          const past = tr.right - (t.right - parseFloat(getComputedStyle(tile).paddingRight));
          worst = Math.max(worst, past);
          if (past > 0.5 || dd.scrollWidth > dd.clientWidth || /undefined|NaN/.test(dd.textContent)) bad.push(`${id} "${dd.textContent}" at stop ${i} $${st}: ${past.toFixed(1)}px past`);
          tops.push(Math.round(t.top));
        }
        rows.add(tops.join(','));
      }
    }
    return { bad, worst, rows: [...rows], seen, scrollW: document.documentElement.scrollWidth, bodyScrollW: document.body.scrollWidth, innerW: window.innerWidth };
  }, stakes);
}

function tiles(p) {
  return p.evaluate(() => [...document.querySelectorAll('.slider-card .readout > div')].map((d) => {
    const r = d.getBoundingClientRect(), dd = d.querySelector('dd'), cs = getComputedStyle(dd), tc = getComputedStyle(d);
    return { label: d.querySelector('dt').textContent.trim(), id: dd.id, x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height),
      font: cs.fontSize + ' ' + cs.fontWeight, color: cs.color, ws: cs.whiteSpace, bg: tc.backgroundColor, pad: tc.padding, radius: tc.borderRadius };
  }));
}

for (const width of WIDTHS) {
  test(`browser ${width}px: every odds stop at $5 and $500 fits all three tiles, no sideways scroll, right row layout`, { skip }, async (t) => {
    const { ctx, p } = await open(width);
    try {
      const s = await sweep(p, [5, 500, 495, 100]);
      t.diagnostic(`worst overflow ${s.worst.toFixed(1)}px (negative = room to spare); ${s.seen} stops`);
      assert.equal(s.seen, 81 * 4);
      assert.deepEqual(s.bad, []);
      assert.ok(s.scrollW <= s.innerW, `page scrolls sideways: ${s.scrollW} > ${s.innerW}`);
      assert.ok(s.bodyScrollW <= s.innerW, `body scrolls sideways: ${s.bodyScrollW} > ${s.innerW}`);
      assert.equal(s.rows.length, 1, 'tiles never jump rows as the numbers change: ' + s.rows.join(' | '));
      const tl = await tiles(p);
      assert.deepEqual(tl.map((x) => x.label), ['Odds', 'Must win', 'Payout']);
      assert.deepEqual(tl.map((x) => x.id), ['ro-odds', 'ro-be', 'ro-pay']);
      if (width < 560) {
        assert.equal(tl[0].y, tl[1].y, 'Odds and Must win share row 1');
        assert.ok(tl[0].x < tl[1].x, 'Odds left of Must win');
        assert.ok(tl[2].y >= tl[0].y + tl[0].h, 'Payout on row 2');
        assert.equal(tl[2].x, tl[0].x, 'Payout starts at the left edge');
        assert.ok(Math.abs((tl[2].x + tl[2].w) - (tl[1].x + tl[1].w)) <= 1, 'Payout spans the full width');
      } else {
        assert.ok(tl[0].y === tl[1].y && tl[1].y === tl[2].y, 'one row');
        assert.ok(tl[0].x < tl[1].x && tl[1].x < tl[2].x, 'left to right: Odds, Must win, Payout');
      }
      assert.deepEqual(p.errors, []);
      // The app's existing live-score/weather fetches are attempted and blocked (same allow-list as e15b-tester); nothing else.
      assert.deepEqual(ctx.outside.filter((u) => !/^https:\/\/(api\.open-meteo\.com|site\.api\.espn\.com)\//.test(u)), [], 'no new outside requests');
    } finally { await ctx.close(); }
  });
}

test('browser: control — with the old 3-column CSS the same sweep DOES catch the 320px overflow (the check is not toothless)', { skip }, async (t) => {
  const { ctx, p } = await open(320, 'old');
  try {
    const s = await sweep(p, [500]);
    t.diagnostic(`old CSS worst overflow ${s.worst.toFixed(1)}px`);
    assert.ok(s.bad.some((b) => b.includes('"$2,000.00"')), 'old layout overflowed with $2,000.00');
  } finally { await ctx.close(); }
});

test('browser: 560px+ the slider tiles look exactly like before T47 (position, size, font, colours)', { skip }, async () => {
  for (const width of [560, 600, 768, 1024, 1280]) {
    const res = {};
    for (const which of ['old', 'new']) {
      const { ctx, p } = await open(width, which);
      try { await sweep(p, [500]); res[which] = await tiles(p); } finally { await ctx.close(); }
    }
    assert.deepEqual(res.new, res.old, width + 'px');
  }
});

test('browser: under 560px only the layout changed — font, colours, padding, radius, nowrap same as before', { skip }, async () => {
  for (const width of [300, 320, 390, 559]) {
    const res = {};
    for (const which of ['old', 'new']) {
      const { ctx, p } = await open(width, which);
      try { res[which] = (await tiles(p)).map(({ label, id, font, color, ws, bg, pad, radius }) => ({ label, id, font, color, ws, bg, pad, radius })); } finally { await ctx.close(); }
    }
    assert.deepEqual(res.new, res.old, width + 'px');
    assert.ok(res.new.every((x) => x.ws === 'nowrap'));
  }
});

test('browser: keyboard — Home/End/arrows/PageUp on both sliders update the tiles, and the extremes fit at 320px', { skip }, async () => {
  const { ctx, p } = await open(320);
  try {
    const read = async () => ({ odds: await p.textContent('#ro-odds'), be: await p.textContent('#ro-be'), pay: await p.textContent('#ro-pay') });
    await p.focus('#sl-stake'); await p.keyboard.press('End');
    await p.focus('#sl-odds'); await p.keyboard.press('End');
    assert.deepEqual(await read(), { odds: '+300', be: '25.0%', pay: '$2,000.00' });
    let s = await sweep(p, []); // just measure layout state below
    assert.ok(s.scrollW <= 320);
    const fits = () => p.evaluate(() => ['ro-odds', 'ro-be', 'ro-pay'].every((id) => {
      const dd = document.getElementById(id), tile = dd.parentElement, r = document.createRange(); r.selectNodeContents(dd);
      return r.getBoundingClientRect().right <= tile.getBoundingClientRect().right - parseFloat(getComputedStyle(tile).paddingRight) + 0.5;
    }));
    assert.ok(await fits(), '+300/$500 fits');
    await p.keyboard.press('Home');
    assert.deepEqual(await read(), { odds: '−300', be: '75.0%', pay: '$666.67' });
    assert.ok(await fits(), '−300/$500 fits');
    await p.keyboard.press('ArrowRight');
    assert.equal(await p.textContent('#ro-odds'), '−295');
    for (let i = 0; i < 30; i++) await p.keyboard.press('ArrowRight'); // rapid key-repeat
    assert.equal(await p.textContent('#ro-odds'), '−145');
    await p.keyboard.press('PageUp');
    assert.ok(await fits());
    await p.focus('#sl-stake'); await p.keyboard.press('Home');
    assert.equal(await p.textContent('#sl-stake-v'), '$5');
    assert.ok(await fits(), '$5 fits');
    assert.equal(await p.getAttribute('#sl-stake', 'aria-valuetext'), '$5');
    // focus ring is not clipped sideways and focus never moved into a tile
    assert.equal(await p.evaluate(() => document.activeElement.id), 'sl-stake');
    assert.ok((await p.evaluate(() => document.documentElement.scrollWidth)) <= 320);
    assert.deepEqual(p.errors, []);
  } finally { await ctx.close(); }
});

test('browser: aria-live region and reading order unchanged (Odds, Must win, Payout) at 320 and 1280', { skip }, async () => {
  for (const width of [320, 1280]) {
    const { ctx, p } = await open(width);
    try {
      const info = await p.evaluate(() => {
        const dl = document.querySelector('.slider-card .readout');
        return { live: dl.getAttribute('aria-live'), tag: dl.tagName, text: dl.innerText.replace(/\s+/g, ' ').trim(), order: [...dl.children].map((d) => getComputedStyle(d).order) };
      });
      assert.equal(info.live, 'polite');
      assert.equal(info.tag, 'DL');
      assert.match(info.text, /^Odds .+ Must win .+ Payout .+$/);
      assert.deepEqual(info.order, ['0', '0', '0'], 'no CSS order shuffling');
    } finally { await ctx.close(); }
  }
});

// Other readouts share the .readout class. Put one of each in the page (same markup the app renders) and compare
// computed layout/style against the pre-T47 CSS. Scoped selector means they must be identical.
test('browser: .ev-readout, .ladder-readout and .calc-results are unchanged by T47 at every width', { skip }, async () => {
  const probe = () => p0.evaluate(() => {
    let host = document.getElementById('t47-probe');
    if (!host) {
      host = document.createElement('div'); host.id = 't47-probe'; host.className = 'card';
      const three = '<div><dt>A</dt><dd>$1,234.56</dd></div><div><dt>B</dt><dd class="be">52.4%</dd></div><div><dt>C</dt><dd class="win">$2,000.00</dd></div>';
      host.innerHTML = '<div class="ev-tool"><dl class="readout ev-readout" id="pr-ev">' + three + '</dl>' +
        '<dl class="readout ev-readout ladder-readout" id="pr-lad">' + three + '</dl></div>' +
        '<dl class="calc-results" id="pr-calc">' + three + '</dl>' +
        '<div id="parlay-out"><dl class="calc-results" id="pr-par">' + three + '</dl></div>';
      document.querySelector('#screen-calc').appendChild(host);
    }
    const out = {};
    for (const id of ['pr-ev', 'pr-lad', 'pr-calc', 'pr-par']) {
      const dl = document.getElementById(id);
      out[id] = { cols: getComputedStyle(dl).gridTemplateColumns, kids: [...dl.children].map((d) => { const r = d.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top - dl.getBoundingClientRect().top), Math.round(r.width), getComputedStyle(d).gridColumnStart, getComputedStyle(d).gridColumnEnd]; }) };
    }
    return out;
  });
  let p0;
  for (const width of [320, 390, 559, 560, 1280]) {
    const res = {};
    for (const which of ['old', 'new']) {
      const { ctx, p } = await open(width, which);
      p0 = p;
      try { res[which] = await probe(); } finally { await ctx.close(); }
    }
    assert.deepEqual(res.new, res.old, width + 'px');
  }
});

test('browser: real parlay-ladder and EV lesson readouts lay out identically to before T47 at 320 and 1280', { skip }, async () => {
  const grab = async (p) => {
    await p.evaluate(() => window.BL.ui.selectTab('start'));
    await p.click('.seg[data-tab="start"]');
    await p.click('[data-lesson-open="parlay-chances"]');
    const lad = await p.evaluate(() => { const dl = document.querySelector('#ladder-tool .readout'); const b = dl.getBoundingClientRect();
      return { cls: dl.className, cols: getComputedStyle(dl).gridTemplateColumns, kids: [...dl.children].map((d) => { const r = d.getBoundingClientRect(); return [d.querySelector('dt').textContent, Math.round(r.left - b.left), Math.round(r.top - b.top), Math.round(r.width)]; }) }; });
    await p.click('.lesson-back');
    const evId = await p.evaluate(() => { const r = window.BL.lessons.LESSONS.find((l) => l.tool === 'ev'); return r && r.id; });
    let ev = null;
    if (evId) {
      await p.click('[data-lesson-open="' + evId + '"]');
      await p.fill('#ev-odds', '+300'); await p.fill('#ev-pct', '55'); await p.fill('#ev-stake', '500');
      await p.locator('#ev-pct').dispatchEvent('input');
      ev = await p.evaluate(() => { const dl = document.querySelector('#ev-tool .readout'); if (!dl) return 'no readout'; const b = dl.getBoundingClientRect();
        return { cls: dl.className, text: dl.innerText.replace(/\s+/g, ' '), cols: getComputedStyle(dl).gridTemplateColumns, kids: [...dl.children].map((d) => { const r = d.getBoundingClientRect(); return [Math.round(r.left - b.left), Math.round(r.top - b.top), Math.round(r.width)]; }) }; });
    }
    return { lad, ev, evId, scrollW: await p.evaluate(() => document.documentElement.scrollWidth) };
  };
  for (const width of [320, 1280]) {
    const res = {};
    for (const which of ['old', 'new']) {
      const { ctx, p } = await open(width, which);
      try { res[which] = await grab(p); assert.deepEqual(p.errors, []); } finally { await ctx.close(); }
    }
    assert.ok(res.new.lad.kids.length >= 2, 'ladder readout rendered');
    assert.ok(res.new.evId, 'an EV lesson exists');
    assert.equal(typeof res.new.ev, 'object', 'EV readout rendered: ' + res.new.ev);
    assert.deepEqual(res.new, res.old, width + 'px');
    assert.ok(res.new.scrollW <= width, width + 'px no sideways scroll in lessons');
  }
});

test('browser: 280px (narrowest folding phone) — diagnostic only, Payout row still fits', { skip }, async (t) => {
  const { ctx, p } = await open(280);
  try {
    const s = await sweep(p, [500, 5]);
    t.diagnostic(`280px worst overflow ${s.worst.toFixed(1)}px; page scrollWidth ${s.scrollW}; bad ${JSON.stringify(s.bad.slice(0, 3))}`);
    const pay = s.bad.filter((b) => b.startsWith('ro-pay'));
    assert.deepEqual(pay, [], 'Payout fits even at 280px');
  } finally { await ctx.close(); }
});

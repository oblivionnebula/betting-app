// T47: Calculators slider tiles — the Payout number fits inside its tile. Under 560px the Payout tile takes its own
// full-width row below Odds and Must win; from 560px up the three tiles share one row (spec docs/specs/t47-payout-tile-fit.md).
// Served over http by test/serve.js; every outside request is blocked. Fixture data only. Run: node --test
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

let FILE, srv, browser;
async function setup() {
  if (browser) return;
  FILE = path.join(__dirname, '..', '.test-t47-' + process.pid + '.html');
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
  await ctx.route('**/*', (r) => (srv.isOwn(r.request().url()) ? r.continue() : r.abort()));
  await ctx.addInitScript(() => { try { localStorage.setItem('bl-age-ok', 'yes'); localStorage.setItem('fts-tip-dismissed', '1'); } catch (e) { /* none */ } });
  const p = await ctx.newPage();
  p.errors = [];
  p.on('pageerror', (e) => p.errors.push(String(e)));
  await p.goto(srv.urlFor(FILE));
  await p.evaluate(() => window.BL.ui.selectTab('calculators'));
  await p.evaluate(() => document.fonts.ready);
  return { ctx, p };
}

// Sets the sliders the way a drag does (value + input event).
function setSliders(p, oddsIndex, stake) {
  return p.evaluate(([oi, st]) => {
    const o = document.querySelector('#sl-odds'), s = document.querySelector('#sl-stake');
    o.value = oi; o.dispatchEvent(new Event('input', { bubbles: true }));
    s.value = st; s.dispatchEvent(new Event('input', { bubbles: true }));
  }, [oddsIndex, stake]);
}

// For each number: its right edge vs its tile's inner right edge (tile right minus right padding), plus tile boxes.
function measure(p) {
  return p.evaluate(() => {
    const out = {};
    for (const id of ['ro-odds', 'ro-be', 'ro-pay']) {
      const dd = document.getElementById(id), tile = dd.parentElement;
      const r = dd.getBoundingClientRect(), t = tile.getBoundingClientRect();
      // Text width, not the dd box: a block dd is always as wide as its tile even when the text runs past it.
      const range = document.createRange(); range.selectNodeContents(dd);
      const tr = range.getBoundingClientRect();
      const padR = parseFloat(getComputedStyle(tile).paddingRight);
      out[id] = { text: dd.textContent, textRight: tr.right, ddRight: r.right, innerRight: t.right - padR, scrollW: dd.scrollWidth, clientW: dd.clientWidth, top: t.top, bottom: t.bottom };
    }
    out.scrollWidth = document.documentElement.scrollWidth;
    out.innerWidth = window.innerWidth;
    return out;
  });
}

function assertFits(m, label) {
  for (const id of ['ro-odds', 'ro-be', 'ro-pay']) {
    const x = m[id];
    assert.ok(x.textRight <= x.innerRight + 0.5, `${label}: #${id} "${x.text}" right edge ${x.textRight.toFixed(1)} > tile inner edge ${x.innerRight.toFixed(1)}`);
    assert.ok(x.scrollW <= x.clientW, `${label}: #${id} "${x.text}" overflows its box (${x.scrollW} > ${x.clientW})`);
  }
}

for (const width of [320, 390, 1280]) {
  test(`browser ${width}px: +300 / $500 Payout "$2,000.00" fits its tile, no sideways scroll, right layout`, { skip }, async () => {
    const { ctx, p } = await open(width);
    try {
      await setSliders(p, 80, 500);
      assert.equal(await p.textContent('#ro-odds'), '+300');
      const m = await measure(p);
      assert.equal(m['ro-pay'].text, '$2,000.00'); // check 1
      assertFits(m, width + 'px +300/$500'); // check 2
      assert.ok(m.scrollWidth <= m.innerWidth, `no sideways scroll (${m.scrollWidth} > ${m.innerWidth})`); // check 3
      // check 4: two rows on phones, one row on desktop
      if (width < 560) {
        assert.equal(Math.round(m['ro-odds'].top), Math.round(m['ro-be'].top), 'Odds and Must win share row 1');
        assert.ok(m['ro-pay'].top >= m['ro-odds'].bottom, 'Payout tile sits below the Odds tile');
      } else {
        assert.equal(Math.round(m['ro-odds'].top), Math.round(m['ro-be'].top));
        assert.equal(Math.round(m['ro-odds'].top), Math.round(m['ro-pay'].top), 'all three tiles share one row');
      }
      assert.deepEqual(p.errors, []);
    } finally { await ctx.close(); }
  });
}

test('browser 320px: −300 / $500 ("$666.67") also fits every tile (check 5)', { skip }, async () => {
  const { ctx, p } = await open(320);
  try {
    await setSliders(p, 0, 500);
    assert.equal(await p.textContent('#ro-odds'), '−300');
    const m = await measure(p);
    assert.equal(m['ro-pay'].text, '$666.67');
    assertFits(m, '320px −300/$500');
    assert.deepEqual(p.errors, []);
  } finally { await ctx.close(); }
});

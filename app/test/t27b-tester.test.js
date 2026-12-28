// T27b tester extras (uncommitted): every underlined word on the Our Slip screen (team card, log form with 2 legs,
// saved card) and every "How they're doing" panel (Games + Our Picks) at 320/390 touch and 1280 mouse.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');
const { buildHtml } = require('../build.js');

let playwright = null;
try { playwright = require('playwright'); } catch (e) { playwright = null; }
const skip = playwright ? false : 'playwright not available';
const DATA_FILE = path.join(__dirname, 'fixtures', 'app-data.json');
const SAMPLE_FILE = path.join(__dirname, '..', 'samples', 'app-data.json');
const SLIPS_DIR = path.join(__dirname, 'fixtures', 'slips');

// For each visible word: centre is the word; touch tap area (≥44 wide, ≥1 line tall) points all return this word;
// no word's hit box intersects a neighbouring word / button / input.
function audit(args) {
  const [scope, touch] = args;
  const root = document.querySelector(scope);
  const words = Array.from(root.querySelectorAll('.term')).filter((e) => e.offsetParent);
  const problems = [];
  const info = [];
  const others = Array.from(root.querySelectorAll('.term, button, input, .q, a')).filter((e) => e.offsetParent);
  words.forEach((e) => {
    e.scrollIntoView({ block: 'center' });
    const r = e.getBoundingClientRect(); const cx = r.left + r.width / 2; const cy = r.top + r.height / 2;
    const cs0 = getComputedStyle(e); const lh = parseFloat(cs0.lineHeight) || parseFloat(cs0.fontSize) * 1.2;
    const name = e.textContent.trim() + '@' + (e.parentElement.className || e.parentElement.tagName);
    info.push([name, Math.round(r.width), Math.round(r.height)]);
    const hit = (x, y) => { const h = document.elementFromPoint(x, y); return !!h && e.contains(h); };
    if (!hit(cx, cy)) problems.push(name + ': centre covered by ' + (document.elementFromPoint(cx, cy) || {}).className);
    if (touch) {
      const dx = Math.max(21, r.width / 2 - 1); const dy = Math.max(lh, r.height) / 2 - 1;
      [[0, -dy], [0, dy], [-dx, 0], [dx, 0]].forEach(([x, y]) => { if (cx + x > 0 && cx + x < innerWidth && !hit(cx + x, cy + y)) problems.push(name + ': tap area misses ' + Math.round(x) + ',' + Math.round(y)); });
    }
    // hit area box (touch: max(w,44) x max(h,lh))
    const hw = touch ? Math.max(r.width, 44) : r.width; const hh = touch ? Math.max(r.height, lh) : r.height;
    const box = { l: cx - hw / 2, r: cx + hw / 2, t: cy - hh / 2, b: cy + hh / 2 };
    others.forEach((o) => {
      if (o === e || o.contains(e) || e.contains(o)) return;
      const s = o.getBoundingClientRect();
      if (box.l < s.right - 0.5 && s.left < box.r - 0.5 && box.t < s.bottom - 0.5 && s.top < box.b - 0.5) {
        // overlap counts only if the neighbour actually loses its own centre to this word
        const ox = s.left + s.width / 2, oy = s.top + s.height / 2; const h = document.elementFromPoint(ox, oy);
        if (h && e.contains(h)) problems.push(name + ' covers ' + (o.textContent.trim().slice(0, 20) || o.id || o.tagName));
      }
    });
  });
  return { n: words.length, problems, info, sw: document.documentElement.scrollWidth, iw: innerWidth };
}

test('T27b tester: all Our Slip words + every form panel, 320/390/1280', { skip }, async () => {
  const FILE = path.join(__dirname, '..', '.test-t27bt-' + process.pid + '.html');
  fs.writeFileSync(FILE, buildHtml({ dataFile: DATA_FILE, slipsDir: SLIPS_DIR }));
  const GFILE = path.join(__dirname, '..', '.test-t27bt-g-' + process.pid + '.html');
  fs.writeFileSync(GFILE, buildHtml({ dataFile: SAMPLE_FILE }));
  const browser = await playwright.chromium.launch();
  const report = [];
  try {
    for (const width of [320, 390, 1280]) {
      const touch = width < 900; const at = ' at ' + width;
      const context = await browser.newContext({ viewport: { width, height: 800 }, hasTouch: touch, isMobile: touch });
      await context.route('**/*', (r) => (r.request().url().startsWith('file:') ? r.continue() : r.abort()));
      await context.addInitScript(() => { try { localStorage.setItem('bl-age-ok', 'yes'); } catch (e) { /* none */ } });
      const page = await context.newPage();
      const errors = []; page.on('pageerror', (e) => errors.push(String(e)));
      await page.goto(pathToFileURL(FILE).href);
      // Add two slip legs, then the Our Slip screen with the log form open.
      await page.click('.tab[data-tab="learn"]'); await page.click('.seg[data-tab="games"]');
      const card = page.locator('.game-card[data-game="2026_12_DEN_PIT"]');
      await card.getByLabel('Add DEN ML to slip').click();
      await card.getByLabel('Add Over 37.5 to slip').click();
      await page.click('.tab[data-tab="ourslip"]');
      await page.click('#os-log'); await page.click('#os-use-slip'); await page.fill('#os-stake', '50');
      const a = await page.evaluate(audit, ['#screen-ourslip', touch]);
      report.push(width + ' form: ' + a.n + ' words ' + JSON.stringify(a.info));
      assert.deepEqual(a.problems, [], 'Our Slip words (form open)' + at);
      assert.ok(a.sw <= a.iw, 'Our Slip no sideways scroll' + at);
      // Enter on each word in the team card + form opens its meaning; Escape closes.
      const n = await page.locator('#screen-ourslip .term:visible').count();
      for (let i = 0; i < n; i++) {
        const w = page.locator('#screen-ourslip .term:visible').nth(i);
        await w.focus(); await page.keyboard.press('Enter');
        assert.ok(await page.locator('#sheet-backdrop').isVisible(), 'Enter opens meaning for word #' + i + at);
        await page.keyboard.press('Escape');
        assert.ok(!(await page.locator('#sheet-backdrop').isVisible()), 'Escape closes' + at);
      }
      // Tap/click every word opens.
      for (let i = 0; i < n; i++) {
        const w = page.locator('#screen-ourslip .term:visible').nth(i);
        if (!touch) { await page.mouse.move(2, 790); await page.waitForTimeout(400); } // move off the last word so its hover tip goes away
        const pt = await w.evaluate((e) => { e.scrollIntoView({ block: 'center' }); const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
        if (touch) await page.touchscreen.tap(pt.x, pt.y); else await page.mouse.click(pt.x, pt.y);
        assert.ok(await page.locator('#sheet-backdrop').isVisible(), 'tap opens meaning for word #' + i + at);
        await page.keyboard.press('Escape');
        // closing returns focus to the word, which shows its hover tip on desktop; clear it (pre-existing behaviour)
        await page.evaluate(() => document.activeElement && document.activeElement.blur()); await page.keyboard.press('Escape');
      }
      // Save, then check the saved card.
      await page.fill('#os-payout', '209.50');
      await page.click('#os-save');
      const b = await page.evaluate(audit, ['#screen-ourslip', touch]);
      report.push(width + ' saved: ' + b.n + ' words ' + JSON.stringify(b.info));
      assert.deepEqual(b.problems, [], 'Our Slip words (saved)' + at);
      assert.ok(b.sw <= b.iw, 'Our Slip saved no sideways scroll' + at);

      // Form panels on every Games card and every Our Picks card.
      const gp = await context.newPage(); gp.on('pageerror', (e) => errors.push(String(e)));
      await context.clock.setFixedTime(new Date('2026-12-02T12:00:00Z'));
      await gp.goto(pathToFileURL(GFILE).href);
      for (const seg of ['games', 'picks']) {
        await gp.click('.tab[data-tab="learn"]');
        const s = gp.locator('.seg[data-tab="' + seg + '"]');
        if (await s.isHidden()) { report.push(width + ' ' + seg + ': tab hidden'); continue; }
        await s.click();
        const res = await gp.evaluate((touchArg) => {
          const out = { panels: 0, bad: [], sw: document.documentElement.scrollWidth, iw: innerWidth };
          const top = (node) => { const g = document.createRange(); g.selectNodeContents(node); const rs = Array.from(g.getClientRects()).filter((x) => x.height > 0); return rs.length ? Math.min(...rs.map((x) => x.top)) : null; };
          document.querySelectorAll('.form-panel').forEach((p) => {
            if (!p.offsetParent) return; out.panels++;
            p.querySelectorAll('.form-table tbody tr').forEach((tr) => {
              const w = tr.querySelector('th .term'); if (!w) { out.bad.push('row without word'); return; }
              const wt = top(w); const r = w.getBoundingClientRect();
              if (r.width < 44 || r.height < 44) out.bad.push(w.textContent + ' ' + r.width + 'x' + r.height);
              tr.querySelectorAll('td').forEach((td) => { const t = top(td); if (t !== null && Math.abs(t - wt) > 2) out.bad.push(w.textContent + ' off by ' + (t - wt).toFixed(1)); });
            });
            p.querySelectorAll('h4 .term').forEach((w) => { const r = w.getBoundingClientRect(); if (r.width < 44 || r.height < 44) out.bad.push(w.textContent + ' ' + r.width + 'x' + r.height); });
            const els = Array.from(p.querySelectorAll('.term, button, .q, a')).filter((e) => e.offsetParent);
            els.forEach((x, i) => els.slice(i + 1).forEach((y) => {
              if (x.contains(y) || y.contains(x)) return;
              const r = x.getBoundingClientRect(), s2 = y.getBoundingClientRect();
              if (r.left < s2.right - 0.5 && s2.left < r.right - 0.5 && r.top < s2.bottom - 0.5 && s2.top < r.bottom - 0.5) out.bad.push('overlap ' + x.textContent.trim() + ' / ' + y.textContent.trim());
            }));
          });
          return out;
        }, touch);
        report.push(width + ' ' + seg + ': ' + res.panels + ' panels, problems ' + res.bad.length);
        assert.ok(res.panels >= 1, seg + ' panels' + at);
        assert.deepEqual(res.bad, [], seg + ' form panels' + at);
        assert.ok(res.sw <= res.iw, seg + ' no sideways scroll' + at);
        // tap first row word on first panel opens its meaning
        const w = gp.locator('.form-panel:visible th .term').first();
        const pt = await w.evaluate((e) => { e.scrollIntoView({ block: 'center' }); const r = e.getBoundingClientRect(); return { x: r.left + 10, y: r.top + r.height - 4 }; });
        // Wait out the double-tap window after the previous panel's tap: since T52 a word ignores the 2nd tap of a double tap.
        if (touch) await gp.waitForTimeout(600);
        if (touch) await gp.touchscreen.tap(pt.x, pt.y); else await gp.mouse.click(pt.x, pt.y);
        assert.ok(await gp.locator('#sheet-backdrop').isVisible(), seg + ' row word bottom-of-box tap opens meaning' + at);
        await gp.keyboard.press('Escape');
      }
      assert.deepEqual(errors, []);
      await context.close();
    }
  } finally {
    console.log(report.join('\n'));
    await browser.close();
    [FILE, GFILE].forEach((f) => { try { fs.unlinkSync(f); } catch (e) { /* gone */ } });
  }
});

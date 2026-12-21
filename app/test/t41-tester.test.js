// T41 (Tess): trying to break the practice journal note boxes (spec docs/specs/t40-practice-journal-notes.md).
// Counter vs cleanNote() with emoji / combined characters / big pastes / pastes mid-text, HTML everywhere,
// blank notes, storage that reads but won't write, bad saved notes, double taps, long unbroken notes at 320px,
// Our Slip untouched. Built file from frozen data; every outside request blocked. Skips without Playwright.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const S = require('../src/slip.js');

let playwright = null;
try { playwright = require('playwright'); } catch (e) { playwright = null; }
const skip = playwright ? false : 'playwright not available';

const { FILE_URL } = require('./fixture-app.js');

const WHY = 'Why I like it at this price', RISK = 'What could go wrong';
let browser;
test.before(async () => { if (playwright) browser = await playwright.chromium.launch(); });
test.after(async () => { if (browser) await browser.close(); });

async function open(opts) {
  opts = opts || {};
  const width = opts.width || 390, mobile = width < 600;
  const context = await browser.newContext({ viewport: { width, height: 844 }, hasTouch: mobile, isMobile: mobile });
  const outside = [];
  await context.route('**/*', (route) => {
    const u = route.request().url();
    if (u.startsWith('file:')) return route.continue();
    outside.push(u);
    return route.abort();
  });
  await context.addInitScript(() => {
    window.__copied = null;
    try { Object.defineProperty(navigator, 'clipboard', { value: { writeText: (t) => { window.__copied = t; return Promise.resolve(); } } }); } catch (e) { /* ignore */ }
    try { Object.defineProperty(window, 'isSecureContext', { value: true }); } catch (e) { /* ignore */ }
  });
  if (opts.init) await context.addInitScript(opts.init.fn, opts.init.arg);
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('dialog', (d) => { errors.push('dialog: ' + d.message()); d.dismiss(); });
  await page.goto(FILE_URL);
  if (await page.locator('#age-gate').isVisible()) await page.click('#age-yes');
  return { page, context, errors, outside };
}
async function addLeg(page) {
  await page.click('.seg[data-tab="games"]');
  await page.locator('.game-card[data-game="2026_12_DEN_PIT"]').getByLabel('Add PIT +4.5 to slip').click();
}
async function addLegAndOpenSlip(page) { await addLeg(page); await page.click('#slip-pill'); }
async function openTickets(page) {
  await page.click('.tab[data-tab="progress"]');
  await page.click('.seg[data-tab="tickets"]');
}
async function noSideScroll(page, where) {
  const sw = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
  assert.ok(sw[0] <= sw[1], where + ': scrollWidth ' + sw[0] + ' > ' + sw[1]);
}
async function copied(page) {
  await page.evaluate(() => { window.__copied = null; });
  await page.click('#tk-copy');
  await page.waitForFunction(() => window.__copied !== null);
  return page.evaluate(() => window.__copied);
}
// Every outside request is blocked anyway; the only one the app tries is the existing live-score feed, and no note text goes out.
const SCORES = 'https://site.api.espn.com/apis/site/v2/sports/football/nfl/scoreboard';
function notesStayHome(outside) {
  for (const u of outside) {
    assert.equal(u, SCORES, 'unexpected outside request (or note text sent): ' + u);
  }
}
const savedList = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('fts.tickets.v1') || '[]'));

test('Tess T41 check 3: counter always equals the box length, never > 200, and cleanNote keeps whatever the box allows', { skip }, async () => {
  const { page, context, errors, outside } = await open({ width: 390 });
  await addLegAndOpenSlip(page);
  const box = page.locator('#slip-note-why');
  const check = async (what) => {
    const v = await box.inputValue();
    assert.ok(v.length <= 200, what + ': length ' + v.length);
    assert.equal(await page.textContent('#slip-note-why-count'), v.length + '/200', what);
    assert.ok(!/[\uD800-\uDBFF]$/.test(v), what + ': ends in half an emoji');
    assert.ok(!/[\r\n]/.test(v), what + ': still has a line break');
    if (v.trim()) assert.deepEqual(S.cleanNote({ why: v }), { why: v.trim(), risk: null }, what);
    return v;
  };
  const insertAt = async (start, value, text) => {
    await box.fill(start);
    await box.evaluate((e, at) => { e.focus(); e.setSelectionRange(at, at); }, value);
    await page.keyboard.insertText(text);
  };
  // Paste of 500 characters into an empty box.
  await box.fill(''); await box.focus();
  await page.evaluate(() => document.execCommand('insertText', false, 'p'.repeat(500)));
  assert.equal((await check('paste 500')).length, 200);
  // Paste in the middle of existing text: only what fits goes in, and the text after the caret is kept.
  await insertAt('a'.repeat(95) + 'b'.repeat(95), 95, 'X'.repeat(30));
  assert.equal(await check('paste mid-text'), 'a'.repeat(95) + 'X'.repeat(10) + 'b'.repeat(95));
  // Emoji that doesn't fit at 199 is not cut in half.
  await insertAt('a'.repeat(199), 199, '🏈');
  assert.equal((await check('emoji at 199')).length, 199);
  // Combined characters (accent marks, ZWJ family, flags, skin tones) at and around the limit.
  for (const s of ['e\u0301'.repeat(120), '👨‍👩‍👧'.repeat(30), '🇺🇸'.repeat(60), '👍🏽'.repeat(60), 'ñ'.repeat(250)]) {
    await box.fill(''); await box.focus(); await page.keyboard.insertText(s);
    await check('combined ' + JSON.stringify(s.slice(0, 4)));
  }
  // Leading/trailing spaces count in the box, are trimmed on the ticket.
  await box.fill('  Their QB is back  ');
  assert.equal(await page.textContent('#slip-note-why-count'), '20/200');
  // Enter key: a space, not a new line.
  await box.fill('one'); await box.press('End'); await box.press('Enter'); await page.keyboard.type('two');
  assert.equal(await check('enter'), 'one two');
  // 200 emoji code units go all the way to the saved ticket untouched.
  await box.fill(''); await box.focus(); await page.keyboard.insertText('🏈'.repeat(150));
  const full = await check('150 footballs');
  assert.equal(full.length, 200);
  await page.click('#slip-make');
  await page.click('#tk-save');
  const saved = await savedList(page);
  assert.deepEqual(saved[0].note, { why: full, risk: null });
  assert.deepEqual(errors, []);
  notesStayHome(outside);
  await context.close();
});

const NASTY = '</textarea><img src=x onerror="window.__xss=1"><script>window.__xss=2</script>&amp;"\'`';
test('Tess T41 check 4: HTML/script in notes shows literally in the box after a re-draw, the ticket, the card and Copy as text', { skip }, async () => {
  const { page, context, errors, outside } = await open({ width: 390 });
  await addLegAndOpenSlip(page);
  await page.fill('#slip-note-why', NASTY);
  await page.fill('#slip-note-risk', '<b>hi</b>');
  // Re-draw the slip (bet type) so the draft is written back into the textarea's HTML.
  await page.click('.mode-btn[data-mode="singles"]');
  assert.equal(await page.inputValue('#slip-note-why'), NASTY);
  assert.equal(await page.inputValue('#slip-note-risk'), '<b>hi</b>');
  await page.click('#slip-make');
  const sheetNotes = await page.innerText('#sheet .tk-notes');
  assert.ok(sheetNotes.includes(WHY + ': ' + NASTY), sheetNotes);
  assert.ok(sheetNotes.includes(RISK + ': <b>hi</b>'), sheetNotes);
  assert.equal(await page.locator('#sheet .tk-notes b, #sheet .tk-notes img, #sheet .tk-notes script').count(), 0);
  const text = await copied(page);
  assert.ok(text.includes('\n' + WHY + ': ' + NASTY + '\n'), text);
  await page.click('#tk-save');
  await page.click('#sheet-close');
  await openTickets(page);
  const card = await page.innerText('.my-ticket .tk-notes');
  assert.ok(card.includes(WHY + ': ' + NASTY), card);
  assert.equal(await page.locator('.my-ticket .tk-notes b, .my-ticket .tk-notes img, .my-ticket .tk-notes script').count(), 0);
  assert.equal(await page.evaluate(() => window.__xss), undefined);
  assert.deepEqual(errors, []);
  notesStayHome(outside);
  await context.close();
});

test('Tess T41 check 4/5: notes saved in storage by hand (HTML, wrong types, too long) never run and never break the list', { skip }, async () => {
  const base = S.makeTicket([S.lineLeg({ id: '2026_12_DEN_PIT', away: 'DEN', home: 'PIT', kickoff: '2026-11-27T20:00:00Z', spread: -4.5,
    awaySpreadOdds: -118, homeSpreadOdds: -102 }, 'spread', 'HOME')], 'singles', '10', new Date(2026, 10, 20, 10), () => 0.1).ticket;
  const mk = (n, note) => { const t = Object.assign({}, base, { no: 'FTS-2026-11-20-00' + n }); if (note !== undefined) t.note = note; return t; };
  const list = [
    mk('01', { why: '<img src=x onerror="window.__xss=1">', risk: '  ' }),
    mk('02', 'just a string'), mk('03', { why: 5 }), mk('04', ['x']), mk('05', null),
    mk('06', { why: 'y'.repeat(201) }), mk('07', { why: '   ', risk: '' }), mk('08'),
  ];
  const seed = (raw) => { localStorage.setItem('fts.tickets.v1', raw); };
  const { page, context, errors, outside } = await open({ width: 320, init: { fn: seed, arg: JSON.stringify(list) } });
  await openTickets(page);
  assert.equal(await page.locator('.my-ticket').count(), 8);
  assert.equal(await page.locator('.my-ticket .tk-notes').count(), 1);
  const t = await page.innerText('.my-ticket .tk-notes');
  assert.ok(t.includes(WHY + ': <img src=x onerror="window.__xss=1">'), t);
  assert.ok(!t.includes(RISK), 'blank risk shows no line: ' + t);
  assert.equal(await page.locator('.tk-notes img').count(), 0);
  await page.waitForTimeout(200);
  assert.equal(await page.evaluate(() => window.__xss), undefined);
  await noSideScroll(page, 'tickets 320');
  assert.deepEqual(errors, []);
  notesStayHome(outside);
  await context.close();
});

test('Tess T41 checks 1/2: one blank (spaces) + one filled, and both blank, at 320px', { skip }, async () => {
  const { page, context, errors } = await open({ width: 320 });
  await addLegAndOpenSlip(page);
  await page.fill('#slip-note-why', '   \t ');
  await page.fill('#slip-note-risk', '  Wind over 20 mph ');
  await page.click('#slip-make');
  const t = (await page.innerText('#sheet .tk-notes')).replace(/\s+/g, ' ').trim();
  assert.equal(t, 'What I wrote ' + RISK + ': Wind over 20 mph');
  const text = await copied(page);
  assert.ok(!text.includes(WHY), text);
  await page.click('#tk-save');
  await page.click('#sheet-back');
  await page.fill('#slip-note-why', '     ');
  await page.click('#slip-make');
  assert.equal(await page.locator('#sheet .tk-notes').count(), 0);
  await page.click('#tk-save');
  const saved = await savedList(page);
  assert.deepEqual(saved.map((x) => x.note), [{ why: null, risk: 'Wind over 20 mph' }, undefined]);
  assert.deepEqual(errors, []);
  await context.close();
});

for (const width of [320, 390, 1280]) {
  test('Tess T41 check 6 at ' + width + 'px: two 200-character unbroken notes fit (slip, ticket, card) with no sideways scroll', { skip }, async () => {
    const { page, context, errors } = await open({ width });
    await addLegAndOpenSlip(page);
    const long = 'W'.repeat(200), url = 'https://example.invalid/' + 'q'.repeat(176);
    await page.fill('#slip-note-why', long);
    await page.fill('#slip-note-risk', url);
    await noSideScroll(page, 'slip');
    const fits = async (sel) => page.$$eval(sel, (els) => els.every((e) => e.scrollWidth <= e.clientWidth + 1 && e.getBoundingClientRect().right <= document.documentElement.clientWidth + 0.5));
    assert.ok(await fits('.slip-note'), 'note boxes fit');
    await page.click('#slip-make');
    await noSideScroll(page, 'ticket');
    assert.ok(await fits('#sheet .tk-notes, #sheet .tk-notes li'), 'ticket notes fit');
    await page.click('#tk-save');
    await page.click('#sheet-close');
    await openTickets(page);
    await noSideScroll(page, 'card');
    assert.ok(await fits('.my-ticket .tk-notes, .my-ticket .tk-notes li'), 'card notes fit');
    assert.deepEqual(errors, []);
    await context.close();
  });
}

test('Tess T41: double-tap on Make my ticket and on Save makes exactly one saved ticket with the note', { skip }, async () => {
  const { page, context, errors } = await open({ width: 390 });
  await addLegAndOpenSlip(page);
  await page.fill('#slip-note-why', 'Their QB is back');
  await page.locator('#slip-make').dblclick();
  await page.locator('#tk-save').dblclick();
  await page.locator('#tk-save').click({ force: true });
  const saved = await savedList(page);
  assert.equal(saved.length, 1);
  assert.deepEqual(saved[0].note, { why: 'Their QB is back', risk: null });
  await page.click('#sheet-close');
  await openTickets(page);
  assert.equal(await page.locator('.my-ticket').count(), 1);
  assert.deepEqual(errors, []);
  await context.close();
});

test('Tess T41 check 5: storage that reads but refuses to write (full) still makes and shows a ticket with notes', { skip }, async () => {
  const full = () => { Storage.prototype.setItem = function () { throw new DOMException('full', 'QuotaExceededError'); }; };
  const { page, context, errors } = await open({ width: 390, init: { fn: full } });
  await addLegAndOpenSlip(page);
  await page.fill('#slip-note-why', 'Their QB is back');
  await page.click('#slip-make');
  await page.click('#tk-save');
  await page.click('#sheet-close');
  await openTickets(page);
  assert.ok((await page.innerText('.my-ticket .tk-notes')).includes(WHY + ': Their QB is back'));
  assert.deepEqual(errors, []);
  await context.close();
});

test('Tess T41: Our Slip tab has no journal boxes and shows no "What I wrote"', { skip }, async () => {
  const { page, context, errors } = await open({ width: 390 });
  await addLeg(page);
  await page.click('#slip-pill');
  await page.fill('#slip-note-why', 'Their QB is back');
  await page.click('#sheet-close');
  await page.click('.tab[data-tab="ourslip"]');
  await page.waitForSelector('#ourslip-mine');
  assert.equal(await page.locator('#ourslip-mine .slip-note, #ourslip-team .slip-note, #ourslip-mine .tk-notes, #ourslip-team .tk-notes').count(), 0);
  assert.doesNotMatch(await page.innerText('main'), /What I wrote|Their QB is back/);
  assert.deepEqual(errors, []);
  await context.close();
});

// Found 2026-12-21: notes vanish if you make a ticket, then tap Back without saving (e.g. to change the stake).
test('Tess T41: Back from an unsaved ticket keeps what I typed in the note boxes', { skip }, async () => {
  const { page, context } = await open({ width: 390 });
  await addLegAndOpenSlip(page);
  await page.fill('#slip-note-why', 'Their QB is back');
  await page.fill('#slip-note-risk', 'Wind over 20 mph');
  await page.click('#slip-make');
  await page.click('#sheet-back');
  try {
    assert.equal(await page.inputValue('#slip-note-why'), 'Their QB is back');
    assert.equal(await page.inputValue('#slip-note-risk'), 'Wind over 20 mph');
  } finally { await context.close(); }
});

// ---- Re-test of Bianca's fix (965dee7) ----
const caret = (loc) => loc.evaluate((e) => [e.selectionStart, e.selectionEnd]);
async function setCaret(loc, a, b) { await loc.evaluate((e, r) => { e.focus(); e.setSelectionRange(r[0], r[1]); }, [a, b === undefined ? a : b]); }

test('Tess T41 re-test: Enter and multi-line pastes mid-text become one space and the cursor stays where you were typing', { skip }, async () => {
  const { page, context, errors } = await open({ width: 390 });
  await addLegAndOpenSlip(page);
  const box = page.locator('#slip-note-why');
  // Enter in the middle.
  await box.fill('onetwo'); await setCaret(box, 3); await page.keyboard.press('Enter');
  assert.equal(await box.inputValue(), 'one two');
  assert.deepEqual(await caret(box), [4, 4]);
  await page.keyboard.type('X');
  assert.equal(await box.inputValue(), 'one Xtwo');
  // Enter next to spaces: spaces around the break fold into one.
  await box.fill('one  two'); await setCaret(box, 4); await page.keyboard.press('Enter');
  assert.equal(await box.inputValue(), 'one two');
  assert.deepEqual(await caret(box), [4, 4]);
  // Multi-line paste (blank lines, tabs) in the middle. (Windows CRLF is tested with a real Ctrl+V below:
  // Playwright's insertText keeps the \r, which a real paste doesn't, and then Chrome's caret count is off.)
  await box.fill('startend'); await setCaret(box, 5);
  await page.keyboard.insertText('a \n\n\tb\nc');
  assert.equal(await box.inputValue(), 'starta b cend');
  assert.deepEqual(await caret(box), [10, 10]);
  await page.keyboard.type('!');
  assert.equal(await box.inputValue(), 'starta b c!end');
  // Paste over a selection.
  await box.fill('keep REPLACE keep'); await setCaret(box, 5, 12);
  await page.keyboard.insertText('x\ny');
  assert.equal(await box.inputValue(), 'keep x y keep');
  assert.deepEqual(await caret(box), [8, 8]);
  // Mid-text paste that overflows 200 with line breaks: never > 200, counter agrees, cursor inside the box, text after the cursor kept.
  await box.fill('a'.repeat(95) + 'b'.repeat(95)); await setCaret(box, 95);
  await page.keyboard.insertText('L1\nL2\nL3\nL4\nL5');
  const v = await box.inputValue();
  assert.ok(v.length <= 200, 'length ' + v.length);
  assert.ok(v.endsWith('b'.repeat(95)), v);
  assert.ok(!/\n/.test(v), v);
  assert.equal(await page.textContent('#slip-note-why-count'), v.length + '/200');
  // (Cursor after an overflowing paste is checked with a real Ctrl+V below; Playwright's insertText puts it 4 too far on its own.)
  assert.deepEqual(errors, []);
  await context.close();
});

test('Tess T41 re-test: Back, edit, Make again, Save keeps the edited note; X without saving keeps the boxes; Save empties them', { skip }, async () => {
  const { page, context, errors } = await open({ width: 390 });
  await addLegAndOpenSlip(page);
  await page.fill('#slip-note-why', 'First thought');
  await page.click('#slip-make');
  await page.click('#sheet-back');
  assert.equal(await page.inputValue('#slip-note-why'), 'First thought');
  await page.fill('#slip-note-why', 'Second thought');
  await page.fill('#slip-stake', '25');
  await page.click('#slip-make');
  assert.ok((await page.innerText('#sheet .tk-notes')).includes(WHY + ': Second thought'));
  // Close without saving: nothing saved, the note is still in the box next time.
  await page.click('#sheet-close');
  assert.equal((await savedList(page)).length, 0);
  await page.click('#slip-pill');
  assert.equal(await page.inputValue('#slip-note-why'), 'Second thought');
  assert.equal(await page.textContent('#slip-note-why-count'), '14/200');
  await page.click('#slip-make');
  await page.click('#tk-save');
  await page.click('#sheet-back');
  assert.equal(await page.inputValue('#slip-note-why'), '');
  assert.equal(await page.textContent('#slip-note-why-count'), '0/200');
  const saved = await savedList(page);
  assert.equal(saved.length, 1);
  assert.deepEqual(saved[0].note, { why: 'Second thought', risk: null });
  assert.deepEqual(errors, []);
  await context.close();
});

test('Tess T41 re-test: Clear, or removing the last leg, means an old note never shows up on a new slip', { skip }, async () => {
  const { page, context, errors } = await open({ width: 390 });
  const other = () => page.locator('.game-card:not([data-game="2026_12_DEN_PIT"]) .slip-add').first();
  await addLegAndOpenSlip(page);
  await page.fill('#slip-note-why', 'PIT reason');
  await page.fill('#slip-note-risk', 'PIT risk');
  await page.click('#slip-clear');
  await page.click('#sheet-close');
  await other().click();
  await page.click('#slip-pill');
  assert.equal(await page.inputValue('#slip-note-why'), '');
  assert.equal(await page.inputValue('#slip-note-risk'), '');
  assert.equal(await page.textContent('#slip-note-why-count'), '0/200');
  // Remove the last leg.
  await page.fill('#slip-note-risk', 'NO risk');
  await page.click('.slip-remove');
  await page.click('#sheet-close');
  await page.locator('.game-card[data-game="2026_12_DEN_PIT"]').getByLabel('Add PIT +4.5 to slip').click();
  await page.click('#slip-pill');
  assert.equal(await page.inputValue('#slip-note-risk'), '');
  // Removing one of two legs keeps the note.
  await page.fill('#slip-note-why', 'Two-leg note');
  await page.click('#sheet-close');
  await other().click();
  await page.click('#slip-pill');
  await page.locator('.slip-remove').first().click();
  assert.equal(await page.inputValue('#slip-note-why'), 'Two-leg note');
  // The hint is read with each box.
  for (const id of ['slip-note-why', 'slip-note-risk']) {
    assert.deepEqual((await page.getAttribute('#' + id, 'aria-describedby')).split(' '), ['slip-notes-hint', id + '-count']);
  }
  assert.equal(await page.locator('#slip-notes-hint').count(), 1);
  assert.deepEqual(errors, []);
  await context.close();
});

test('Tess T41 re-test: a real Ctrl+V of Windows text (CRLF) mid-text gives one space per break and the right cursor', { skip }, async () => {
  const context = await browser.newContext({ viewport: { width: 1280, height: 844 } });
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await context.route('**/*', (route) => (route.request().url().startsWith('file:') ? route.continue() : route.abort()));
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(FILE_URL);
  if (await page.locator('#age-gate').isVisible()) await page.click('#age-yes');
  await addLegAndOpenSlip(page);
  const box = page.locator('#slip-note-why');
  await page.evaluate(() => navigator.clipboard.writeText('a \r\n\r\n\tb\r\nc'));
  await box.fill('startend'); await setCaret(box, 5);
  await page.keyboard.press('Control+V');
  assert.equal(await box.inputValue(), 'starta b cend');
  assert.deepEqual(await caret(box), [10, 10]);
  await page.keyboard.type('!');
  assert.equal(await box.inputValue(), 'starta b c!end');
  assert.equal(await page.textContent('#slip-note-why-count'), '14/200');
  // Overflowing multi-line paste mid-text: cut at 200, breaks become spaces, cursor right after the pasted part.
  await page.evaluate(() => navigator.clipboard.writeText('L1\r\nL2\r\nL3\r\nL4\r\nL5'));
  await box.fill('a'.repeat(95) + 'b'.repeat(95)); await setCaret(box, 95);
  await page.keyboard.press('Control+V');
  const v = await box.inputValue();
  assert.ok(v.length <= 200 && v.startsWith('a'.repeat(95)) && v.endsWith('b'.repeat(95)) && !/[\r\n]/.test(v), JSON.stringify(v));
  assert.equal(await page.textContent('#slip-note-why-count'), v.length + '/200');
  assert.deepEqual(await caret(box), [v.length - 95, v.length - 95]);
  assert.deepEqual(errors, []);
  await context.close();
});

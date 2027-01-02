# T42 — Hover box doesn't block the next line of words (desktop)

Planner: Paige, night 2026-12-21. Source: BOARD.md T31 "Still open: 'Tap for more' can cover part of the word below; `tip.anchor` not in the setup object" (follow-up of T29). Designer (Dahlia) owns the placement; this spec gives the default.

## The problem (today)
On a computer (mouse), hovering an underlined word shows a small box with its meaning and a "Tap for more" button. The box is always drawn **6px below the word** (`showTip()` in `app/src/ui.js`, ~line 386). It is about 300px wide and 3–5 lines tall, so it sits on top of the next line or two of text.

If you read down the page and move the mouse from that word to an underlined word on the next line, the pointer lands on the box first. The box stays open (the mouse is "on" it), and the word underneath can't be hovered or clicked until you move off the box. T29 fixed the Escape case; this is the normal hover case.

## Who uses it
Anyone on a laptop or desktop: Nebula preparing a video, viewers on the public site. Phones (tap) and keyboard users are not affected by where the box sits, but they must not get worse.

## What it does
When the box opens from a hover or keyboard focus, place it **above** the word if there is room. Otherwise keep it **below**, as today.

- "Room above" means the box's top edge stays at or below the bottom of the sticky top bar (`.topbar`). The box sits above the top bar (z-index 40 vs 15), so it must not hide it. Use the visible viewport, not the whole page.
- The gap between word and box stays 6px, and the left/right placement stays as it is today.
- Measure the box height after its text and width are set and before you position it, so the placement uses the real height.
- No change to the text, colours, size, the 250ms hide delay, Escape/T29 behaviour or the touch flow.
- Tidy (from T31): add `anchor: null` to the `tip = {...}` setup object in `ui.js`.
- Rebuild `app/index.html` the usual way, so the downloadable file has the change.

Why "above" is the default: people read down the page, so the next words they reach for are below. The line above has usually been read already. If Dahlia prefers a different placement that meets the checks below (for example to the side on wide screens), she can change it. The checks are what count.

## Steps (what a tester does)
1. Open the app at 1280×800 with a mouse. Go to a screen with underlined words on two lines in a row, one under the other (for example a Betting 101 lesson's bullets, or the Calculators intro).
2. Hover a word in the upper line and look at where the box is.
3. Move the mouse straight down to the underlined word on the next line and click it.
4. Scroll so an underlined word sits just under the top bar, then hover it.
5. Hover a word, move onto the box, and click "Tap for more".

## Acceptance checks
1. **When I** hover an underlined word that has room above it at 1280px, **I see** the hover box with its bottom edge above the word's top edge (box bottom ≤ word top), not over the line below.
2. **When I** move the mouse from that word straight down to an underlined word on the next line and click once, **I see** that second word's meaning sheet open on the first click. Before this fix it took more than one click.
3. **When I** hover an underlined word right under the sticky top bar (no room above), **I see** the box below the word as before, and it never covers the top bar (box top ≥ top bar bottom).
4. **When I** hover a word and then move onto the box and click "Tap for more", **I see** that word's meaning sheet open. Check slow and fast moves, as in T29's move-speed test.
5. **When I** press Escape after opening a word's meaning, or switch tabs, **I see** the box stay hidden exactly as T29 requires. All existing T27/T29/T30/T31 tooltip tests still pass unchanged.
6. **When I** use the keyboard (Tab onto a word) at 390px and 1280px, **I see** the box fully on screen (not cut off at the left, right or top), and with touch at 390px the tap flow is the same as before.

## Out of scope
- Any change to the box's wording, look, size or the "Tap for more" label.
- The touch/phone flow (first tap shows the box, second tap or "Tap for more" opens the sheet).
- The UFC "Winner not matched" chip width at 320px (U2c follow-up). That is a separate task if wanted.
- Explainer videos in the box (T9), the AI helper (T13).
- No data, prices or network calls. No EndzoneAPI. Nothing is saved.

## Notes for the Builder
- Only `app/src/ui.js` (`showTip` plus the setup object), the rebuilt `app/index.html`, and a new test file, e.g. `app/test/t42-tooltip-above.test.js`. No CSS change is expected.
- **Do not start until T41 is merged into the branch.** T41 is in `app/` tonight, so this task waits its turn.
- Browser tests: measure with `getBoundingClientRect()` for checks 1, 3 and 6. Move the mouse in real steps (`page.mouse.move(x, y, { steps })`) for checks 2 and 4. Don't click raw coordinates while a box might be moving (see T30).

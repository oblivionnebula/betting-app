# T44 — Meaning box never runs off the bottom of the screen

Planner: Paige, night 2026-12-22. Source: BOARD.md T42 follow-up and report 2026-12-21: "a box opening below a word near the bottom of the screen can still run off the bottom (was already so)." Builds on `docs/specs/t42-hover-box-above.md`. Designer (Dahlia) owns the placement; this spec gives the default.

## The problem (today)
`showTip()` in `app/src/ui.js` (~line 386) places the meaning box (`#tooltip`, `position: absolute`, z-index 40):
- **Hover mode** (mouse on a computer: `(hover: hover) and (pointer: fine)` and the last press wasn't a finger): 6px **above** the word if it fits under the sticky top bar, otherwise 6px **below**.
- **Non-hover mode** (phones, touch, keyboard on a phone, a finger on a touchscreen laptop): always 6px **below**.

Nothing checks the bottom. So in non-hover mode a word near the bottom of the window gets a box that is cut off by the window edge or hidden under the fixed bottom tab bar (`.tabbar`, z-index 20, which the box covers). In a short window (laptop with a small browser window, phone turned sideways) the same happens in hover mode for a word right under the top bar.

Left and right are already safe: width is `min(300, page width − 16)` and `left` is clamped to 8px from each side. That rule stays; this task only adds a check for it.

## Who uses it
Keyboard users and anyone on a phone or touchscreen who opens a word near the bottom of the screen; computer users with a short window. Nebula preparing videos on either.

## What it does
Define the **free band**: the part of the visible window between
- **top limit** = bottom of the sticky top bar `.topbar` (exactly as T42, at least 0), and
- **bottom limit** = the smaller of the window's visible height (`document.documentElement.clientHeight`) and the top edge of every visible fixed bar at the bottom: `.tabbar`, and `.slip-dock` when it is showing. "Visible" = not `hidden` and its `getBoundingClientRect()` has height > 0 (don't use `offsetParent`; it is null for fixed elements).

`roomAbove = word top − 6 − top limit`, `roomBelow = bottom limit − (word bottom + 6)`. `h` = the box's real height, measured after text and width are set (as T42).

Placement, in order:
1. **Hover mode:** above if `h ≤ roomAbove` (unchanged); else below if `h ≤ roomBelow` (unchanged); else step 3.
2. **Non-hover mode:** below if `h ≤ roomBelow` (unchanged, so phones keep today's look); else **above** if `h ≤ roomAbove` (new); else step 3.
3. **Neither side fits (new):** put the box on the side with more room, 6px from the word as usual, and give it `max-height` = that room (px) with `overflow-y: auto`, so it stays inside the free band and scrolls inside. It never covers the word, the top bar or the bottom bars.

Every time `showTip()` runs it first clears `max-height` and `overflow-y` (set to `''`) before measuring, so a scroll-limited box never leaves the next box short.

Unchanged: the 6px gap, width and left/right rule, text, colours, font, the "Tap for more" button, the 250ms hide delay, Escape / tab-switch / wheel behaviour (T29), the hover test (T42 / DESIGN.md), and the touch tap flow (tap on a word opens its meaning sheet). The box does not move when the page scrolls while it is open (today's behaviour).

## Steps (what a tester does)
1. Phone size (390×844, touch), Tab with a keyboard to an underlined word that sits just above the bottom tab bar.
2. Same on a word at the top and in the middle of the screen.
3. Computer (1280×800, mouse), hover words at the top, middle and bottom.
4. Make the window very short (about 260px tall) and open a word with a long meaning.
5. Scroll halfway down a long lesson and repeat 1–3.

## Acceptance checks
"Inside the band" means: box top ≥ top limit − 1 and box bottom ≤ bottom limit + 1 (1px for rounding). All boxes are also inside left/right: box left ≥ 7 and box right ≤ page width − 7.

1. **When I** keyboard-focus an underlined word just above the bottom tab bar in non-hover mode at 320×568 and 390×844 (Playwright `isMobile: true, hasTouch: true`), **I see** the box **above** the word (box bottom = word top − 6, ±1), inside the band, not cut off and not over the tab bar. Before this fix it ran under the tab bar or off the screen.
2. **When I** keyboard-focus a word near the top and one in the middle at 320 and 390 in non-hover mode, **I see** the box **below** the word exactly as today (box top = word bottom + 6, ±1) with no `max-height` set (`style.maxHeight === ''`). The phone look hasn't changed.
3. **When I** hover with a mouse at 1280×800 a word at the top (right under the top bar), in the middle and near the bottom, **I see** below / above / above as T42 says, each inside the band. All T42 tests (`t42-tooltip-above.test.js`, `t42-tester.test.js`) and the T27/T29/T30/T31 tooltip tests still pass unchanged.
4. **When I** open a word in a window so short that neither side fits (1280×260 mouse and 390×260 non-hover; the test first asserts `h > roomAbove` and `h > roomBelow` so it really is this case; pick the word with the longest meaning on the screen), **I see** the box on the side with more room, inside the band, not overlapping the word's rectangle, and scrollable (`scrollHeight > clientHeight`). Scrolling the box to its end and clicking "Tap for more" opens **that** word's meaning sheet. Opening a second word that has room afterwards shows a full box with `style.maxHeight === ''`.
5. **When I** scroll a long lesson so `scrollY > 300` and repeat checks 1–3 on words visible there, **I see** the same results (proves the page scroll is counted correctly).
6. **When I** open the words furthest left and furthest right on a screen at 320, 390 and 1280 (mouse at 1280, keyboard in non-hover mode at 320/390), **I see** the box fully inside the left/right edges (no change expected; this guards it). No page errors, and no outside network requests.

## Out of scope
- Moving the box while the page scrolls; repositioning on window resize.
- Any change to wording, look, size, the "Tap for more" label or the touch tap flow.
- Placing the box to the side of the word.
- No data, prices or network calls. No EndzoneAPI. Nothing is saved.

## Notes for the Builder
- Only `app/src/ui.js` (`showTip`, plus one small helper for the bottom limit if wanted), the rebuilt `app/index.html` (build the usual way), and a new test file `app/test/t44-tooltip-edges.test.js` copying the T42 test setup (local server, outside requests blocked, fixture data). No CSS change expected (set `max-height`/`overflow-y` inline).
- Measure with `getBoundingClientRect()`. Don't click raw coordinates while a box might be moving (see T30); use real mouse moves (`page.mouse.move(x, y, { steps })`).
- For check 1, find the word by scanning visible `.term` elements for the one whose bottom is closest to (but above) the tab bar's top with `roomBelow < h`; assert that precondition so the test fails loudly if the screen layout changes.

## Open questions
None for Nebula: this keeps phones' look and only changes boxes that are cut off today. For Dahlia (design, not product): whether the box may cover the bottom tab bar. Default here: no, treat it like the top bar.

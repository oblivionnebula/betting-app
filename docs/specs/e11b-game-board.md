# Spec E11b: Pick a line from a made-up game board

**What:** a small made-up board of 3 games at the top of the "Same bet, two lines" card (E11). Tapping a line fills **Bet**, **Line A** and **Price for line A**, then puts the cursor in **Line B**. **Who:** beginners who don't know what a "line" looks like yet, and Nebula on camera.

Follows `docs/specs/e11-price-compare-v2.md` (E11) and its ground rules: made-up teams and prices only, no real sportsbook names, no outside calls, nothing saved, nothing goes in the practice slip, 44px targets, keyboard works, short bullets.

**Not in E11b:** no change to the E11 math (`parseLine`, `compareLines`, result table, learning box), no change to "Compare two prices", no weather (see Q3), no new glossary entries, no Line B auto-fill, no saving the chosen line.

---

## Placement

Inside `#lines-card`, **first thing in the card**, above the **Bet** select. Built by `linesFormHtml()` in `app/src/compare.js` (no template change). A 1px `--border-subtle` line with 16px space above and below separates the board from **Bet**.

## Top to bottom (exact wording)

1. Eyebrow `<p class="eyebrow" id="ln-board-title">Pick a line from a game</p>` (margin-top 0).
2. `<p class="small muted">Example — made-up prices</p>`
3. `<p class="small">Each game has a [[spread]] and a [[total]]. Tap one to fill in Line A.</p>` (`[[x]]` = `render.term(...)`; `spread` and `total` exist in glossary.js.)
4. Board `<div class="ln-board" role="group" aria-labelledby="ln-board-title">`, one block per game:
   - `<div class="ln-game" role="group" aria-label="RIV @ LAK">`
   - Heading line: `RIV @ LAK` (Inter 700, 15px, `--text-primary`), then under it `Riverton Comets at Lakeshore Owls` (13px, `--text-secondary`).
   - Row `.ln-picks` with 3 buttons: spread, Over, Under.
5. Status `<p id="ln-board-status" class="small muted" aria-live="polite">`, default text: `Or skip this and type your own lines below.`
6. Divider, then the existing E11 card, unchanged (Bet, Line A row, Line B row, `#ln-out`, learning moment, footer).

## The board data (fixed array in compare.js, exported as `LINE_BOARD`)

| Game | Full names | Button (line 1) | Price · % (line 2) | Example nearby Line B |
|---|---|---|---|---|
| RIV @ LAK | Riverton Comets at Lakeshore Owls | `RIV −2.5` | `−125 · 55.6%` | `−3.5` |
| | | `Over 44.5` | `−110 · 52.4%` | `45` |
| | | `Under 44.5` | `−110 · 52.4%` | `45` |
| HBR @ SPR | Harbor City Gulls at Springvale Elks | `HBR +3.5` | `−130 · 56.5%` | `+2.5` |
| | | `Over 41` | `−105 · 51.2%` | `40.5` |
| | | `Under 41` | `−115 · 53.5%` | `41.5` |
| NGT @ BAY | Northgate Foxes at Bayport Herons | `NGT +7` | `−110 · 52.4%` | `+6.5` |
| | | `Over 47.5` | `−120 · 54.5%` | `47` |
| | | `Under 47.5` | `+100 · 50.0%` | `48` |

- RIV/LAK and HBR/SPR are the existing demo teams (`app/samples/demo-snapshot.json`). NGT/BAY are new, made up, and not NFL codes.
- One spread per game, for the first-listed team. That team is "Team A" in the card.
- Shape: `{ game, names, picks: [{ id: 'g1-spread', kind: 'spread'|'over'|'under', team?, line, odds, nearby }] }`. The % is never stored. It is computed with `odds.formatPct(odds.breakEven(odds))` so it can't drift.
- Every button's text uses the true minus sign U+2212 (from `odds.formatOdds` / the E11 `lineLabel`).

## Buttons

`<button type="button" class="ln-pick" id="ln-pick-g1-spread" data-pick="g1-spread" aria-pressed="false" aria-label="RIV −2.5, price −125, break-even 55.6%">` (T39: the label is computed, so screen readers skip the "·"). Contents: `<span class="ln-pick-line">RIV −2.5</span><span class="ln-pick-price num">−125 · <span class="be">55.6%</span></span>`.

- Look: `--bg-elevated` fill, 1px `--border-subtle`, radius `--radius-sm`, padding 8px, left-aligned, min-height 44px (it will be about 56px). Line 1 is Inter 700 15px (14px on phones) `--text-primary`, tabular-nums. Line 2 is 13px (12px on phones) `--text-secondary`, with the % in lime `.be`. Hover: `--border-strong`. Focus: the global `:focus-visible` lime ring.
- **Pressed** (`aria-pressed="true"`): 1.5px `--accent-primary` border and `--accent-primary-soft` fill (same as `.news-chip[aria-pressed="true"]`), plus a small `Line A` tag top-right (black `--accent-on` on lime, Inter 700 11px, `aria-hidden="true"`), so the pressed state isn't shown by colour alone. Only one button can be pressed at a time.

## On tap (click, Enter or Space)

1. `#ln-kind` = `spread` / `over` / `under`.
2. `#ln-a` = the button's line text: `−2.5`, `+3.5`, `+7`, `44.5`, `41`, `47.5` (spread includes its sign; totals have no "Over"/"Under" word).
3. `#ln-a-odds` = `odds.formatOdds(price)`, e.g. `−125`, `+100`.
4. **Line B and Price for line B keep whatever the user typed.** We never erase typing.
5. This button gets `aria-pressed="true"` and all the others get `false`.
6. Status text becomes:
   - Spread: `Line A is RIV −2.5 at −125. RIV is Team A. Now type a nearby Line B, like −3.5, and its price.`
   - Total: `Line A is Over 44.5 at −110. Now type a nearby Line B, like 45, and its price.`
7. Results: if Line B **and** Price B are both empty, `#ln-out` shows the E11 empty-state text (`Type two lines and their prices to see where they differ.`) and no field has `aria-invalid`. We don't show an error for boxes the user hasn't reached yet. Otherwise, run the normal E11 `update()`. Setting `.value` in code fires no `input` event, so the handler must call this itself.
8. Focus moves to `#ln-b` (on phones the keyboard opens there). Nothing is saved and nothing is added to the practice slip. No requests.

Tapping the button that is already pressed fills the same values again (this resets Line A if it was edited) and leaves it pressed. It does not toggle off.

**The user edits Bet, Line A or Price A by hand afterwards** (e.g. taps `RIV −2.5`, then switches Bet to `Total: Over`): every board button goes back to `aria-pressed="false"`, the status goes back to `Or skip this and type your own lines below.`, and the normal E11 update runs. The values are not changed. In that example, Line A still says `−2.5`, so E11's `LINE_ERROR_TOTAL` shows and Line A gets `aria-invalid="true"`. That's honest, and the user can tap an Over button or type 44.5. Edits to Line B or Price B do **not** clear the pressed state.

## Keyboard and screen readers

- Tab order: the `spread` and `total` term buttons, then the 9 board buttons in table order (game 1 spread, Over, Under, then game 2 …), then Bet → Line A → Price A → Line B → Price B, then the learning-box terms (same as E11).
- Native `<button>`: Enter and Space both work. No roving arrow keys (kept small on purpose).
- Each button has an `aria-label` built from the same values, so a screen reader reads, e.g., "RIV −2.5, price −125, break-even 55.6%, toggle button, not pressed" (totals: "Over 44.5, price −110, break-even 52.4%"). The visible text is unchanged. The status change is announced by `aria-live`.

## Layout

`.ln-picks { display: grid; grid-template-columns: repeat(auto-fit, minmax(100px, 1fr)); gap: 10px 8px; }`, button padding 8px. Each button's line text (`.ln-pick-line`) and price text (`.ln-pick-price`) use `white-space: nowrap`, so each stays on one line. On phones (`max-width: 479px`) the line text is 14px and the price and % are 12px so they fit. Game names can still wrap. Games are separated by a 1px `--border-subtle` top border with 12px padding.
- **320px** (card inner width about 250px): 2 columns. Spread + Over on one row, Under below. The full team names wrap to 2 lines.
- **390px** (inner width about 320px): 3 buttons in one row, each about 100px.
- **1280px**: `main` caps at 560px, so 3 buttons fill the row.
- At every width there is no sideways scroll (`scrollWidth ≤ clientWidth`).

## Files
`app/src/compare.js` (adds `LINE_BOARD`, `lineBoardHtml()`, `boardStatusText(pick)`, the tap and reset wiring inside `startLines`), `app/src/styles.css` (`.ln-board`, `.ln-game`, `.ln-picks`, `.ln-pick`, pressed state, tag), `app/test/compare.test.js` (new tests), and `app/index.html` regenerated with `node app/build.js`.

## Acceptance checks
1. `node --test` passes, including the existing E5/E11 tests unchanged.
2. `LINE_BOARD` has 3 games and 9 picks. Every spread is within ±10, every total is 38–52, and every price is between −130 and +120. For each pick, `compareLines(kind, line, price, nearby, '-110')` returns `ok: true`.
3. `lineBoardHtml()` shows each row of the table above exactly, with % values 55.6, 52.4, 56.5, 51.2, 53.5, 54.5 and 50.0 next to their prices. It contains "Example — made-up prices", has no real sportsbook name, no `http`, and passes `plain.bannedIn`.
4. In the browser, tapping `RIV −2.5` makes Bet = Spread, Line A = `−2.5`, Price A = `−125`. Focus is on `#ln-b`, the button has `aria-pressed="true"`, the status text matches the exact wording above, `#ln-out` shows the empty-state text, and no field has `aria-invalid`.
5. Then typing `−3.5` / `+105` gives E11 Ex 1 (the "Team A wins by 3" row reads `Win +$80.00` and `Loss −$100.00`). The button stays pressed.
6. Tapping `Under 47.5` with Line B already holding `48` and `−110` keeps those two values, sets Bet = Under, Line A = `47.5`, Price A = `+100`, and shows a result table. Only that button is pressed.
7. After tapping `RIV −2.5` and then changing Bet to `Total: Over`, no button is pressed, the status shows the default text, Line A still says `−2.5`, and it shows `LINE_ERROR_TOTAL` with `aria-invalid="true"`.
8. Keyboard only: Tab to `HBR +3.5` and press Enter, then do the same with Space on `Over 41`. Both fill the card correctly and the lime focus ring is visible.
9. At 320px, 390px and 1280px there is no sideways scroll. Every `.ln-pick` and term button is at least 44px tall, and the board is 2 columns at 320px and 3 columns at 390px.
10. With every request recorded, a tap contacts nothing new (same allow-list as E11 check 6). `localStorage` and the practice slip are unchanged after tapping.

## Questions for Nebula (defaults let the build go ahead)
- **Q1: one spread per game, or both teams' spreads?** a) One, for the first-listed team **(default, built)** b) Both (6 buttons per game, more crowded on phones).
- **Q2: should the board always be visible or folded away?** a) Always visible at the top of the card **(default)** b) Behind a "Pick a line from a game" button.
- **Q3: weather on made-up games?** DESIGN.md puts weather on every game, but these games have no stadium or kickoff time, and the card makes no calls. a) No weather line on made-up games **(default)** b) A plain "Made-up game: no weather" line.

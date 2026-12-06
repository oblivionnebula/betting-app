# T27 — Even line spacing for underlined words in bullets

Owner: Designer · For: Builder (after the UFC work lands) · File: `app/src/styles.css` only

## Why it happens
Two card-only rules turn each underlined word into a 44px-tall box that sits *inside* the sentence:
`#lines-card .learn .term` (styles.css ~line 749) and `#ufc-body .term` (~line 796), both `display: inline-flex; min-height: 44px; vertical-align: middle`.
A 44px box in a 22.5px line (15px × 1.5) stretches only the lines that contain a word, so the gaps look random.

## The fix (one global rule, not per-card)
1. **Delete** both rules above (749–750 and 796–797). Base `.term` (line 102) already has `min-height: 0` and the dotted underline, so the words go back to normal text height.
2. **Add** next to the base `.term` rule — an invisible tap area that is 44px but does not change the line height:
```css
.term, .vocab-term { position: relative; }
.term::after, .vocab-term::after { content: ""; position: absolute; left: 50%; top: 50%;
  width: max(100%, 44px); height: max(100%, 44px); transform: translate(-50%, -50%); }
.learn li { line-height: 1.6; }
```
The `.learn li` line keeps neighbouring words' tap areas from covering each other's text (24px rows instead of 22.5px). Leave the standalone 44px rules (`.field .term`, `.calc-results .term`, `.compare-table th .term`) as they are; the new rule is harmless there.

## Screens affected
Calculators > "Same bet, two lines" bullets · UFC > "How UFC bets work" and every UFC sentence · all `.learn` boxes (lessons, prop breakdowns, first-time tip, help sheet) · any sentence with an underlined word. No wording changes.

## Tester checks (Playwright, 320px, 390px and 1280px)
1. In each `.learn ul` on Calculators, UFC and one lesson, every `li` line is the same height: line height of a bullet line with a word = line without one (±1px; compare `li` height ÷ line count via `getClientRects`).
2. Each `.term` hit area is ≥44×44: `elementFromPoint` at the center ±21px up/down and ±21px left/right (or the word's edges if wider) returns that term. Skip points outside the viewport.
3. `elementFromPoint` at the center of every word's visible text returns that same word (no word is covered by a neighbour's tap area).
4. Update `app/test/ufc.test.js` line ~230: it measures `getBoundingClientRect().height` of `#ufc-body .term`, which will now be ~24px. Replace it with check 2 for terms (keep the 44px check for the tab and result rows).
5. Existing focus tests still pass (focus ring visible, Tab reaches every word, tap opens the glossary).

## Follow-up (after build, commit bfcbc08)

**Decisions**
- (a) `margin-bottom: -2.5px` — **rejected** (magic number tied to padding + border; also shifts the standalone 44px words). Cause: a `<button>` is inline-block, so its padding + border add 2.5px to the line. Fix it at the source: draw the dotted line with `text-decoration` and use zero padding, so the word is exactly one line tall.
- (b) `.ufc-chance { line-height: 1.6 }` — **approve, but no longer required** (keep for looks; the rule below fixes the overlap). Also remove the "T27" comments that say line-height is what prevents overlap.
- Regressions — **one general rule, not per-container line-heights.** Listing containers already missed one (Backtest's "How to read it" is a `.learn p`, not `li`; Calculators intro is `.page-intro-list` at 21px). In running text the tap area is capped at **one line tall** (it reaches halfway to the next line, never over a neighbour's word) and stays ≥44px wide. Words that are standalone controls keep 44×44 because their own box is 44px (`.field`, `.calc-results`, `.compare-table th` rules). With a mouse, the area is just the word.
- Hover ~10px from a word: **not acceptable**; fixed by the mouse rule below.

**Exact CSS (`app/src/styles.css`)**
1. Line 102–104 base rule: `border-bottom: 1.5px dotted var(--accent-link)` → `border-bottom: 0; text-decoration: underline dotted var(--accent-link); text-decoration-thickness: 1.5px; text-underline-offset: 3px; text-decoration-skip-ink: none;` and `padding: 0 0 1px` → `padding: 0`.
2. Swap `border-bottom-color` for `text-decoration-color` in lines 105, 108, 567, 568 (567: `text-decoration-color: var(--learn-accent)` instead of the border).
3. Lines 110–112 become:
```css
.term, .vocab-term { position: relative; }
.term::after, .vocab-term::after { content: ""; position: absolute; left: 50%; top: 50%;
  width: max(100%, 44px); height: max(100%, 1lh); transform: translate(-50%, -50%); }
@media (hover: hover) and (pointer: fine) { .term::after, .vocab-term::after { width: 100%; height: 100%; } }
```
4. Line 225 `.field .term, .calc-results .term`: keep `border-bottom: 0`, add `text-decoration: none` (they had no underline before).

**Extra Tester checks** (touch emulation at 320/390px; mouse at 1280px)
- Check 3 (word centre returns itself) on: Backtest "How to read it", Calculators intro list, "Same bet, two lines", UFC "How UFC bets work" + `.ufc-chance`, one lesson (`.lesson-explain`), help sheet, a prop breakdown, a game card `.why/.watch`.
- Check 1 on those same blocks (line with a word = line without, ±1px).
- Check 2 becomes: width ≥44px; height ≥ the line height (touch). Standalone words (calculator fields, compare table) still 44×44.
- At 1280px with a mouse: hovering 4px above/below or 6px beside a word shows no tooltip.
- Dotted underline still visible (screenshot) on dark cards and inside `.learn` boxes.

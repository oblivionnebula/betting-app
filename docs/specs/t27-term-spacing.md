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

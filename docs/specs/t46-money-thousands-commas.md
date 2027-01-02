# T46 — Commas in big dollar amounts on Calculators (odds.formatMoney)

Paige (Planner), 2026-12-23. Source: E11 follow-up on BOARD.md ("thousands commas for huge profits (v1 too)"). Needs no answer from Nebula: the rest of the app already writes dollars with commas (`parlay.formatMoney`, `plain.money`, `ev.signedMoney`, and the calculator's own error text "$1,000,000"). This only makes one formatter match them.

## Problem
`formatMoney()` in `app/src/odds.js` (line ~50) is `'$' + n.toFixed(2)`, so amounts of $1,000 or more show with no comma. Where Nebula can see it today:
- **Calculators → odds/stake sliders:** odds +300, stake $500 → Payout shows **$2000.00** (`#ro-pay`, `ui.js` `updateSliders`).
- **% odds calculator** (top-right %): stake 1000 at −110 → "Profit if it hits **$909.09**", "Total back **$1909.09**", and the sentence "you risk **$1000.00** to win $909.09". Stakes up to $1,000,000 are allowed, so "$1000000.00" is possible.
- **Calculators → "Compare two prices" and "Same bet, two lines"** (`compare.js`, "Profit on $100" row): a big plus price such as +150000 shows **$150000.00**.
Meanwhile the parlay builder and practice tickets on the same tab already show "$1,228.33". Mixed formats look sloppy, and long numbers without commas are hard to read.

## Exact change
In `app/src/odds.js`, change only `formatMoney(n)` so it inserts a comma every three digits in the whole-dollar part. Keep exactly two decimals and the same rounding as today (`toFixed(2)`). Use a plain regex, not `toLocaleString`, so the result doesn't depend on the browser's language. Example: `parts = n.toFixed(2).split('.')`, then `'$' + parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',') + '.' + parts[1]`.
- Under $1,000, the output stays byte-identical (`$190.91`, `$0.01`, `$100.00`).
- Then run `node app/build.js` so `app/index.html` picks up the change.

## Files
- `app/src/odds.js` (one function)
- `app/index.html` (rebuilt, not hand-edited)
- new test file `app/test/t46-money-commas.test.js`

## Acceptance checks (tester can verify)
1. When I open Calculators and set the sliders to odds **+300** and stake **$500**, I see Payout **$2,000.00**. At −110 and $100 I still see **$190.91**.
2. When I open the % calculator and type odds **−110** and stake **1000**, I see Profit if it hits **$909.09**, Total back **$1,909.09**, and the sentence says "you risk **$1,000.00** to win **$909.09**".
3. When I type stake **1000000** at **+120**, I see Profit **$1,200,000.00** and Total back **$2,200,000.00**.
4. When I put **+150000** into "Compare two prices", the "Profit on $100" cell shows **$150,000.00**. The normal examples (−110 → $90.91) are unchanged.
5. When I view the slider card at **320px** wide with Payout $2,000.00, the page doesn't scroll sideways. Tess compares the Payout tile before and after the change. If the comma makes the number spill out of its tile when it didn't before, Dahlia picks the smallest fix (for example a slightly lower minimum in the existing `clamp()` font size on `.readout dd`), and that fix is the only CSS change allowed. If the number already spilled out before the change, don't fix it here; write it down as a follow-up.
6. Every existing test still passes with no edits to old expected values (none pin a comma-less amount of $1,000 or more, checked 2026-12-23).

## Tests to add (`app/test/t46-money-commas.test.js`)
- Unit tests on `odds.formatMoney`: 0 → `$0.00`, 0.01 → `$0.01`, 999.99 → `$999.99`, 999.995 → whatever today's `toFixed(2)` rounding gives, plus a comma if it rounds up to 1000, 1000 → `$1,000.00`, 1234.5 → `$1,234.50`, 1000000 → `$1,000,000.00`, 2200000 → `$2,200,000.00`.
- `odds.calculate('-110', '1000').sentence` contains `$1,000.00` and `$909.09`.
- It matches `parlay.formatMoney` for a list of values (e.g. 0.5, 90.91, 1228.33, 1000000), so the two formats can't drift apart again.
- Browser test (local test server like the others, outside requests blocked as in T43): checks 1, 2 and 4 on screen, plus check 5 at 320px (`document.documentElement.scrollWidth <= 320`).

## What NOT to change
- No other money formatters: `parlay.formatMoney`, `plain.money`, `ev.signedMoney`, `our-slip.js`, `slip-ui.js`, `ufc.js`, `props-real.js` stay as they are.
- `app/src/ui.js` stays as it is (T45 is changing `showTip`/`hideTip` there tonight). The only exception is a CSS fix under check 5, and that goes in `styles.css`.
- No change to stake limits, odds parsing, rounding, wording, or layout beyond check 5. No data files.

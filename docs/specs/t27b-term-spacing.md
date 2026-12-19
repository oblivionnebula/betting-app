# T27b — Last three 44px word boxes (Our Slip, "How they're doing")

Owner: Designer · For: Builder · File: `app/src/styles.css` only (`app/index.html` is rebuilt by `app/build.js`; don't hand-edit it). No wording or JS changes.

Rule from T27: a word **inside a line of text** uses the global rule (one line tall, ≥44px wide tap area). A word that is **alone as a label in its own box** keeps a 44×44 box (like `.field`, `.calc-results`).

## Decision per selector
| Selector (styles.css line) | Where the words are | Decision |
|---|---|---|
| `#ourslip-mine .term, #ourslip-team .term` (843–844) | Hits everything in Our Slip, including running lines: "Spread · +3.5" (`.os-kind`), "Market's chance 89.4%". Those leg lines become 44px while their neighbours are ~20px — the uneven spacing. | **Remove.** |
| `#ourslip-mine .os-sum .term, #ourslip-team .os-sum .term` (845) | Tile labels "Combined odds", "Pays if all win", "Stake" in the `.os-sum` grid. Same layout as `.calc-results`, and the "Needs to win ?" tile is 44px tall from its ? button, so 44px labels keep tile values lined up. | **Keep as a standalone 44×44**, via a plain selector (below). |
| `.form-panel .term` (853) | Row headers "Record", "Division place", "Points a game" (alone in a `th`) and headings "Last 5 games", "Last meetings" (alone in an `h4`). Never inside a sentence, so they're standalone. The bug: `align-items: center; vertical-align: middle` puts the word ~9px below the team numbers' first line. | **Keep 44×44 but align to the top.** |

## Exact CSS
1. Delete lines 843–845 (both `#ourslip-…` rules).
2. Right after the `.field .term, .calc-results .term` rule (line 237–238), add a **separate** rule so the T27 test regex on line 239 still matches:
```css
.os-sum dt .term { display: inline-flex; align-items: center; min-height: 44px; min-width: 44px; }
```
3. Line 853 becomes:
```css
.form-panel .term { display: inline-flex; align-items: flex-start; min-height: 44px; min-width: 44px; vertical-align: top; text-align: left; }
```

## Tester checks (touch at 320px and 390px; mouse at 1280px)
1. Our Slip team card, each leg: `.os-kind` and "Market's chance" lines are the same height as the plain `.small` lines next to them (±1px). Also in the log form after adding 2 legs.
2. `.os-sum dt .term` and `.form-panel th .term, .form-panel h4 .term`: box ≥44×44 (keep `team-records.test.js` line 134–135).
3. Form table: the top of each row-header word's text is level with the top of the first line in both team cells (±2px).
4. Global T27 checks 2–3 on Our Slip running words: tap area ≥44px wide and ≥1 line tall; the centre of every word returns that word (no neighbour covers it); a `.os-kind` word never covers the price line below.
5. Tapping/clicking each word opens its meaning sheet; Tab reaches each word with a visible focus ring.
6. No sideways scroll: `document.documentElement.scrollWidth <= innerWidth` on Our Slip and Games at 320px.
7. No 44px box overlaps a neighbour: in `.os-sum` and `.form-table`, no term's box intersects another term, `.q`, or a button.
8. Existing `t27-term-spacing`, `our-slip` and `team-records` tests still pass.

# T47 — Payout number fits its tile on phones (Dahlia, 2026-12-24)

## Problem
Calculators tab, slider card. The three result tiles (Odds · Must win · Payout) are always 3 equal columns. On a 320px phone each tile has about 54px of room inside its padding, but "$2,000.00" at 17px Inter 800 needs about 84px, so it pokes ~20px past the tile edge. At 390px it still pokes out a few px. At 1280px (main is 560px wide) it fits with room to spare.

## Worst-case string
Slider ranges (app/src/ui.js `SLIDER_ODDS`, template `#sl-stake`): odds −300 … +300, stake $5 … $500. Biggest payout = +300 × $500 → $500 + $1,500 = **"$2,000.00"** (9 characters, comma from T46). Every other slider payout is the same length or shorter (digits are tabular, so "$2,000.00" is the widest). Odds widest: "−300"/"+300". Must win widest: "75.0%" / "25.0%".

## The fix (one CSS change, no markup change)
On narrow screens, use the layout we already use in the lesson 15 "Add a leg" card (`.ladder-readout`): Odds and Must win side by side on row 1, Payout across the full width on row 2. At 560px and wider, keep today's 3 columns.

In `app/src/styles.css`, replace line 250:

```css
.slider-card .readout { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; margin: 4px 0 14px; }
.slider-card .readout > div:last-child { grid-column: 1 / -1; }
@media (min-width: 560px) {
  .slider-card .readout { grid-template-columns: repeat(3, minmax(0, 1fr)); }
  .slider-card .readout > div:last-child { grid-column: auto; }
}
```

Keep `.readout dd` exactly as is (17–22px, `white-space: nowrap`): the number never wraps and never shrinks.

## Must NOT change
- Font size, weight, colours (Payout emerald, Must win lime), tile background/radius/padding.
- 3-column look at 560px+ (desktop 1280px looks identical to today).
- `.ev-readout`, `.ladder-readout`, `.calc-results` (other readouts) — selector is scoped to `.slider-card`.
- Tile order in the HTML and the `aria-live` region; the Payout dotted-underline term button.

## Tests to add (`app/test/t47-payout-tile.test.js`, browser)
At 320, 390 and 1280px wide, open Calculators, set `#sl-odds` to 80 (+300) and `#sl-stake` to 500, fire `input`:
1. `#ro-pay` text is "$2,000.00".
2. `#ro-pay` right edge ≤ its parent tile's right edge minus 12px padding (allow 0.5px); same for `#ro-odds` and `#ro-be`.
3. `document.documentElement.scrollWidth <= innerWidth` (no sideways scroll).
4. Layout: at 320/390 the Payout tile's top is below the Odds tile's bottom (2 rows); at 1280 all three tiles share the same top (1 row).
5. Repeat check 2 at odds index 0 (−300) / $500 ("$666.67") at 320px.

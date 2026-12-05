# Spec E11: Price compare v2 — "Same bet, two lines"

**What:** a second card on Calculators, right under "Compare two prices", that compares the **same bet at two different numbers** (e.g. Team A −2.5 vs Team A −3.5) and shows, final score by final score, where the two lines win, push or lose. Teaches the half-point ("the hook") and the push. **Who:** beginners and Nebula on camera.

Follows `docs/specs/improvements-12.md` ground rules (made-up prices only, no invented facts, a probability is always an assumption, reuse `odds.js` / `ev.js`, keyboard, 44px targets, footer stays) and DECISIONS 2026-11-28 (teaching text = short bullets).

**Scope split (one reviewable change):**
- **E11 (this spec, Ready):** line-change card, free typing of two lines + two prices.
- **E11b (follow-up, outline only at the bottom):** pick a spread or total from a small made-up game board and it fills the card. Not built in E11.

**Not in E11:** no win-% input, no "better bet" verdict between two different lines (that needs a guess of how often games land in between — see Q2), no frequency of any margin, no new glossary entries, no change to the existing "Compare two prices" card or its tests.

---

## Screen (Calculators, after "Compare two prices")

Markup in `app/src/index.template.html`, right after `#compare-mount`:
`<h3 class="eyebrow" id="lines-title">Same bet, two lines</h3>` + `<div id="lines-mount" role="group" aria-labelledby="lines-title"></div>` (title wording pending Q1; this is the default).

Card (`.card .compare-card`, id `lines-card`), top to bottom:
1. **Bet** select `#ln-kind`: `Spread (Team A)` · `Total: Over` · `Total: Under` (values `spread`, `over`, `under`).
2. **Line A** row (two columns, reuse `.compare-prices` grid): `#ln-a` "Line A" (placeholder `-2.5`) and `#ln-a-odds` "Price for line A" (placeholder `-125`).
3. **Line B** row: `#ln-b` "Line B" (placeholder `-3.5`) and `#ln-b-odds` "Price for line B" (placeholder `+105`).
4. `#ln-out` (`aria-live="polite"`): empty-state text `Type two lines and their prices to see where they differ.`, then the result (below).
5. Learning moment (static, `.learn` box, label `🧠 Learning moment`), bullets exactly:
   - `Same bet, different [[line]] = a different bet.`
   - `Team A −2.5 wins if Team A wins by 3 or more. Team A −3.5 needs 4 or more.`
   - `Team A wins by exactly 3: −2.5 wins, −3 is a [[push]] (money back), −3.5 loses.`
   - `The .5 is called the [[half-point|hook]]. It makes a tie with the line impossible.`
   - `A friendlier number usually comes at a worse price. Whether it's worth it depends on how often games land in between, and that's an estimate.`
   (`[[x]]` = `render.term(...)` glossary button; `line`, `push`, `half-point` already exist.)
6. Footer note: `Made-up teams and practice prices only. Nothing here places a bet.`

Tab order: `#ln-kind` → `#ln-a` → `#ln-a-odds` → `#ln-b` → `#ln-b-odds` → glossary buttons. Updates on `input`/`change`, like the v1 card.

## Logic (pure, in `app/src/compare.js`, exported)

`parseLine(text, kind)` → number or `null`. Accepts −, –, - or + signs and spaces (same cleanup as `odds.parseAmericanOdds`). Must be a whole number or end in .5.
- `spread`: a sign is required unless the value is 0 ("0", "+0", "-0" → 0); range −30 to +30. Error `LINE_ERROR_SPREAD = 'Spread lines look like −2.5 or +3: a sign, then a whole number or .5, up to 30.'`
- `over` / `under`: no sign; 1 to 100. Error `LINE_ERROR_TOTAL = 'Totals look like 44.5 or 45: a whole number or .5, from 1 to 100.'`

`compareLines(kind, aText, aOddsText, bText, bOddsText)` → `{ ok: false, field, error }` or `{ ok: true, ... }`. Checks in this order: line A (`field 'a'`), price A (`'a-odds'`, `odds.ODDS_ERROR`), line B (`'b'`), price B (`'b-odds'`), then:
- same line → `field 'b'`, `SAME_LINE_ERROR = 'Pick two different lines. For one line at two prices, use Compare two prices above.'`
- lines more than 3 points apart → `field 'b'`, `GAP_ERROR = 'Keep the two lines within 3 points of each other.'`
- unknown kind → treat as `spread`.

**How one line is graded** at a whole-number outcome `x` (spread: `x` = Team A points − Team B points; totals: `x` = both teams' points):
- spread: `d = x + L` · over: `d = x − L` · under: `d = L − x`
- `d > 0` win (money = `odds.profit(price, 100)`), `d = 0` push (money 0), `d < 0` loss (money −100). Same rule as `slip.gradeLeg`.

**Which outcomes are shown:** each line's threshold is `t = −L` (spread) or `t = L` (totals). Rows are every whole `x` from `Math.ceil(min t) − 1` to `Math.floor(max t) + 1`, ascending. (Gives one "both the same" row on each side of the in-between numbers; max 6 rows at a 3-point gap.) Careful: `Math.ceil(-0.5)` is `-0`; label it as 0.

**Row labels:** spread `x > 0` `Team A wins by {x}`, `x = 0` `Tie game`, `x < 0` `Team A loses by {|x|}`; totals `{x} total points`.

**Line labels:** spread `−2.5`, `+3`, `0` (true minus sign U+2212, like `formatOdds`); totals `Over 44.5` / `Under 45`.

**Friendlier line:** spread and Under = the higher `L`; Over = the lower `L`.

**Result object:** `{ ok, kind, lines: [{ line, label, odds, profit, breakEven }, …2], rows: [{ x, label, results: ['win'|'push'|'loss', …2], money: [n, n] }], differ: [labels of rows where the two results differ], friendlier: 0|1, summary, priceNote, caveat }`.

**Sentences (exact):**
- `summary`: `Different results only when: {differ joined with ", "}. Every other final score gives the same result on both.`
- `priceNote`, if the friendlier line's profit ≥ the other's: `{F} is the friendlier number and pays at least as much, so it is never worse here.` Otherwise: `{F} is the friendlier number but costs more: {F} at {oddsF} needs {beF} to break even; {O} at {oddsO} needs {beO}.`
- `caveat` (always): `Which is the better deal depends on how often games land on the numbers in between. That's an estimate, and it can be wrong.`

## Result HTML (`linesResultHtml(r)`)

- Intro: `Same bet at two made-up lines, on a $100 bet.`
- Table (`.be-table .compare-table`): column heads = each line label with its price under it (`.compare-odds`). Rows: `Profit on $100` · `Break-even` (term `break-even`, lime `.be` cells) · then one row per outcome, each cell `Win +$80.00` / `Push $0.00` / `Loss −$100.00` (use `ev.signedMoney`; the word is always there so colour is never the only cue; win `--status-win`, loss `--status-loss`, push `--text-secondary`).
- Rows in `differ` get class `ln-differ` (subtle lime left border) so the in-between outcome stands out.
- Then `summary`, `priceNote` (`.compare-verdict`), and the caveat as `🧠` learn line (same as v1).
- No "Better price" tag anywhere in this card.

## Worked numbers (Tester re-checks these by hand)

Prices on $100: break-even = risk ÷ (risk + win).
- −125: 125 ÷ 225 = 55.56% → **55.6%**; profit 100 × 100 ÷ 125 = **$80.00**
- +105: 100 ÷ 205 = 48.78% → **48.8%**; profit **$105.00**
- −110: 110 ÷ 210 = 52.38% → **52.4%**; profit 10,000 ÷ 110 = 90.909 → **$90.91**
- +100: 100 ÷ 200 = **50.0%**; profit **$100.00**
- −130: 130 ÷ 230 = 56.52% → **56.5%**; profit 10,000 ÷ 130 = 76.923 → **$76.92**
- −120: 120 ÷ 220 = 54.55% → **54.5%**; profit 10,000 ÷ 120 = 83.333 → **$83.33**

**Ex 1 — the board's example. Spread, A = −2.5 at −125, B = −3.5 at +105.** t = 2.5, 3.5 → rows x = 2, 3, 4.
| Final | −2.5 (d = x − 2.5) | −3.5 (d = x − 3.5) |
|---|---|---|
| Team A wins by 2 | −0.5 Loss −$100.00 | −1.5 Loss −$100.00 |
| Team A wins by 3 | +0.5 Win +$80.00 | −0.5 Loss −$100.00 |
| Team A wins by 4 | +1.5 Win +$80.00 | +0.5 Win +$105.00 |
- summary: `Different results only when: Team A wins by 3. Every other final score gives the same result on both.`
- priceNote: `−2.5 is the friendlier number but costs more: −2.5 at −125 needs 55.6% to break even; −3.5 at +105 needs 48.8%.`

**Ex 2 — the push. Spread, A = −3 at −110, B = −3.5 at +105.** t = 3, 3.5 → x = 2, 3, 4.
- wins by 2: −3 d = −1 Loss −$100.00 · −3.5 Loss −$100.00
- wins by 3: −3 d = 0 **Push $0.00** · −3.5 d = −0.5 Loss −$100.00
- wins by 4: −3 d = +1 Win +$90.91 · −3.5 d = +0.5 Win +$105.00
- differ: `Team A wins by 3`. priceNote: `−3 is the friendlier number but costs more: −3 at −110 needs 52.4% to break even; −3.5 at +105 needs 48.8%.`
- Together with Ex 1: final margin exactly 3 → −2.5 wins, −3 pushes, −3.5 loses.

**Ex 3 — underdog. Spread, A = +2.5 at −110, B = +3.5 at −130.** t = −2.5, −3.5 → x = −4, −3, −2.
- loses by 4: +2.5 d = −1.5 Loss · +3.5 d = −0.5 Loss (both −$100.00)
- loses by 3: +2.5 d = −0.5 Loss −$100.00 · +3.5 d = +0.5 Win +$76.92
- loses by 2: +2.5 d = +0.5 Win +$90.91 · +3.5 d = +1.5 Win +$76.92
- differ: `Team A loses by 3`. priceNote: `+3.5 is the friendlier number but costs more: +3.5 at −130 needs 56.5% to break even; +2.5 at −110 needs 52.4%.`

**Ex 4 — Over. A = 44.5 at −110, B = 45 at +100.** t = 44.5, 45 → x = 44, 45, 46.
- 44: both Loss −$100.00 · 45: Over 44.5 Win +$90.91, Over 45 Push $0.00 · 46: +$90.91 and +$100.00
- differ: `45 total points`. priceNote: `Over 44.5 is the friendlier number but costs more: Over 44.5 at −110 needs 52.4% to break even; Over 45 at +100 needs 50.0%.`

**Ex 5 — Under. A = 44.5 at −110, B = 45 at −120.** x = 44, 45, 46.
- 44: Under 44.5 Win +$90.91, Under 45 Win +$83.33 · 45: Under 44.5 Loss −$100.00, Under 45 Push $0.00 · 46: both Loss −$100.00
- friendlier = Under 45. priceNote: `Under 45 is the friendlier number but costs more: Under 45 at −120 needs 54.5% to break even; Under 44.5 at −110 needs 52.4%.`

**Ex 6 — same price. Spread, A = −2.5 at −110, B = −3 at −110.** x = 2, 3, 4: wins by 3 → Win +$90.91 vs Push $0.00; others equal.
- priceNote: `−2.5 is the friendlier number and pays at least as much, so it is never worse here.`

**Ex 7 — two whole numbers. Spread, A = −3 at −110, B = −4 at −110.** t = 3, 4 → x = 2, 3, 4, 5.
- 2: Loss/Loss · 3: Push $0.00 / Loss · 4: Win +$90.91 / Push $0.00 · 5: Win/Win
- summary: `Different results only when: Team A wins by 3, Team A wins by 4. Every other final score gives the same result on both.`

**Ex 8 — across zero. Spread, A = +0.5 at −110, B = −0.5 at −110.** t = −0.5, 0.5 → x = −1, 0, 1. `Tie game`: +0.5 Win, −0.5 Loss. differ: `Tie game` (no "-0" anywhere).

**Errors:** spread `2.5` (no sign), `−2.25`, `−31`, `abc` → LINE_ERROR_SPREAD; total `0`, `100.5`, `+44.5`, `44.3` → LINE_ERROR_TOTAL; `−2.5` vs `−2.5` → SAME_LINE_ERROR; `−2.5` vs `−6` (3.5 apart) → GAP_ERROR; `−2.5` vs `−5.5` (exactly 3) is fine and gives 5 rows (x = 2…6); price `50` → ODDS_ERROR with `field 'a-odds'`/`'b-odds'`. None ever show NaN / Infinity / undefined.

## Files the Builder touches
- `app/src/compare.js` — add `parseLine`, `compareLines`, `linesFormHtml`, `linesResultHtml` and the error constants; extend `start(doc)` to also mount `#lines-mount` when present (so `screens.js` needs no change). Do not change `compare()` / v1 HTML.
- `app/src/index.template.html` — the two lines above.
- `app/src/styles.css` — `.ln-differ`, win/loss/push cell colours; reuse `.compare-*` classes; must fit 320px.
- `app/test/compare.test.js` — new tests below (existing tests untouched).
- `app/index.html` — regenerate with `node app/build.js` (no new file, so `SCRIPTS` in `app/build.js` is unchanged).

## Acceptance checks (`node --test` from repo root; rebuild with `node app/build.js` first)
1. When I run `node --test`, every Ex 1–8 number above is recomputed and matches (results, money, break-even %, `differ`, exact `summary`/`priceNote`/`caveat`), every listed error returns the right message and field, and all existing tests (incl. v1 compare tests) still pass.
2. When I open ≡ > Calculators, under "Compare two prices" I see "Same bet, two lines"; using only the keyboard (Tab, arrow keys, typing) I choose Spread, type −2.5 / −125 / −3.5 / +105 and see the "Team A wins by 3" row read `Win +$80.00` and `Loss −$100.00`, plus 55.6% and 48.8%.
3. When I switch to `Total: Over` and type 44.5 / −110 / 45 / +100, the "45 total points" row shows `Push $0.00` for Over 45; typing `−2.5` with `−2.5` shows the "Pick two different lines" message and Line B gets `aria-invalid="true"` (removed once fixed).
4. When I view the card at 320px and 390px wide, nothing scrolls sideways (`scrollWidth ≤` width), every input/select/term button is at least 44px tall, and the 21+ / 1-800-GAMBLER footer is still there.
5. When I tap or press Enter on the underlined "hook", "push" or "Break-even" in the card, the matching glossary sheet opens.
6. When I load the page with every request recorded, nothing outside the existing allow-list is contacted (`file:` plus api.open-meteo.com and site.api.espn.com, as in T24; the new card itself makes no requests); and the card's text contains no real sportsbook name, no `http`, and none of `lock` / `guarantee` / `free money` / `sure thing` (checked with `plain.bannedIn`).

## Questions for Nebula (defaults let the build go ahead)
- **Q1 — Card title?** a) "Same bet, two lines" **(default, built)** b) "Compare two lines" c) "Buying a half-point". (Ties to the still-open Q5 name for "Compare two prices".)
- **Q2 — Add a "your guess" so the card can say which line is the better deal?** It would need a guess of how often games land exactly on 3, and we have no sourced number for that. a) No, results table only **(default)** b) Yes, as the user's own guess, clearly labeled "your guess, not a fact" c) Later, inside E18 Handicapping Classroom.
- **Q3 — A glossary entry for "key number" (3, 7)?** a) No, use the existing Half-point (hook) and Push words **(default)** b) Teacher writes one with no % stats, only the made-up −2.5 / −3 / −3.5 example.

---

## E11b outline (follow-up, needs Designer screen spec before building)
- A small made-up board of 3 games (fictional teams, e.g. the existing `RIV @ LAK` demo style), each with one spread and one total and their prices, labeled "Example — made-up prices".
- Tapping a spread or total (real `<button>`, 44px) fills Bet, Line A and Price A in "Same bet, two lines" and moves focus to Line B; nothing goes in the practice slip.
- Data as a fixed array in `compare.js`; tests: tap → fields filled; keyboard; 320/390px; no outside calls.

# U1 — UFC tab v1 (spec)

Asked by Nebula live, 2026-12-06: "Can we start doing UFC and football? Can we add a UFC tab?"
Defaults: DECISIONS.md, last entry (no UFC model; market favorite + no-vig chance; hand-entered cited data; never "BetMGM").
One focused change: a read-only UFC screen. No slip, no "+" buttons, no model, no live fetching.

## 1. Tab and navigation

- 5th bottom tab, after Progress and before the hidden Lab tab:
  `<button type="button" class="tab" data-tab="ufc">` + icon + `<span>UFC</span>`.
- Icon (generic boxing glove, same SVG attributes as the other tabs: `viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"`):
  ```
  <path d="M7.5 13V8a4 4 0 0 1 4-4h2.5a4 4 0 0 1 4 4v5a3.5 3.5 0 0 1-3.5 3.5h-3.5A3.5 3.5 0 0 1 7.5 13z"/>
  <path d="M7.5 11.5H6a2 2 0 0 1 0-4h1.5"/><path d="M11 9.5h4"/><path d="M9.5 16.5V20h7v-3.5"/>
  ```
  No UFC logo, octagon trademark art or brand colors.
- ui.js: `GROUPS.ufc = null`. Menu (≡): add to the Learn group after Glossary: `{ area: 'ufc', label: 'UFC', sub: 'Fight cards · market favorites', icon: <same paths> }`.
- Group head: `<div class="group-head" data-group="ufc" hidden><h1>UFC</h1><p class="lede">Who the betting market favors in each fight, and how the favorites did.</p></div>` (this is the 1-line page intro).
- Screen: `<section class="screen" id="screen-ufc" data-group="ufc" aria-labelledby="ufc-title" hidden><h2 class="screen-title visually-hidden" id="ufc-title">UFC</h2><div id="ufc-body"></div></section>`.

## 2. Screen, top to bottom (all text exact)

**A. "How UFC bets work"** — `render.learnBox(..., 'How UFC bets work')`, always open (no "Show me more"), 3 short bullets:
1. "Here a UFC bet is a [moneyline]: you pick who wins the fight. No points, no spread."
2. "The [favorite] has minus odds (−200: risk $200 to win $100). The [underdog] has plus odds (+170: risk $100 to win $170)."
3. "The % next to each price is its [break-even]: how often that fighter must win for the bet to pay off over time."
Underlines: `term('moneyline','moneyline')`, `term('minus-odds','favorite')`, `term('plus-odds','underdog')`, `term('break-even','break-even')` (existing glossary keys; "favorite"/"underdog" are aliases there — no new glossary entries in v1).

**B. "Next card"** — `<h2 class="day-head">Next card</h2>`, then a `.card`:
- Event name (h3, 700), e.g. "UFC 335: Oliveira vs. Lopes"
- "Sat, Dec 12, 2026 · T-Mobile Arena, Las Vegas"
- "Start time: " + `start_times_note` if present, else "Start time: not posted yet."
- If `notes`: small muted "Heads up: " + notes.
- Source line (small muted, inside the card under the header):
  "Prices: {odds.type}. Source: {domain of odds.source, plain text, not a link}. Captured {Mon D, YYYY}. Not BetMGM prices."
  Do not print `odds.sportsbook` (it repeats "BetMGM"). The word "BetMGM" appears only in "Not BetMGM prices."

Then one fight tile per fight, **card order** (main event first). Why: there's no model here, so a "strongest first" list would read like a ranked bet list; card order matches the broadcast and the source, and keeps the headline fight on top. (Football's "Most likely" ranks because it's a top-5; this is the whole card.)

Fight tile (`article.card.ufc-fight`):
- Head row (small, muted): "{weight} · {rounds} rounds" + tag "Main card" / "Prelims" when `card` is set (null → no tag).
- Two side tiles in the existing `.q-sides` grid, as non-button `<span class="side-add is-off">` (no "+"):
  `side-name` = fighter name; `side-book num` = "−137 57.8%" (price, then break-even % to 1 decimal in lime, per DESIGN); `side-win` = "$100 wins $72.99" (`plain.winOn`).
  Favorite's tile adds class `is-fav`: 2px lime border + `pick-tag` "Favorite" (same look as football's "Most likely" tile; add CSS `.side-add.is-fav` mirroring `.slip-add.side-add.is-likely`).
- Under the tiles: "Market's chance: {Fav name} {57.1%} ({juice} removed)" — "Market's chance" = `term('implied-probability', "Market's chance")`, "juice" = `term('juice','juice')`. Percent to 1 decimal.
- Equal prices: no `is-fav`, line reads "Even fight: the market has no favorite."
- Missing/invalid price on either side: both tiles show `side-win muted` "No prices yet", no % and no chance line.

**C. "Last card: results"** — `<h2 class="day-head">Last card: results</h2>`, header card same as B (event, date, place, notes, source line; no start time).
One row per fight (`li`, card order, min-height 44px):
- Chip (existing result chips — DESIGN forbids emoji except 🧠, so no ✅/❌): `chip st-won` "Won" / `chip st-lost` "Lost" / `chip st-push` "Draw" or "NC" / muted "No result yet".
- "Favorite: {name} {−172 63.2%}" then "Winner: {winner} · {method}, R{round}{, time if present}".
  Draw/NC row: "Draw — bet refunded" / "No contest — bet refunded".
- Small note under the list: "Draw or no contest: the bet is refunded, so it doesn't count in the record."

**D. "Favorites record"** — `.card`, sums every final card:
- Big line (800, tabular): "9–5"
- "If you'd bet $100 on every favorite: +$82.44 (on $1,400)" — green if > 0, rose if < 0.
- Small muted: "{n} fights on {c} card(s). That's a tiny sample — a few upsets swing it."

**E. Closing line** — `<p class="learn learn-line" role="note">🧠 Market favorite, not proven. Practice only.</p>`

Footer (`rg-footer`) stays; corner ? and % stay.

**Empty/error states:** no upcoming card → B shows "No upcoming card yet." No final card → C shows "No finished cards yet." and D shows "No record yet." An upcoming card whose date is before today shows "Waiting for results." under its header. A broken JSON file fails `node app/build.js` loudly (same as app-data). No loading state (data is inlined).

## 3. Data in

- build.js reads every `data/ufc/*.json` (sorted by filename), keeps `schema === 'ufc-card-v1'`, inlines `window.BL_UFC = [...]` (via `safeInline`). Add `ufc.js` to SCRIPTS before `screens.js`. Optional `opts.ufcDir` so tests can point at a frozen copy.
- `--public` without `--with-prices`: strip `a_odds`/`b_odds` (tiles show "No prices yet"; record shows "No record yet"). Ask Nebula if she wants UFC prices public.
- Next card = the **earliest-dated** `status: "upcoming"` card (if several, the soonest is "next"). Last card = the **latest-dated** `status: "final"`. Record = every final card.
- Dates are `YYYY-MM-DD`: parse as a local calendar date (split the string), NOT `Date.parse` (UTC shifts it a day in the US).

## 4. app/src/ufc.js — pure functions (UMD like picks.js; uses odds.js)

- `noVig(aOdds, bOdds)` → `{ a, b }` with `a = be(a)/(be(a)+be(b))`; null if either price invalid.
- `favorite(f)` → `{ side:'a'|'b', name, price, chance }`; lower price wins (−172 < +145); null if equal or a price is missing/invalid.
- `grade(f)` → `'won' | 'lost' | 'draw' | 'nc' | 'none'`. `method` starting "Draw" → draw; "No contest"/"NC" → nc (case-insensitive); else winner === favorite name → won, winner === other fighter → lost; no favorite or no winner → none.
- `record(cards)` → `{ won, lost, excluded, staked, net, fights, cards }` over `status === 'final'` cards. won: `net += odds.profit(price, 100)`; lost: `net −= 100`; `staked = 100 × (won + lost)`. Sum unrounded, round once at display (rounding each fight gives $82.43 — wrong).
- `nextCard(cards, today)`, `lastCard(cards)`, `domainOf(url)`, `dateText('2026-12-12')` → "Sat, Dec 12, 2026".
- `start(BL_UFC, document)` renders into `#ufc-body`; wrapped in try/catch like picks.js.

## 5. Expected numbers (Tester: app/test/ufc.test.js against the two real files)

be(−X) = X/(X+100); be(+X) = 100/(X+100); no-vig fav = be(fav)/(be(fav)+be(dog)). Shown to 1 decimal.

**Riyadh, 2026-12-05 (final)** — favorite, no-vig, result:

| # | Favorite | be fav + be dog = sum | No-vig | Result | $100 profit |
|---|---|---|---|---|---|
| 1 | Adesanya −172 | .6324 + .4082 (+145) = 1.0405 | 60.8% | Lost (Kopylov) | −100 |
| 2 | Machado Garry −154 | .6063 + .4484 = 1.0547 | 57.5% | Won | +64.94 |
| 3 | Riley −125 | .5556 + .4878 = 1.0434 | 53.2% | Won | +80.00 |
| 4 | Dulatov −162 | .6183 + .4255 = 1.0439 | 59.2% | Lost | −100 |
| 5 | Abdullaev −310 | .7561 + .2857 = 1.0418 | 72.6% | Lost | −100 |
| 6 | Tuchalov −185 | .6491 + .3937 = 1.0428 | 62.2% | Won | +54.05 |
| 7 | Satybaldiev −150 | .6000 + .4444 = 1.0444 | 57.4% | Won | +66.67 |
| 8 | Hussein −200 | .6667 + .3704 = 1.0370 | 64.3% | Won | +50.00 |
| 9 | Rebecki −141 | .5851 + .4566 = 1.0417 | 56.2% | Lost | −100 |
| 10 | Letho Duclos −123 | .5516 + .4975 = 1.0491 | 52.6% | Won | +81.30 |
| 11 | Filho −135 | .5745 + .4673 = 1.0418 | 55.1% | Won | +74.07 |
| 12 | Andrusca −130 | .5652 + .4762 = 1.0414 | 54.3% | Won | +76.92 |
| 13 | Tulio −192 | .6575 + .3846 = 1.0422 | 63.1% | Lost | −100 |
| 14 | Daniyalbekov −290 | .7436 + .2985 = 1.0421 | 71.4% | Won | +34.48 |

Record **9–5**, 0 excluded. Wins: 10000/154 + 10000/125 + 10000/185 + 10000/150 + 10000/200 + 10000/123 + 10000/135 + 10000/130 + 10000/290 = 582.4365. Net = 582.4365 − 500 = **+$82.44** on **$1,400** staked.
Break-even checks: Adesanya −172 → 63.2%, Kopylov +145 → 40.8%.

**UFC 335, 2026-12-12 (upcoming)** — favorite no-vig:
Oliveira −137/+130 → .5781/(.5781+.4348) = **57.1%** · Pavlovich −189/+184 → .6540/1.0061 = **65.0%** · Moreno −200/+180 → 28/43 = **65.1%** · Pinas vs. Ewert → **No prices yet** · Ewing −263/+235 → .7245/1.0230 = **70.8%** · Padilla −222/+205 → .6894/1.0173 = **67.8%** · Haddon −313/+275 → .7579/1.0245 = **74.0%** · Pasley −345/+295 → .7753/1.0284 = **75.4%** · Montague −139/+122 → .5816/1.0320 = **56.4%** · Conceicao −233/+205 → .6997/1.0276 = **68.1%**.
Break-even checks: Oliveira 57.8%, Lopes 43.5%; $100 on Oliveira wins $72.99.
Next card = UFC 335; Last card = Riyadh.

## 6. Acceptance checks

- 320px and 390px: no sideways scroll; 5 tab labels don't overlap; fighter names wrap inside tiles (long ones like "Jacqueline Cavalcanti", "Matthieu Letho Duclos"). Desktop: tiles stay 2-up, cards max width as other screens.
- Keyboard: UFC tab and every underlined term reachable with Tab; focus ring visible; tab gets `aria-current="page"`.
- Every tap target ≥ 44px (tab, terms, result rows).
- No outside requests or links on the UFC screen (sources are plain text).
- No "lock", "guarantee", "sure thing", "free money" anywhere on it (add to banned-words test if one exists).
- "BetMGM" appears only as "Not BetMGM prices."
- No real-money actions: no slip, no "+", no sportsbook links.
- Footer and corner ? / % still visible on UFC.
- `node --test` passes (old + new tests); `node app/build.js` regenerates app/index.html with the UFC tab.

## 7. Files the Builder touches

- app/src/ufc.js (new)
- app/build.js (read data/ufc, inline BL_UFC, add to SCRIPTS, public strip)
- app/src/index.template.html (tab, group head, screen section)
- app/src/ui.js (GROUPS, MENU item)
- app/src/screens.js (call `BL.ufc.start`) if that's where screens start
- app/src/styles.css (`.ufc-*`, `.side-add.is-fav`)
- app/test/ufc.test.js (new)
- app/index.html (regenerated)

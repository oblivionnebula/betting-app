# S1 — "Our Slip" tab (spec)

Asked by Nebula live, 2026-12-06: "Let's do a specific spot where this is our slip, so you can find it." She chose **both, side by side** and **its own bottom tab "Our Slip"** (DECISIONS.md, last two bullets). Also closes BOARD T12 (weekly parlay tracker).
One focused change: a new tab with two cards. No new storage key, no outside requests, no sportsbook links, no real-money actions.

## 1. Tab, menu, layout

- 6th visible bottom tab, after UFC, before the hidden Lab tab: `<button type="button" class="tab" data-tab="ourslip">` + icon + `<span>Our Slip</span>`.
- Icon (ticket with a check; same SVG attributes as the other tabs; no brand art):
  `<path d="M3.5 6.5h17v3.5a2 2 0 0 0 0 4v3.5h-17V14a2 2 0 0 0 0-4z"/><path d="m8.5 12 2.2 2.2 4.8-4.7"/>`
- ui.js: `GROUPS.ourslip = null`. Menu (≡): first item of the **Track** group: `{ area: 'ourslip', label: 'Our Slip', sub: 'Nebula’s parlay · team practice parlay', icon: <same> }`.
- Group head: `<h1>Our Slip</h1><p class="lede">Nebula's weekly parlay and the team's practice parlay, side by side.</p>`
- Screen: `<section class="screen" id="screen-ourslip" data-group="ourslip" aria-labelledby="ourslip-title" hidden><h2 class="screen-title visually-hidden" id="ourslip-title">Our Slip</h2><div class="ourslip-grid"><div id="ourslip-mine"></div><div id="ourslip-team"></div></div></section>`
- **Side by side:** at ≥ 900px `.ourslip-grid` is 2 columns (gap 16px) and `main` widens to max 1072px **only while this tab is open** (body class `is-wide`, set/removed in selectTab). Under 900px: stacked, Nebula's card first.

### Bottom bar at 320px (fix needed)
Bar padding 8px each side → 6 tabs at 320px = **50.7px each**; at 390px = 62.3px. "Calculators" at Inter 600 11.5px is ≈ 60–62px, so it already clips/overlaps at 320px (5 tabs = 60.8px) and is borderline at 390px. Fix, in styles.css:
- `.tab span { max-width: 100%; overflow: hidden; white-space: nowrap; }`
- `@media (max-width: 420px) { .tabbar { padding: 0 2px; } .tab { font-size: 10.5px; letter-spacing: 0; } }`
- `@media (max-width: 359px)`: Calculators shows **"Calc"**: markup `<span><span class="tab-full">Calculators</span><span class="tab-short">Calc</span></span>`, button gets `aria-label="Calculators"`; `.tab-short` hidden above 359px, `.tab-full` hidden at/below it.
- Icons stay 22px; tab min-height 44px unchanged.

## 2. Section A — "Nebula's weekly parlay" (`#ourslip-mine`, a `.card`)

Real bet she places herself; the app only records it. Public build (`BL_PUBLIC`): heading reads "Your weekly parlay" (storage is per device, so a visitor sees their own record, never Nebula's).

Top to bottom (exact text):
1. h2 "Nebula's weekly parlay"
2. `p.small` "You place this bet yourself. The app only keeps the record." + " Saved on this device only."
   Storage blocked: "This browser won't let the app save, so this record lasts until you close the page."
3. **This week** (Mon–Sun, `slip.weekStart`): eyebrow "This week · Mon Nov 30 – Sun Dec 6".
   - None logged → `p.empty` "No parlay logged for this week yet." + primary button "Log this week's parlay".
   - One logged → the logged card (A5). One per week in v1; to change it, Delete and log again.
4. **Log form** (inline, opens under the button; focus moves to its heading "Log your parlay"):
   - "Legs" (`term('leg','Legs')`). Button "Use the legs in my slip ({n})" copies `BL.slipStore.legs` (slip itself unchanged). n = 0 → disabled + small "Your slip is empty. Tap + on any game to add a pick."
   - "Add a leg by hand": field "What you picked" (placeholder "e.g. Packers to win"), field "Odds" (placeholder "e.g. −150"), button "Add leg". Uses `slip.propLeg` (market `prop`, graded by tapping). Errors: "Type what you picked." / `odds.ODDS_ERROR`. Duplicate/conflict/too many: existing slip messages.
   - Each leg row: label; game (if any); field "Odds on your ticket" prefilled (the book's price may differ from ours) with the live % beside it (`−150 60.0%`); "Remove" button.
   - "How much you bet" (`term('stake', …)`) `$` field, placeholder "50". Helper: "Your plan: $50–$100 a week." Over 100 → rose `p.warn` "That's more than your $50–$100 weekly plan." (still saves). Outside 1–1,000 → "Enter an amount from $1 to $1,000."
   - "Sportsbook (optional)", text, maxlength 40, placeholder "Where you placed it".
   - "Payout on your ticket (optional)" + small "Sportsbooks round a little differently. If your ticket shows a payout, type it here and we'll use it." Must be > stake, else "The payout should be more than what you bet."
   - Live summary (`aria-live="polite"`): `term('combined-odds','Combined odds')` · "Needs to win" + `helpQ('break-even')` (lime, 1 decimal) · `term('payout','Pays if all win')` · "Profit". < 2 legs: "A parlay needs at least 2 legs."
   - Buttons "Save to Our Slip" (primary) · "Cancel". Saved message: "Saved. It's in Our Slip under this week."
5. **Logged card:** "Week of Nov 30" + status chip (Pending / Partly graded / Won / Lost / Push) · "Sportsbook: {name}" or "Sportsbook: not noted" · legs with odds + %, result chip; auto-graded legs say "Grades itself when the final score is in."; typed legs get Won / Lost / Push buttons (same as Tickets) · Stake · Pays if all win → becomes Returned · Net (green/rose) · Delete → "Delete this week's record for good?" "Yes, delete" / "Keep it".
6. **Season so far:** h3 "Season so far"; big net (800, tabular, green > 0, rose < 0) "+$134.20"; line "Record 2–5–0 (won–lost–push) · $450.00 bet"; then one row per past week, newest first: "Week of Nov 23 · 3 legs · $50.00 · Lost −$50.00". Empty: "No weeks logged yet." Open tickets not counted: "{n} still open."

### Storage (reuse, no new key)
Weekly records are tickets in `fts.tickets.v1`, built with `slip.makeTicket(legs, 'parlay', stake, …)` plus `kind: 'weekly'`, `book` (string ≤ 40, or null), `weekOf` ("YYYY-MM-DD", local Monday), `bookPayout` (number or null). Old tickets (no `kind`) = practice, unchanged.
- slip.js: add `isWeekly(t)`, `practiceOnly(list)`, `weeklyOnly(list)`. `isTicket` still passes weekly tickets (extra fields ignored).
- `gradeTicket`: weekly + won + no push + `bookPayout` → `returned = bookPayout`.
- slip-ui.js: Progress → Tickets and its tally use `practiceOnly` (weekly records must not appear as "pretend money"). Expose `BL.slipTickets = { list, add, remove, setResult, onChange }` so our-slip.js shares the same array (no double-writes). Season = `slip.tally(weeklyOnly(list), finalFor)`.

## 3. Section B — "Team practice parlay" (`#ourslip-team`, a `.card`)

1. h2 "Team practice parlay" + tag `chip` "Practice"
2. `p.small` "Practice — not a real bet. Not BetMGM prices." (the only "BetMGM" on the tab)
3. "Week 13 · 2026" + status chip (Open / Won / Lost / Push)
4. One row per leg: label ("Broncos to win (vs Dolphins)") · price + break-even (`−1140 91.9%`, % lime) · "Market's chance 89.4%" (`term('implied-probability',"Market's chance")`) · kickoff (Pacific, `slip.whenText`) · result chip (Open / Won / Lost / Push).
5. Summary `dl`: Combined odds "−118" (corrected: an earlier draft said "+85", which was wrong — decimals under 2.0 give minus American odds) · "$100 wins $84.80" · Needs to win "54.1%" · "Market's chance all 3 hit: 49.7%"
6. Rose `warn-box`: "Every leg must win. One miss and the whole ticket loses."
7. `p.small` "How we pick it: the 3 strongest who-wins practice picks with the highest market chance, one per game, skipping any game with a QB warning. Logged before kickoff."
8. `render.moreHtml` "Show me more" → learnBox: "The market's chance (49.7%) is below what this ticket needs (54.1%). If the market is right, a $100 ticket like this loses about $8.19 on average. That gap is the house edge stacking up on every leg."
9. "Practice record": "0–0–0 · Net per $100 ticket: $0.00 · 1 open". Then past weeks, newest first: "Week 12 · 3 legs · Lost −$100.00".
Empty (no files): "No team parlay yet this week." Fresh file / pending legs: no loading state (inlined).

### Data and grading
- build.js `readSlips(dir)` like `readUfc`: every `data/slips/*.json`, sorted, `schema === 'team-parlay-v1'`; inline `window.BL_SLIPS`. Broken JSON fails the build. `opts.slipsDir` for tests. `--public` without `--with-prices`: drop `price` (rows show "Price hidden on this version"; summary + record show "Prices hidden on this version").
- "This week" = highest (season, week); others = record.
- New `app/src/our-slip.js` (UMD, pure functions testable in node; requires odds, parlay, slip): `toTicket(teamSlip)` turns a file into a ticket shape (`type:'parlay'`, `stake`, legs `{ odds: price, market:'moneyline', side, gameId, result }`); side = `'HOME'` if `leg.side` equals the home code (last part of `game_id`, `2026_13_MIA_DEN` → home DEN), else `'AWAY'`. Grade with `slip.gradeTicket` (a leg's own `result` in the file wins over the score; non-NFL legs use only the file's `result`). Record = `slip.tally` over past + current. `teamNumbers(file)` → `{ decimal, american, profit100, breakEven, allHit }`, allHit = product of `market_chance`.
- Add `our-slip.js` to SCRIPTS after `slip-ui.js`; start from screens.js in try/catch. Re-render on `bl-finals`.

## 4. Expected numbers (team-2026-w13.json)

| Leg | Price | Decimal = 1 + 100/X | Break-even X/(X+100) | Market chance |
|---|---|---|---|---|
| DEN | −1140 | 1.087719 | 1140/1240 = 91.9% | 0.894 |
| CIN | −397 | 1.251889 | 397/497 = 79.9% | 0.753 |
| GB | −280 | 1.357143 | 280/380 = 73.7% | 0.738 |

- Combined decimal: 1.087719 × 1.251889 = 1.361704; × 1.357143 = **1.848027**
- American (decimal under 2.0): −100 / (1.848027 − 1) = **−117.92** → shown "−118" (corrected: the earlier "+84.80 → +85" was wrong)
- $100 → profit **$84.80**, payout **$184.80**
- Break-even: 1 / 1.848027 = **54.11%** → "54.1%"
- All hit: 0.894 × 0.753 = 0.673182; × 0.738 = **0.496808 → 49.7%**
- Average result per $100: 0.496808 × 184.8027 − 100 = **−$8.19**
- Status today: all legs pending → "Open"; record "0–0–0", 1 open, net $0.00.
- Grading checks (fake finals): DEN 24–MIA 10 → leg won; CLE 20–CIN 17 → leg lost and ticket Lost, returned $0, net −$100.00.
- Weekly: legs −110, +120, stake 50 → decimal 1.909091 × 2.2 = 4.2 → combined +320, needs 23.8%, pays $210.00, profit $160.00. With `bookPayout` 209.5 and won → returned $209.50.

## 5. Acceptance checks

- 320px and 390px: no sideways scroll; every `.tab span` has scrollWidth ≤ clientWidth (6 tabs; also with Lab on at 390px); "Calc" only under 360px. Desktop ≥ 900px: two columns side by side.
- Keyboard: tab, form fields, Won/Lost/Push, Delete reachable; visible lime focus ring; tab gets `aria-current="page"`; every field has a `<label>`.
- Every tap target ≥ 44px.
- No outside requests or links on this tab; no sportsbook links.
- No "lock", "guarantee", "sure thing", "free money" (add to the banned-words test).
- "BetMGM" in app text only as "Not BetMGM prices." (her typed sportsbook name is her data, escaped, not app text).
- No real-money actions: nothing places, sends or links a bet.
- Every localStorage read/write inside try/catch; app works with storage blocked; old saved tickets still load and show in Tickets; weekly ones don't.
- Typed text goes through `esc()` / `textContent`.
- Footer, corner ? and % visible.
- `node --test` passes (old + new); `node app/build.js` rebuilds app/index.html.

## 6. Files

app/src/our-slip.js (new) · app/src/slip.js · app/src/slip-ui.js · app/src/ui.js · app/src/index.template.html · app/src/styles.css · app/src/screens.js · app/build.js · app/test/our-slip.test.js (new) · app/test/browser.test.js (tab fit) · app/index.html (rebuilt). Do not change data/slips/team-2026-w13.json.

## 7. Questions for Nebula (safe default used meanwhile)

1. Tab position: **default last visible (after UFC)**. Want it closer to the left (e.g. right after Learn)?
2. "Calculators" shows as "Calc" on very small phones (under 360px). OK, or rename the tab everywhere?
3. Public site: **default "Your weekly parlay" (each visitor's own device)**. Want your real record shown publicly? That needs you to send it so the team adds it to the repo.
4. One weekly parlay per week (**default**) or allow more than one?
5. Confirm the team parlay rule in DECISIONS (still a Manager default).

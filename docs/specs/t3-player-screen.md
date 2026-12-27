# T3 — Player screen: last 5, season numbers, usage, results vs the line, "why this stat matters"

Paige (Planner), 2026-12-27. Source: BRIEF §6 ("Matchup and player screens… last five completed games, season context, opponent data, and player usage. Include passing, running backs, and quarterback rushing. Explain why each stat matters in the selected market"), BRIEF §4 ("Historical results… Calculate against the exact line on the card… Never convert a historical hit rate directly into a projected win probability"), BRIEF §8 (last 5, season stats, percentages) and BOARD T3 ("still missing: a player screen… and 'why this stat matters' per market"). The team side is already built (Games, G1 "How they're doing", W1 "Why this pick"); T48 put "how each stat is counted" in the glossary. This spec adds only the player side.

**Hard limits:** data only from the free nflverse files already in `data/nflverse/` plus lines already saved in `data/snapshots/`. 0 EndzoneAPI credits. No new outside site, no key, no paid service, no new internet call from the app (the existing Open-Meteo / ESPN calls stay the only ones). No player photos (`headshot_url` is never used; DECISIONS 2026-11-28: team-color badges, no photo license).

## What it does, in plain words
Tap a player's name and a sheet opens showing: his last 5 games (who he played, the stat for this bet, how much work he got), his season numbers, and, for each game, how he did against that game's saved line, or "No line saved" when we don't have one. When it's opened from a prop card, it also counts how his last 5 games did against **that card's** line ("3 of 5 over 49.5"), labeled as a count of past games, never as a chance to win. A short "Why this stat matters" learning box explains what drives this stat for this kind of bet.

**Who:** Nebula researching a prop and explaining it on camera ("Is a strong last-five stretch meaningful?"); beginners learning what to look at.

## Markets covered (v1)
| Bet (snapshot `market`) | Who | The stat (nflverse column) | Usage shown (nflverse columns) |
|---|---|---|---|
| QB passing yards (`player_pass_yds`) | QB | `passing_yards` | `attempts`, `completions` |
| QB rushing yards (`player_rush_yds`, player is a QB) | QB | `rushing_yards` | `carries` |
| RB rushing yards (`player_rush_yds`, player is an RB) | RB | `rushing_yards` | `carries`, `targets` |
| Receiving yards (`player_reception_yds`) | WR, TE (and RB) | `receiving_yards` | `targets`, `receptions`, `target_share` |
| Receptions (`player_receptions`) | WR, TE (and RB) | `receptions` | `targets`, `target_share` |

Anytime touchdown is **out of scope** (yes/no bet, not a number over/under; see Q6). A player's "kind" (QB / RB / WR / TE) comes from the `position` column. A QB with both a passing and a rushing view gets both (two market tabs on his sheet, see T3b).

## Data source (exact files and columns)
- `data/nflverse/stats_player_week_2026.csv.gz` (one row per player per game he recorded stats in). **Already read by repo code** (so certain to exist): `player_id`, `player_display_name`, `team`, `week`, `season_type`, `game_id`, `passing_yards`, `receiving_yards`, `receptions`, `targets`.
  **Standard nflverse `stats_player` columns T3a also needs (not yet read anywhere in the repo; Viv checked the 2026 file header on 2026-12-27 and all seven are present):** `position`, `opponent_team`, `attempts`, `completions`, `carries`, `rushing_yards`, `target_share`. T3a's first test reads the file header and asserts every column above is present. **If any is missing or renamed, the Builder stops and the task goes to Blocked with the header printed. Do not guess a substitute column.**
- `data/nflverse/games.csv`: `game_id`, `gameday`, `home_team`, `away_team`, `result` (only final games count), `location` (neutral site) — already used by `pick_reasons.py`.
- Saved lines: `data/snapshots/2026-11-27-DEN_PIT-props.json` → `props[]` rows with `gsis_id` (= nflverse `player_id`), `game_id`, `market`, `bookmaker`, `line`, `over_odds`, `under_odds`, `captured_at`. This is the **only** saved per-game player line in the repo today (one game, 2026_12_DEN_PIT, 7 books). Default: use the `bookmaker == "betmgm"` row only, labeled "BetMGM, saved Fri Nov 27 before kickoff" (same choice as Learn → Props; see Q4 for the backtest files).
- Not used: snap counts (not in our nflverse files; the only snap file is one game from Pro-Football-Reference), `injuries_2026.csv` (stays on game cards), weather (game cards already show it).

**Counting rules (write them in code comments and the sheet's small print):**
- Regular season 2026 only (`season_type == 'REG'`), final games only, and only games with `gameday` **before** the build's as-of date (same rule as G1 `recordsThrough`; a past-date rebuild must not see later games).
- "Last 5" = his 5 most recent games **with a stats row**. nflverse has no row when a player didn't record a stat, so we can't tell "inactive" from "on the field, no stats". Label: "Last 5 games he has stats for". A team's bye or a missed game is simply not a row; never fill it with 0.
- A stat that is empty in the file = missing (shown "—"), not 0. A real 0 shows as 0.
- Fewer than 5 games: show what exists and say "Only 3 games so far."
- Season numbers: games counted, total, per-game average (half-up to 1 place), and the middle game (median) for the bet's stat; usage per game for the usage columns; `target_share` shown as a season average of game values, as a % ("Share of team targets: 24%").

## The screen (T3b; Dahlia may refine look within DESIGN.md)
A bottom sheet (same component as the help sheet) titled with team badge + player name + kind ("QB"). Top to bottom:
1. Small muted line: "From free NFL stats (nflverse), regular season, through Sun Dec 21." Data status always visible.
2. Market tabs (segment row, only the markets that apply to him; opened from a prop card → that card's market is selected).
3. **Last 5 games** (`term('last-5')`), newest first. One row per game: date · "vs Bears" / "at Bears" / "(neutral site)" · the stat big (Inter 800, tabular) · usage small ("31 attempts", "14 carries · 2 targets", "8 targets · 6 catches") · **That game's line** column: "Over 54.5 (BetMGM)" / "Under 54.5" / "Push 55" for a saved line, otherwise "No line saved" in muted text. Over/Under/Push are written words in neutral text color (no green/rose: no side was chosen, so it's not a win or loss).
4. **Against this card's line** (only when opened from a prop card): "His last 5 games vs 49.5: 3 over, 2 under, 0 pushes (3 of 5 = 60%)." Under it, always, in small text: "This counts past games. It is not the chance he goes over next game. 5 games is a small sample." Plus the card's price with its break-even next to it ("−115 · 53.5% to break even", DESIGN "odds always come with their percentage"). Hit rate and break-even never sit in the same sentence as "chance", "likely" or "probability" for the hit rate. A whole-number line can push; pushes are counted separately and the % is over (over + under) with the denominator written: "3 of 5".
5. **Season so far** (`term('season-stats')` if Tia adds it, else plain heading): "12 games · 2,940 passing yards · 245.0 a game · middle game 238 · 33.1 attempts a game".
6. **Why this stat matters** (T3c text), in the `.learn` box ("🧠 What this means"), 3 bullets for the selected market.

States: no player data in the file (old data) → the name isn't a button, no error. Player has 0 games → "No games with stats yet this season." Saved line exists but the game isn't final → "Line saved: 54.5 · game not played yet."

Phone/keyboard/look: 320/390/1280 with no sideways scroll; last-5 rows wrap rather than scroll (at 320 the line column drops under the stat). Every term button ≥ 44px tall; market tabs are real buttons/radio group, arrow keys or Tab work; Escape closes the sheet and focus returns to the player name that opened it. Colors and fonts from DESIGN.md tokens only; all numbers tabular-nums; underlined (dotted) glossary words: `passing-yards`, `rushing-yards`, `receiving-yards`, `receptions`, `qb`, `rb`, `wr`, `te`, `line`, `last-5`, `hit-rate`, `break-even`, `push`. No promise words (`plain.bannedIn` finds none).

## Tasks (build in order)

### T3a — Player data build script + tests (Bianca, then Tess; no screen)
New `scripts/player_cards.py` with pure functions (`load_stats`, `last5`, `season`, `saved_lines`, `player_card`), called from `scripts/build_app_data.py` to add `players` and `playersThrough` to `app/samples/app-data.json`. New `scripts/test_player_cards.py`.
Shape per player: `{ id, name, team, kind: "QB"|"RB"|"WR"|"TE", markets: { pass_yds?, rush_yds?, rec_yds?, receptions?: { last5: [ {date, gameId, opp, where, stat, usage:{...}, line: {value, book, side:"Over"|"Under"|"Push", odds:{over, under}} | null } ], season: {games, total, avg, median, usage:{...}} } } }`. `line: null` means "No line saved"; the script never fills in a line.
Players included: Q2 default (see below).
Acceptance checks:
1. When I run `python3 -m pytest scripts/test_player_cards.py`, the header test passes (all columns in "Data source" present) or fails naming the missing column.
2. When I look at two players Tess picks (one QB, one receiver from DEN or PIT), every last-5 stat, usage number, season total/average/median matches her own count from the CSV (independent reader, not the script). Tess writes the expected numbers into the test.
3. For the DEN @ PIT game (2026_12_DEN_PIT), a player with a BetMGM line for that market shows that line, book "BetMGM", and the correct Over/Under/Push from his real stat; every other game row has `line: null`. No row outside that game has a line.
4. Edge tests: a whole-number line equal to the stat = "Push"; an empty stat cell = missing, not 0; a real 0 stays 0; a player with 3 games returns 3 rows; a past as-of date (`build_app_data.py 2026-12-01`) includes no game on or after Dec 1.
5. No network: the test blocks sockets and still passes. `app-data.json` grows by less than 150 KB (print size; if over, stop and ask the Manager).
6. All existing Python and node tests pass unchanged.

### T3b — Player sheet (Bianca; Dahlia design check; Tess; Ruby)
New `app/src/players.js` (`playerSheetHtml(player, market, cardLine?)`), added to `build.js` `SCRIPTS`; entry point per Q1 default: the player name on each Learn → Props card becomes a `term`-style button that opens the sheet with that card's market and line. Styles in `app/styles.css`. Tests `app/test/t3-player-sheet.test.js` (+ browser checks, outside requests blocked as in T43).
Acceptance checks:
1. When I tap Bo Nix's name on his Passing yards card, I see his sheet with Passing yards selected, 5 game rows newest first, each with passing yards and attempts, and a QB rushing tab beside it.
2. When I look at the DEN @ PIT row, I see "Over/Under/Push N (BetMGM)"; every other row says "No line saved".
3. When I read "Against this card's line", I see "N of 5" with the %, pushes counted separately, the break-even % next to the price, and the sentence "This counts past games. It is not the chance he goes over next game." Nowhere is the hit rate called a chance, probability or "likely".
4. When I view at 320, 390 and 1280 px, nothing scrolls sideways, and with keyboard only I can open the sheet from the name, switch market tabs, open each underlined word, and Escape back to the name.
5. When the data has no `players` key, Props cards look exactly as before (names not buttons), and no error appears.
6. No new outside request (network test), no promise words, footer still there; all old tests pass.

### T3c — "Why this stat matters" text (Tia; Tess; Ruby)
`MARKET_WHY` in `app/src/players.js` (or a small `app/src/market-why.js`): exactly 3 short bullets for each of the 5 markets above, shown in the `.learn` box of the sheet. Starting points (Tia writes the final words; ≤ 20 words a bullet, everyday language, no real numbers):
- Passing yards: yards follow how often he throws (attempts); game script (a team behind throws more); wind and the opponent's pass defense nudge it.
- QB rushing yards: designed runs vs scrambles; a few long runs drag the average (check the middle game); sacks don't count against his rushing.
- RB rushing yards: carries drive it; a teammate back's injury moves carries; a team far ahead runs more late.
- Receiving yards: targets and share of team targets drive it; one long catch inflates the average; QB change matters.
- Receptions: targets matter more than yards; short-catch players can go over catches and under yards.
Each market's last bullet or a 4th line links lessons 17–20 by number in plain text (as T48 did). Only existing glossary keys in `[[key|word]]`.
Acceptance checks:
1. When I switch market tabs on a sheet, the learning box changes to that market's 3 bullets.
2. When I read all 15 bullets, none contains a real player, team, statistic, sportsbook, or promise word, and none calls a hit rate a chance.
3. Every underlined word opens an existing glossary sheet.
4. Text-only change: the T3b layout tests pass unchanged.

### T3d — Wider way in: "Players in this game" (Waiting on Nebula, Q1/Q2)
Only if Nebula picks Q1 b or c: a "Players in this game" list on each game card's Show me more (or a Players segment). Not built on defaults.

## Open questions for Nebula (safe defaults used; T3a, T3b, T3c can be built on them; T3d waits)
- **Q1: Where do you open a player's page?** a) Tap the player's name on a Learn → Props card (default; no new tab or list, smallest change). b) Also a "Players in this game" list on every game card. c) A new Players area with search. *Changes what users see → goes to Nebula. b/c become T3d after a Designer spec.*
- **Q2: Which players get a page?** a) For each team playing in the next 14 days: the QB with the most passing attempts in his team's latest game, the 2 RBs with the most carries over the team's last 3 games, the 3 WR/TEs with the most targets over the last 3 games, plus anyone with a saved line (default; rule-based, ~6 per team). b) Only players with a saved line (DEN/PIT today). c) Every QB/RB/WR/TE with stats this season (bigger data file).
- **Q3: "Against this card's line" on an old card** (today all saved lines are from Nov 27): a) count his latest 5 games against it and say the line's date (default). b) Count the 5 games before that card's game (the pre-game picture). c) Don't show the count for cards whose game is over.
- **Q4: Use the receiving-yard lines saved in our backtest files** (`backtests/median_gap_v3_rows.json`, about 30 receivers, open/close, sportsbook not recorded)? a) No, only the BetMGM snapshot (default; source unclear). b) Yes, labeled "closing line, book not recorded". c) Ask Quinn to check the source first.
- **Q5: Snap counts** (how much of the game he played) aren't in our files. a) Leave out (default). b) Add the free nflverse snap-counts file to `fetch_nflverse.py` (same free source, no key) as a follow-up.
- **Q6: Anytime touchdown and the game's over/under** on the player page: a) Leave out of v1 (default). b) Add a "TD in N of last 5 games" row. c) Also show whether each of those games went over the game total.

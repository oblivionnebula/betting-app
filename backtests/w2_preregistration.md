# W2 "football read" v1: pre-registration (Quant, written 2026-11-30, BEFORE any W2 code or result existed)

Spec: `docs/specs/w2-football-picks.md` (Planner, 2026-11-29). This file freezes every factor, cut-off,
look-back window and strength threshold so there are **no open knobs**. It is committed on its own, before
`backtests/w2_football_read.py` exists, so git history shows the rules came first. Nothing below may change
after results are seen. If the code does not do what this file says, the code is fixed and the fix is
disclosed in the report; the rule never changes. Any later change to a rule is **a new version (v2, v3…)
that gets its own pre-registration and is tested fresh** — v1's results never carry over to it.

When this file was written, no W2 data had been downloaded and nothing outcome-related had been computed.
Only the header of `data/nflverse/games.csv` and the code of `backtests/round2.py` were looked at. (The
round 1/round 2 results were already public in `DECISIONS.md`; no threshold below was picked from them.)

Zero EndzoneAPI / connector calls. Free nflverse data only: `data/nflverse/games.csv`, nflverse
play-by-play `pbp/play_by_play_<season>.csv.gz` (seasons 2009–2026, cached in `data/nflverse/cache/`, not
committed), and `data/stadiums.json`. No Open-Meteo archive (not approved).

## The app uses exactly these rules

W2's live picks (`scripts/football_read.py`, W2b) must compute factors and strength **exactly** as written
here, so what the app shows is what was tested. Both scripts must use the same factor code (one shared
function, or the Tester checks on at least 20 past games that live and backtest give identical leans and
net counts). Text shown on a card that is marked "context only" below (home field, pace, rain/snow,
non-QB injuries) may be displayed but **never counts** toward the pick or strength.

## Common rules (same as round 2)

- **Games bet on:** regular season only (`game_type == REG`), neutral-site games excluded (`location == Home`).
- **History used for factors:** all completed games with a final score (REG and POST, any location), ordered
  by `gameday`, `gametime`, `game_id`. "A team's previous N games" = its last N such games with `gameday`
  strictly before this game's `gameday`. Windows **cross seasons** (Week 1 uses last season's games,
  including playoffs). This is the single early-season rule; there is no special Weeks 1–3 blend.
- **Teams:** relocated teams mapped OAK→LV, SD→LAC, STL→LA everywhere (games, pbp).
- **Lines:** nflverse closing consensus. `spread_line` > 0 = home favored by that many points;
  `result` = home − away score. Home covers if `result > spread_line`; equal = push. Over wins if total
  points > `total_line`; equal = push. Who-wins: picked team scores more = win; tie = push.
- **Prices:** spread/total bets use the actual closing price (`home_spread_odds` / `away_spread_odds` /
  `over_odds` / `under_odds`) when present, else −110. **Who-wins bets use the actual closing moneyline**
  (`home_moneyline` / `away_moneyline`); if missing, no who-wins bet for that game. Break-even = the price's
  implied probability; a rule's break-even = average break-even of its graded (non-push) bets.
- **Stake:** risk $100 per bet. Win pays 100×100/|odds| (negative odds) or the odds (positive odds).
  Pushes = $0, reported, excluded from win %.
- **Information:** only data from before kickoff (prior games, prior seasons, closing line). The listed
  starting QB (`home_qb_id` / `away_qb_id`) is treated as known at kickoff, as in round 2.
- **Windows:** look 2010–2015 (describe only; nothing is fitted), **TEST 2016–2025** (graded),
  **walk-forward 2026 Weeks 1–12** (only games with a final score in `games.csv` when the script runs;
  the count is stated).
- **Closing-line value:** every backtest bet is at the closing line, so CLV = n/a by construction. Live
  paper picks (W2c) record the line and price at pick time, so CLV is measured from night one going forward.

## Shared building blocks (frozen)

- **Plays (P):** pbp rows with `play_type` in {pass, run}, `epa` not missing, `qb_kneel == 0`, `qb_spike == 0`
  (same filter as round 2 R5). `posteam` = offense, `defteam` = defense.
- **Rolling team numbers, previous 10 games (G10):** pooled over the team's previous 10 games that have pbp rows:
  - `off_epa` = sum EPA / plays on offense; `def_epa` = sum EPA allowed / plays on defense (higher = worse defense).
  - `off_ypp`, `def_ypp` = same with `yards_gained`.
  - `rz_off` = red-zone TD rate: a red-zone trip = a drive (`game_id`, `fixed_drive`) by the team with any play
    (any play type) at `yardline_100 ≤ 20`; TD if that drive's `fixed_drive_result == "Touchdown"`.
    `rz_def` = same for drives by its opponents. Fewer than 10 trips in the window → missing.
  - `pf`, `pa` = points scored / allowed per game from `games.csv` scores (previous 10 games).
- **League baselines for season S** (fixed for the whole season): league-wide averages over season S−1's
  regular-season games of: EPA/play on P (`L_epa`), red-zone TD rate (`L_rz`), EPA per dropback (`L_db`).
- **Defense ranks:** for each game, rank all 32 teams by their `def_epa` as of that gameday (each team's own
  previous 10 games). Rank 1 = lowest (best). Ties → alphabetical team code.
- **Missing input** for any factor → that factor gives no lean. A cut-off written "≥" includes equality.

## Frozen factors (each = 1 vote, equal weights)

Side factors vote home (+1), away (−1) or none (0). Total factors vote Over (+1), Under (−1) or none.
Differences below are always home minus away.

| # | Factor | Exact rule | Used for |
|---|---|---|---|
| 1 | Starting QB | Usual starter = most frequent starting QB id in the team's previous 4 games (ties → the most recent). A team has a "QB change" if this game's starter ≠ usual starter. Exactly one team changed → vote for the **other** team. Both/neither/missing id → none. | Side |
| 2 | EPA matchup | D2 = (`off_epa`_H − `def_epa`_H) − (`off_epa`_A − `def_epa`_A) (= home offense vs away defense compared with away offense vs home defense). D2 ≥ +0.05 → home; ≤ −0.05 → away. | Side |
| 3 | Yards per play | D3 = (`off_ypp`_H − `def_ypp`_H) − (`off_ypp`_A − `def_ypp`_A). ≥ +0.40 → home; ≤ −0.40 → away. | Side |
| 4 | Turnovers | Margin per game over the team's previous 8 games. Giveaways = pbp plays (any type) with `interception == 1` and `posteam` = team, plus plays with `fumble_lost == 1` and `fumbled_1_team` = team. Takeaways = opponent's giveaways in the same games. D4 = margin_H − margin_A ≥ +0.5 → home; ≤ −0.5 → away. (Direction = spec's: better margin gets the vote.) | Side |
| 5 | Red zone | Side: D5 = (`rz_off`_H + `rz_def`_A) − (`rz_off`_A + `rz_def`_H); ≥ +0.10 → home, ≤ −0.10 → away. Total: Y5 = (`rz_off`_H + `rz_def`_A + `rz_off`_A + `rz_def`_H)/4 − `L_rz`; ≥ +0.05 → Over, ≤ −0.05 → Under. | Side + Total |
| 6 | Recent form | Average point differential per game over the previous 5 games. D6 ≥ +5.0 → home; ≤ −5.0 → away. | Side |
| 7 | QB form | Each listed starter's EPA per dropback (`qb_dropback == 1`, `epa` not missing, credited by `passer_id`) over **his own** previous 4 starts (any team, any season since 2009). Fewer than 2 prior starts → missing. Side: D7 ≥ +0.10 → home; ≤ −0.10 → away. Total: both QBs ≥ `L_db` + 0.10 → Over; both ≤ `L_db` − 0.10 → Under. | Side + Total |
| 8 | Non-QB injuries | **Excluded from the backtest and from the live count (context only).** Reason: "2+ starters Out" needs a starter definition (snap counts keyed by a different player id, plus a join file), report timing/format varies across seasons, and the injuries file could not be inspected before freezing. A clean, checkable rule could not be written today. Live cards may show sourced injury notes as text; they never change the pick. A version with injuries = new version, tested fresh. | none |
| 9 | Rest & travel | S9 = travel + rest. Travel: +1 if the away team travels 3+ time zones or ≥ 1,500 miles (else 0). Rest: +1 if `away_rest` ≤ 5 and `home_rest` ≥ 6; −1 if `home_rest` ≤ 5 and `away_rest` ≥ 6; else 0. S9 ≥ +1 → home; ≤ −1 → away. **Home field alone is context only**: closing lines already price it, and a vote in every game would add a fixed home tilt to every read. | Side |
| 10 | Scoring pace (points) | P10 = (`pf`_H + `pa`_A)/2 + (`pf`_A + `pa`_H)/2. P10 − `total_line` ≥ +3.0 → Over; ≤ −3.0 → Under. Compared with the line (not league average) because the bet is against the line. Plays per game = context only. | Total |
| 11 | Offense vs defense (EPA) | X11 = (`off_epa`_H + `def_epa`_A + `off_epa`_A + `def_epa`_H)/4 − `L_epa`. ≥ +0.03 → Over; ≤ −0.03 → Under. | Total |
| 12 | Weather (wind) | `roof` in {dome, closed} → none. Otherwise `wind` (mph, `games.csv`) present and ≥ 15 → Under; missing → none. Backtest uses `games.csv` wind only where filled (no archive). Live uses the Open-Meteo **forecast** wind at kickoff hour (approved for the app) with the same ≥ 15 cut. Rain/snow = context only (no past data to test it). | Total |
| 13 | Defense strength | Both defenses ranked 1–10 → Under; both ranked 23–32 → Over; else none. | Total |

Travel details (factor 9): distance = great-circle miles (radius 3,958.8) between the away team's home stadium
and the home team's stadium, from `data/stadiums.json`, except LV home games 2016–2019 use Oakland
(37.7516, −122.2005) and LAC home games 2016 use San Diego (32.7831, −117.1196); the same overrides apply to
those teams' own home base when they travel. Time zones: ET = ATL BAL BUF CAR CIN CLE DET IND JAX MIA NE NYG
NYJ PHI PIT TB WAS; CT = CHI DAL GB HOU KC MIN NO TEN; MT = ARI DEN; PT = LA LAC LV SEA SF. Zone gap =
|index| with ET 0, CT 1, MT 2, PT 3.

Counting factors: **side markets (who-wins, spread) = 1, 2, 3, 4, 5, 6, 7, 9** (8 factors);
**total = 5, 7, 10, 11, 12, 13** (6 factors). Who-wins and spread use the same read, so they always pick the
same team.

## Pick and strength (frozen)

- **Net** = votes for − votes against (side: home votes − away votes; total: Over − Under).
  Pick = the side with the positive net.
- **Strong** = |net| ≥ 4. **Lean** = |net| 2–3. **No pick** = |net| 0–1. Same thresholds for all three markets.
- **Graded bets = Strong + Lean** (|net| ≥ 2), one bet per game per market:
  - **Who wins:** moneyline on the picked team at its actual closing moneyline.
  - **Spread:** picked team against the closing spread.
  - **Total:** Over/Under as picked against the closing total.
- **Strong only** is reported separately for each market (and counted as its own test below).
- No pick = no bet; the count of No-pick games is reported.

## Multiple-testing correction

Tests to date: 27 (through round 2) + 6 new = **33**. The 6 new tests: {who-wins, spread, total} ×
{Strong+Lean, Strong only}. Family-wise Bonferroni threshold: **one-sided p < 0.05 / 33 = 0.00152**.

- Spread and total: exact one-sided binomial test of wins out of graded TEST bets against the average break-even
  (as round 2).
- Who-wins: moneyline prices vary widely, so the expected wins = sum of each bet's break-even probability;
  p = one-sided normal approximation to the Poisson-binomial, z = (W − Σp) / √(Σp(1−p)).

## Pass bar (ALL must hold, TEST 2016–2025; same as round 2)

1. Win rate above break-even with one-sided p < 0.00152 (who-wins: wins above Σp **and** total profit > $0).
2. Profit positive (at $100/bet, stated prices) in **at least 6 of the 10** test seasons.
3. Not driven by one season: with the most profitable test season removed, win rate still above break-even.

Reported but not part of the verdict: look 2010–2015 direction, 2026 walk-forward (fewer than 10 bets =
"too few"), share of TEST profit from the best season, 95% Wilson range, by-season table, No-pick counts.
Per-factor records (each factor alone) are **diagnostics only**: they cannot pass, are not counted as tests,
and may not be used to drop, reweight or re-threshold factors in v1.

A PASS still does not make picks "proven" for real money; the app stays practice-only and labeled "Practice"
until Nebula decides. Until then grades stay capped at B. A FAIL means "not proven", not "disproven".

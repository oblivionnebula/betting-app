# W2 "football read" v1.2: pre-registration (Quant, written 2026-12-02, BEFORE any v1.2 code or result existed)

Board task W2i. Parent rules: `backtests/w2_preregistration.md` (v1, commit 87a73a5) and
`backtests/w2_v1_1_preregistration.md` (v1.1, commit 579ca30). This file is committed on its own, before any
v1.2 code exists and before any v1.2 read, pick or backtest number has been computed, so git history shows the
rule came first. Nothing below may change after results are seen. If the code does not do what this file says,
the code is fixed and the fix is disclosed in the report; the rule never changes. A further change = v1.3, with
its own pre-registration.

What I looked at before writing this (inputs only, no v1.2 output): the v1 and v1.1 pre-registrations, the
v1.1 report `backtests/w2_v1_1_report.md` (its non-pre-registered diagnostic: the listed QB is not the QB with
the most dropbacks in 172 of 5,278 team-games 2016–2025 = 3.3%, and 19 of 358 in 2026 so far, incl. NE weeks
10 and 12), the spec `docs/specs/w2-football-picks.md`, `DECISIONS.md`, and the code of
`scripts/football_factors.py` (`build_team_games`, `build_qb_starts`, `team_context`, `qb_form`,
`usual_starter`, `f1_qb_change`), `scripts/fetch_nflverse.py`, `scripts/football_read.py` (how play-by-play is
downloaded and cached, `--version` flag), `scripts/paper_log.py` (single `VERSION`) and
`backtests/w2_football_read.py` (pbp download). Local data: `data/nflverse/` holds `games.csv`,
`stats_player_week_2026.csv.gz`, `injuries_2026.csv`, `fetch_log.json`; the pbp cache folder is not present
on this machine (it is git-ignored and re-downloaded by the scripts). No file was opened to count or compare
anything for v1.2. The v1.1 report's 3.3% figure is the reason for this version; it is not a v1.2 result,
and no cut-off below was picked from it.

Zero EndzoneAPI / connector calls. Free nflverse data only. Practice only; no real-money use.

## 1. Exactly what changes from w2-v1.1 (and nothing else)

**One change: for COMPLETED games, the QB who actually played (from nflverse play-by-play) replaces the
listed QB in history.** v1 and v1.1 build each team's usual starter and each QB's past starts from nflverse's
listed QB (`home_qb_id` / `away_qb_id` in `games.csv`) of completed games. v1.2 uses the **"actual QB"**
(section 2) of each completed team-game instead.

The actual QB feeds exactly the two history inputs that v1/v1.1 build from the listed QB of completed games:
- **factor 1 (Starting QB): the usual starter** = most frequent *actual QB* id in the team's previous 4 games
  (ties → the most recent), i.e. `prev_qbs` / the `qb` column of `build_team_games`;
- **factor 7 (QB form, side and total): each QB's past starts** = the completed games in which he is the
  *actual QB* (any team, any season since 2009), i.e. the rows of `build_qb_starts`. His dropback EPA in each
  such game is credited exactly as before (`qb_dropback == 1`, `epa` not missing, credited by `passer_id`),
  and "previous 4 starts" / "fewer than 2 prior starts → missing" are unchanged.

**Not changed: the game being read.** "This game's starter" (factor 1) and whose last 4 starts are measured
(factor 7) for the game being read stay exactly as v1.1: nflverse's listed QB, replaced by a qualifying
sourced Researcher note only under v1.1's rules (v1.1 sections 2 and the override rule, word for word). In the
backtest there are no notes, so the game being read uses the listed QB, as in v1. Using the play-by-play QB of
the game being read would be look-ahead (who played is only known after kickoff), so it is never done.

Unchanged, word for word from v1 / v1.1: every factor, cut-off, look-back window, weight (1 vote each), the
Strong/Lean/No-pick thresholds (|net| ≥ 4 / 2–3 / 0–1), which factors count for side vs total, prices,
grading, payout math, windows, league baselines (`L_epa`, `L_rz`, `L_db` do not use any QB id), the
v1.1 note rules, and all other history.

Known, stated effect (not a reason to change anything): where nflverse's listing of a completed game was
wrong, v1.2's history now disagrees with the listing. In the backtest the game being read still uses the
listing, so a team whose listing is wrong for the game being read can now show a "QB change" in v1.2 that v1
did not show (or lose one v1 showed). That is the same situation the live read faces, and it is reported
(section 4, check 1).

## 2. "Actual QB" of a completed team-game (frozen)

**Source file:** nflverse play-by-play, `https://github.com/nflverse/nflverse-data/releases/download/pbp/play_by_play_<season>.csv.gz`,
seasons 2009 to the current season. This is the same free file v1 already uses for factors 2–5, 7, 11, 13.
**No new file and no change to `scripts/fetch_nflverse.py`:** play-by-play is already downloaded and cached in
`data/nflverse/cache/` (git-ignored) by the existing `cached()` helpers in `scripts/football_read.py` (live;
current season re-downloaded when older than 12 hours, past seasons kept) and `backtests/w2_football_read.py`
(backtest). Weekly player stats (`stats_player_week_<season>.csv.gz`) are **not** used: they are only fetched
for the current season, and their pass-attempt counts have no per-game link to the `game_id` that pbp and
`games.csv` share.

**Columns (all already in `PBP_COLS`, no new column):** `game_id`, `posteam` (teams mapped OAK→LV, SD→LAC,
STL→LA by `load_pbp_csv`, as now), `qb_dropback`, `epa`, `passer_id`.

**Rule.** For each completed game in `games.csv` (both scores present, season ≥ 2009) and each of its two teams:
1. Take that game's pbp rows with `posteam` = the team, `qb_dropback == 1`, `epa` not missing and `passer_id`
   not missing (exactly the rows factor 7 already credits).
2. Count rows per `passer_id`. The **actual QB** = the `passer_id` with the most such dropbacks.
3. **Ties** for the most: if the listed QB (`home_qb_id` / `away_qb_id`) is among the tied ids → the listed QB;
   otherwise → the tied id that sorts first as text (deterministic; ties without the listed QB are expected to
   be very rare and are counted in the report).
4. **Missing data → the listed QB (v1 behaviour):** the game has no pbp rows, the team has zero qualifying
   dropbacks, or the game is in `games.csv` with a score but not yet in the downloaded pbp file (live, before
   nflverse publishes it). If the listed QB is also missing → no id (as v1: that slot counts as missing).
5. No position check: whoever has the most dropbacks is the actual QB, even if not a listed QB (e.g. a
   wildcat game). Expected to be very rare; counted in the report as "actual QB never listed as a starter".

"Most dropbacks" means who played most at QB, not strictly who took the first snap: a starter hurt early counts
as the backup's game. This is chosen over "first dropback" because a trick play by a non-QB can be a team's
first dropback. Stated now, not revisited after results.

Look-ahead check: the actual QB of a completed game is known once that game ends, which is before the next
game's kickoff. Every use is "games with `gameday` strictly before this game's `gameday`", as in v1.

## 3. Output (live read)

- Version string `w2-v1.2`. Written to a NEW file `data/football_read/<season>-week<NN>-v1.2.json` (the
  existing `read_name` pattern). The v1 and v1.1 reads and everything in `data/paper/` are not touched.
- `scripts/football_read.py` default stays v1; v1.2 only with `--version w2-v1.2`.
- Per game, per team: the usual starter used and, for each of the previous 4 games, listed QB vs actual QB and
  which was used (with the reason: pbp, tie, or missing → listed). The v1.1 `qb_source` record stays.
- Factor sentences name the QBs actually used. No new wording claims the read is better.

## 4. Tests that will be reported (whatever they show)

Same 6 tests as v1: {who-wins, spread, total} × {Strong+Lean, Strong only}. Same windows: look 2010–2015
(describe only), **TEST 2016–2025** (graded), walk-forward 2026 (completed regular-season games with a final
score when the script runs; count stated). Same games bet on, closing prices, $100 stakes, push handling,
p-value methods, and the same pass bar (all must hold, TEST 2016–2025):
1. Win rate above break-even with one-sided p below the Bonferroni threshold (who-wins: wins above Σp **and**
   total profit > $0).
2. Profit positive in **at least 6 of the 10** test seasons.
3. With the most profitable test season removed, win rate still above break-even.

**Multiple testing.** Unlike v1.1, v1.2 changes historical inputs, so its backtest can differ from v1 and is a
new test of edge. Count: 33 (through v1; v1.1 added none) + 6 = **39**. Threshold: **one-sided p < 0.05 / 39
= 0.00128.**

Reported for every test: bets, W–L–P, win %, break-even %, profit at $100/bet, 95% Wilson range, p-value,
by-season table, share of profit from the best season, No-pick counts. CLV = n/a (closing line by construction).

**Pre-registered checks also reported:**
1. **Input change size.** Team-games (2009–2026) where actual QB ≠ listed QB, by season; ties; missing pbp
   fallbacks; actual QBs never listed. Games read (2010–2026) where factor 1 or factor 7 (side/total) lean
   differs from v1, and where any pick or strength differs, by market.
2. **v1 vs v1.2 on TEST 2016–2025, side by side** for all 6 tests (v1 numbers from `backtests/w2_results.json`,
   re-run on the current data; if nflverse has revised old rows, say how many bets differ for that reason).
3. **Unit tests on fixed sample games** (synthetic data): actual QB = most dropbacks; tie with listed QB →
   listed; tie without → first id as text; no pbp / zero dropbacks / missing listed → rules 4; only factors 1
   and 7 can move; the game being read still uses the listed (or v1.1 note) QB; history never uses the game
   being read or any later game.
4. **Current-week live read** (the week after the latest completed games when the code runs): every game where
   the usual starter or a QB-form input changed vs v1.1 on the same data, and every pick that differs, with the
   reason in plain words (e.g. NE: if DeVito played weeks 10 and 12, he may now be the usual starter).
5. **Forward:** if and when the paper log is version-aware (it is not today: `scripts/paper_log.py` has a single
   `VERSION = "w2-v1"`), v1.2 picks are paper-tracked as their own track, before kickoff, never edited, with CLV.
   Until then nothing v1.2 is appended; the report lists what would be logged.

Results are reported whatever they are, including a FAIL on all 6. A PASS would still not make picks
"proven": the team rule is 55%+ over 200+ out-of-sample bets, the app stays Practice, grades stay capped at B,
and real money is never recommended. A FAIL means "not proven", not "disproven". This is an input-accuracy
fix, not a new idea expected to make money; v1's six tests all failed, and the change touches only a few
percent of past team-games, so a large difference from v1 is not expected.

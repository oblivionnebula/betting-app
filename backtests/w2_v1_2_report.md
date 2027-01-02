# W2 football read v1.2: "who actually played QB" in past games, results (Quant, 2026-12-02)

Rule frozen first in `backtests/w2_v1_2_preregistration.md` (commit f03d0c6, committed on its own before any
v1.2 code or result). Code: `scripts/actual_qb.py` + `scripts/football_read.py --version w2-v1.2`.
Tests and checks: `backtests/w2_v1_2_check.py` → `backtests/w2_v1_2_results.json` (6 tests, every bet) and
`backtests/w2_v1_2_check.json` (checks 1, 2, 4, 5). Unit tests: `backtests/test_w2_v1_2.py`. New read:
`data/football_read/2026-week13-v1.2.json`. The v1 and v1.1 reads and everything in `data/paper/` are untouched.
Free nflverse data only (games.csv as committed + play-by-play 2009–2026, downloaded 2026-12-02 into the
git-ignored `data/nflverse/cache/`). Zero EndzoneAPI or connector calls.

## Plain-English summary (for Nebula)

- **What changed:** for games already played, v1.2 looks at who really threw the passes, not who nflverse
  listed. The QB with the most passing plays counts as that game's QB. This only feeds two questions:
  "is this the team's usual QB?" and "how well has this QB played lately?". Nothing else changed.
- **How often the list was wrong:** in about 3 of every 100 past team-games (294 of 9,618 since 2009). This
  season it's higher: 19 of 358 (about 5 in 100).
- **Did it make the picks win?** No. **All 6 tests failed again**, just like v1. The picks still lose money
  against the real prices, in every market. The numbers moved only a little (table below).
- **Week 13:** every pick is the **same team at the same strength** as v1.1. One vote count moved:
  **Bills at Patriots**. Tommy DeVito threw almost every Patriots pass in weeks 10 and 12, so v1.2 now treats
  him as the Patriots' usual QB. Starting him is no longer a "QB change", so the Bills lose one vote
  (Lean, 3 votes → Lean, 2 votes). Still Bills, still Lean.
- **Still Practice.** Grades stay capped at B. No real money. Nothing was added to the practice log.

## The 6 pre-registered tests (TEST 2016–2025, graded)

Bar (all three must hold): one-sided p < 0.05/39 = **0.00128** (who-wins also needs profit > $0); profit in at
least **6 of 10** seasons; win % still above break-even with the best season removed. CLV: n/a (every bet is
at the closing line by construction).

| Test | Bets | W–L–P | Win % | Break-even | Profit at $100 | 95% range | p (one-sided) | Seasons + | Without best season | Verdict |
|---|---|---|---|---|---|---|---|---|---|---|
| Who wins S+L | 1,902 | 1252–644–6 | 66.0% | 67.6% | −$4,307 | 63.9–68.1% | 0.94 | 4/10 | 66.0% vs 68.0% | **FAIL** |
| Who wins Strong | 1,029 | 713–313–3 | 69.5% | 72.6% | −$5,283 | 66.6–72.2% | 0.99 | 3/10 | 68.9% vs 73.0% | **FAIL** |
| Spread S+L | 1,903 | 920–937–46 | 49.5% | 51.4% | −$6,638 | 47.3–51.8% | 0.94 | 3/10 | 49.0% vs 51.4% | **FAIL** |
| Spread Strong | 1,030 | 492–512–26 | 49.0% | 51.2% | −$4,280 | 45.9–52.1% | 0.92 | 1/10 | 47.9% vs 51.0% | **FAIL** |
| Total S+L | 748 | 349–391–8 | 47.2% | 51.6% | −$6,290 | 43.6–50.8% | 0.99 | 0/10 | 46.5% vs 51.5% | **FAIL** |
| Total Strong | 44 | 19–24–1 | 44.2% | 51.5% | −$588 | 30.4–58.9% | 0.87 | 3/10 | 40.0% vs 51.4% | **FAIL** |

Who-wins expected wins at the prices (Σ break-even): S+L 1,282.4 vs 1,252 actual; Strong 744.7 vs 713.
Share of profit from the best season: n/a for all 6 (total profit is negative).
No-pick counts, TEST games read 2,593: side no pick 690 (v1: 685), total no pick 1,845 (v1: 1,843).

**Look 2010–2015 (described only)** and **walk-forward 2026** (170 completed regular-season home-site games,
weeks 1–12, last one 2026_12_CAR_TB on Nov 30; every one has play-by-play):

| Test | Look bets | Look W–L–P | Win % / BE | Look profit | 2026 bets | 2026 W–L–P | Win % / BE | 2026 profit |
|---|---|---|---|---|---|---|---|---|
| Who wins S+L | 1,147 | 764–380–3 | 66.8% / 67.1% | +$15 | 130 | 85–44–1 | 65.9% / 68.5% | −$633 |
| Who wins Strong | 605 | 433–171–1 | 71.7% / 71.0% | +$1,078 | 78 | 51–26–1 | 66.2% / 71.3% | −$668 |
| Spread S+L | 1,147 | 559–560–28 | 50.0% / 50.8% | −$1,546 | 130 | 64–60–6 | 51.6% / 52.6% | −$221 |
| Spread Strong | 605 | 296–297–12 | 49.9% / 50.8% | −$998 | 78 | 38–37–3 | 50.7% / 52.7% | −$274 |
| Total S+L | 455 | 224–226–5 | 49.8% / 51.3% | −$1,256 | 58 | 32–26–0 | 55.2% / 52.7% | +$299 |
| Total Strong | 16 | 6–10–0 | 37.5% / 51.0% | −$426 | 2 | 1–1–0 | 50.0% / 52.4% | −$11 (too few) |

The 2026 Total S+L profit (+$299 on 58 bets) is far too small a sample to mean anything.

### By season, profit at $100 (TEST)

| Test | 2016 | 2017 | 2018 | 2019 | 2020 | 2021 | 2022 | 2023 | 2024 | 2025 |
|---|---|---|---|---|---|---|---|---|---|---|
| Who wins S+L | +939 | −140 | +241 | −1,457 | +131 | −1,317 | −538 | −1,521 | +312 | −957 |
| Who wins Strong | −890 | −824 | −1,005 | −674 | +206 | −1,541 | +160 | −1,091 | +842 | −465 |
| Spread S+L | +1,288 | −387 | +174 | −1,835 | −2,489 | −23 | −2,259 | −1,484 | +807 | −429 |
| Spread Strong | −365 | −501 | −557 | −527 | −774 | −458 | −593 | −1,275 | +1,022 | −251 |
| Total S+L | −114 | −1,005 | −858 | −1,508 | −364 | −1,200 | −489 | −145 | −113 | −494 |
| Total Strong | −100 | −9 | −16 | −200 | +3 | −318 | +90 | −209 | +276 | −105 |

W–L–P per season is in `w2_v1_2_results.json` → `tests[i].by_season`.

## Check 2: v1 vs v1.2 side by side (TEST 2016–2025)

v1 was re-run tonight on the same data. It matches the stored `backtests/w2_results.json` exactly (all 6
tests, every bet: 0 bets differ), so nflverse has not revised any old rows that matter.

| Test | v1 W–L–P | v1 win % | v1 profit | v1.2 W–L–P | v1.2 win % | v1.2 profit | Change |
|---|---|---|---|---|---|---|---|
| Who wins S+L | 1256–645–6 | 66.1% | −$4,411 | 1252–644–6 | 66.0% | −$4,307 | +$104 |
| Who wins Strong | 714–308–3 | 69.9% | −$4,600 | 713–313–3 | 69.5% | −$5,283 | −$683 |
| Spread S+L | 926–937–45 | 49.7% | −$6,025 | 920–937–46 | 49.5% | −$6,638 | −$613 |
| Spread Strong | 493–507–26 | 49.3% | −$3,679 | 492–512–26 | 49.0% | −$4,280 | −$601 |
| Total S+L | 354–388–8 | 47.7% | −$5,521 | 349–391–8 | 47.2% | −$6,290 | −$769 |
| Total Strong | 18–24–1 | 42.9% | −$689 | 19–24–1 | 44.2% | −$588 | +$101 |

Both versions FAIL all 6. v1.2 is slightly worse in 4 of 6, slightly better in 2; every difference is well
inside the 95% ranges, i.e. noise. A more accurate QB input did not uncover an edge.

## Check 1: how big the input change is

**Team-games 2009–2026 (all game types, completed):** actual QB ≠ listed QB in **294 of 9,618 (3.1%)**.
TEST 2016–2025: 175 of 5,522 (3.2%). Ties for the most dropbacks: 13, all including the listed QB (listed
kept); ties without the listed QB: **0**. Missing-play-by-play fallbacks: **0**. Zero-dropback fallbacks: **0**.
Listed QB missing: 0. Actual QB never listed as a starter anywhere in games.csv: **3** (2013_13_MIA_NYJ NYJ;
2026_04_IND_WAS WAS; 2026_10_BUF_NYJ NYJ: backups/rookies who took over mid-game).

| Season | 2009 | 2010 | 2011 | 2012 | 2013 | 2014 | 2015 | 2016 | 2017 | 2018 | 2019 | 2020 | 2021 | 2022 | 2023 | 2024 | 2025 | 2026 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Differ | 14 | 25 | 10 | 11 | 12 | 15 | 13 | 11 | 14 | 8 | 13 | 9 | 14 | 17 | 17 | 49 | 23 | 19 |
| Team-games | 534 | 534 | 534 | 534 | 534 | 534 | 534 | 534 | 534 | 534 | 534 | 538 | 570 | 568 | 570 | 570 | 570 | 358 |

(The v1.1 report's "172 of 5,278" counted a slightly different set of games; same picture.)
In 12 of the 19 differing 2026 team-games the listed QB threw **zero** passes (e.g. SEA weeks 3–6, NE week
12), so this season's listings look less reliable than usual. 2024's 49 is the largest year.

**Games read 2010–2026 (4,285; regular season, home site), v1.2 vs v1:**

| Window | Games | Usual starter differs | QB form input differs | F1 vote differs | F7 side vote differs | F7 total vote differs | Side pick/strength differs (team flips or pick↔no pick) | Total pick/strength differs (flips) |
|---|---|---|---|---|---|---|---|---|
| Look 2010–15 | 1,522 | 79 | 393 | 70 | 92 | 28 | 49 (29) | 12 (10) |
| TEST 2016–25 | 2,593 | 167 | 678 | 133 | 153 | 44 | 78 (35) | 15 (14) |
| 2026 wk 1–12 | 170 | 23 | 65 | 15 | 22 | 7 | 11 (5) | 3 (3) |
| All | 4,285 | 269 | 1,136 | 218 | 267 | 79 | 138 (69) | 30 (27) |

Who-wins and spread use the same side read, so "side" covers both markets. **Any other factor's vote or
input differing: 0 games** (as required: only factors 1 and 7 can move). Defense ranks: identical on every day.
Live = backtest: the app's v1.2 code path gives the same votes as the backtest on all 170 2026 games (0 mismatches).

## Check 4: week 13 (2026), v1.1 vs v1.2 on the same data, same notes

All 14 games: **same pick and strength in every market**. v1.1 re-run tonight also matches the committed
`2026-week13-v1.1.json` on every pick and every factor number. Some wording differs, because a Browns research
note was added tonight.

| Game | What changed in v1.2 | Votes v1.1 → v1.2 | Pick |
|---|---|---|---|
| BUF @ NE | DeVito played most at QB in weeks 10 and 12 (nflverse listed Maye). NE's last 4: Maye, Maye, DeVito, DeVito → a 2–2 tie, most recent wins → **DeVito is the usual QB**. The sourced note says DeVito starts week 13, so no QB change: the vote for the Bills goes away. DeVito's form now uses his own games: −0.10 → −0.13 EPA a dropback (no vote either way). | side −3 → −2 | BUF Lean (same); total No pick (same) |
| PHI @ ARI | Joe Milton III's "last 4 starts" are now the last 4 games he actually played most, a slightly different set of games than his last 4 listed starts: form +0.02 → −0.09 EPA a dropback. Still too close to call. | none | PHI Lean, Over Lean (same) |
| HOU @ PIT | Same kind of change for Mason Rudolph (his games as actual QB): form +0.01 → +0.02. Still edge Stroud. | none | HOU Lean (same) |
| DAL @ SEA | Sam Darnold's form now counts only games he really played (SEA weeks 3–6 were listed as Lock but Darnold played) and drops week 10 (listed Darnold, but Lock played): +0.02 → −0.01. Still edge Prescott. | none | No pick (same) |

Other 10 games: no QB input changed. CLE, LAC and PIT still show a "QB change" in both versions, because the
QBs who actually played their recent games (Watson, Herbert, Rodgers) are not this week's listed QBs.

## Check 5: paper log (dry run only)

`scripts/paper_log.py` is still single-version (`VERSION = "w2-v1"`), so per the pre-registration **nothing
was appended**. v1.2 would log **30 bets** (13 who-wins, 13 spread, 4 totals), the same sides and strengths as
v1.1's dry run; only BUF @ NE's net differs. List: `w2_v1_2_check.json` → `check4_week13.would_log_v1_2`.

## Check 3: unit tests

`backtests/test_w2_v1_2.py`, 15 tests on made-up games: most dropbacks wins; tie with listed → listed; tie
without → first id as text; no pbp / zero dropbacks / missing listed / before 2009 → listed (or no id);
non-QB passer allowed; only factors 1 and 7 move; no change when the listing is right; the game being read
uses the listed QB, or the v1.1 note QB; history never uses the game being read or later games (removing
them, or changing who played them, leaves the read identical); QB-form credit unchanged; file name, version.
Full Python suite: `python3 -m pytest scripts backtests -q` → **126 passed** (play-by-play cache present; includes tonight's W2k tests).

## Disclosures (code, not rule)

- **Banned-word guard and "Drew Lock".** The v1.2 read lists each team's last 4 QBs by name. SEA's include
  Drew Lock, and the guard (which blocks "lock") refused to write the file. Fix in `football_read.py`:
  exact nflverse QB names are skipped before the check; the word on its own is still blocked (unit-tested).
  No rule changed. **The app's own banned-word checks may hit the same name** if v1.2 data is ever shown there.
- **Wording:** in v1.2 the QB sentence says "who played most at QB in N of their last 4 games" instead of
  "who started", because that is what history now measures.
- The live read needs `load_inputs(..., with_v12=True)`; default runs (v1, v1.1) are unchanged.

## Verdict

v1.2 fixes a real input error (about 3% of past team-games, 5% this season), but **all 6 tests FAIL**, as v1
did. Not proven, not disproven: no edge shown. Practice only, grades capped at B, no real-money use.

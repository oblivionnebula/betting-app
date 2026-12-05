# W2 "football read" v1: backtest results (Quant, 2026-11-30)

Rules frozen in `backtests/w2_preregistration.md` (commit 87a73a5, committed before any W2 code or result existed).
Code: `backtests/w2_football_read.py`. The factor code is shared with the live app in `scripts/football_factors.py`.
Every bet is in `backtests/w2_results.json`. Hand-checked unit tests are in `backtests/test_w2_factors.py`.
Free nflverse data only (games.csv + play-by-play 2009–2026). Zero EndzoneAPI or connector calls.
The script ran **once** to produce results. Nothing was changed after that run.

## Plain-English summary (for Nebula)

- **The football read did not beat the sportsbook. All 6 tests failed, and all 6 lost money over 2016–2025.**
- We asked 13 football questions about every game, like "which team has the better offense against the other's defense?", "who is playing better lately?" and "is a backup QB starting?". The side most answers favored became the pick.
- The read often picked the winner. The "Who wins" picks won **66%** of games. But favorites pay little, so you needed about **68%** just to break even. At $100 a pick, that lost **$4,411** over 10 seasons.
- Against the spread it went **926–937 (49.7%)**, and you need 51.3%. Over/under went **354–388 (47.7%)**.
- **Why:** 86% of the football side picks were the team the sportsbook already favored. The football facts are real, but the betting line already includes them.
- **This season (2026, Weeks 1–12; Week 12 only through Fri Nov 27):** who-wins 79–44 and spread 59–59, both losing money. Over/under went 32–23 (+$601), but 55 bets is far too few to mean anything. The 10-year test lost.
- **What this means for the app:** football reasons are still good for *explaining* a game and for learning. They are **not proof** that a pick will win. Football picks stay labeled **"Practice"**. Grades stay capped at B. Nothing here supports real-money betting.

## Results (TEST 2016–2025, actual closing prices; −110 where the spread/total price was missing; $100 risked per bet)

Bar (all three must hold): one-sided p < **0.00152** (0.05 / 33 tests to date), profit in ≥ 6 of 10 seasons, and still above break-even with the best season removed. Who-wins also needs total profit > $0.

| Test | Bets | W–L–Push | Win % | Break-even | Profit | Per $100 bet | p (one-sided) | Seasons + /10 | Win % w/o best season (vs BE) | 95% range | Verdict |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Who wins: Strong+Lean | 1,907 | 1256–645–6 | 66.1% | 67.6% | −$4,411 | −$2.31 | 0.94 (z −1.54; expected 1,285.9 wins) | 4 | 66.1% (vs 68.0%) | 63.9–68.2% | **FAIL** |
| Who wins: Strong only | 1,025 | 714–308–3 | 69.9% | 72.5% | −$4,600 | −$4.49 | 0.98 (z −2.00; expected 741.4) | 3 | 69.3% (vs 73.0%) | 67.0–72.6% | **FAIL** |
| Spread: Strong+Lean | 1,908 | 926–937–45 | 49.7% | 51.3% | −$6,025 | −$3.16 | 0.92 | 2 | 49.2% (vs 51.4%) | 47.4–52.0% | **FAIL** |
| Spread: Strong only | 1,026 | 493–507–26 | 49.3% | 51.2% | −$3,679 | −$3.59 | 0.89 | 1 | 48.5% (vs 51.0%) | 46.2–52.4% | **FAIL** |
| Total: Strong+Lean | 750 | 354–388–8 | 47.7% | 51.6% | −$5,521 | −$7.36 | 0.98 | 1 | 47.2% (vs 51.5%) | 44.1–51.3% | **FAIL** |
| Total: Strong only | 43 | 18–24–1 | 42.9% | 51.5% | −$689 | −$16.02 | 0.90 | 2 | 38.5% (vs 51.5%) | 29.1–57.8% | **FAIL** |

None of the six cleared even the first check, because none won more often than break-even. "Share of profit from best season" does not apply: total profit was negative in every test.
Closing-line value: n/a. Every backtest bet is at the closing line, so CLV is zero by construction. Live paper picks (W2c) will measure CLV from night one.
Sample size: 2,593 bettable test games (regular season, not neutral site). No pick: side 685 games (|net| 0–1), total 1,843 games.

## Per-season table (TEST, Strong+Lean; W–L–P, profit at $100/bet)

| Season | Who wins | Spread | Total |
|---|---|---|---|
| 2016 | 109–56–1, +$847 | 90–74–2, +$1,300 | 29–29–0, −$114 |
| 2017 | 128–62–0, +$57 | 94–92–5, −$87 | 31–39–0, −$905 |
| 2018 | 121–63–2, −$161 | 90–87–9, −$17 | 48–52–2, −$671 |
| 2019 | 124–65–1, −$1,286 | 84–99–7, −$1,738 | 26–40–0, −$1,508 |
| 2020 | 132–58–0, +$142 | 85–105–0, −$2,296 | 43–44–1, −$267 |
| 2021 | 134–76–1, −$1,467 | 106–102–3, −$23 | 34–44–1, −$1,200 |
| 2022 | 120–66–0, −$26 | 83–96–7, −$1,585 | 33–37–1, −$580 |
| 2023 | 120–69–0, −$1,521 | 86–93–10, −$1,484 | 40–36–1, +$46 |
| 2024 | 143–70–0, +$62 | 113–98–2, +$434 | 45–43–2, −$193 |
| 2025 | 125–60–1, −$1,057 | 95–91–0, −$529 | 25–24–0, −$129 |

Strong-only by season (W–L–P, profit): who wins: 2016 −$990, 2017 −$548, 2018 −$964, 2019 −$906, 2020 +$506, 2021 −$1,366,
2022 +$179, 2023 −$892, 2024 +$885, 2025 −$504. Spread: 2024 was the only profitable season (69–56–1, +$629). Total: 43 bets
over 10 years (2–9 per season), too few to read anything.

## Look window and 2026 walk-forward (descriptive; not part of the verdict)

| Test | Look 2010–2015 (W–L, win %, BE, profit) | TEST 2016–25 win % | 2026 Weeks 1–12, partial Wk 12 (W–L–P, win %, BE, profit) |
|---|---|---|---|
| Who wins S+L | 763–377, 66.9%, 67.1%, +$239 | 66.1% | 79–44–1, 64.2%, 67.8%, −$752 |
| Who wins Strong | 433–171, 71.7%, 71.1%, +$1,118 | 69.9% | 43–24–1, 64.2%, 71.0%, −$801 |
| Spread S+L | 559–555, 50.2%, 50.8%, −$1,027 | 49.7% | 59–59–6, 50.0%, 52.7%, −$574 |
| Spread Strong | 296–297, 49.9%, 50.8%, −$982 | 49.3% | 31–34–3, 47.7%, 52.6%, −$592 |
| Total S+L | 225–227, 49.8%, 51.2%, −$1,243 | 47.7% | 32–23–0, 58.2%, 52.7%, +$601 |
| Total Strong | 5–9, 35.7%, 51.0%, −$426 | 42.9% | 1–1–0 (too few) |

2026 = the 159 completed regular-season, non-neutral games in `games.csv` when the script ran (last: Week 12, DEN @ PIT, 2026-11-27).
The 2026 totals result (+$601 on 55 bets) is the kind of short hot streak our rules warn about. The same read lost in 9 of 10 test seasons.

## Per-factor diagnostics: NOT TESTS

Each factor alone, betting its lean at the closing spread or total, TEST 2016–2025. Per the pre-registration, these **cannot pass**, are **not counted as tests**, and **may not be used** to drop, reweight or re-threshold factors in v1. Any change = v2, pre-registered and tested fresh, and v2 would have to count these looks against itself.

| Factor | Market | Bets | W–L | Win % | Break-even | Per $100 |
|---|---|---|---|---|---|---|
| 1 Starting QB change | spread | 676 | 321–340 | 48.6% | 51.5% | −$5.49 |
| 2 EPA matchup | spread | 1,901 | 908–948 | 48.9% | 51.4% | −$4.68 |
| 3 Yards per play | spread | 1,750 | 843–867 | 49.3% | 51.4% | −$3.93 |
| 4 Turnovers | spread | 1,688 | 830–817 | 50.4% | 51.5% | −$2.00 |
| 5 Red zone (side) | spread | 1,412 | 712–664 | 51.7% | 51.4% | +$0.52 |
| 6 Recent form | spread | 1,669 | 816–816 | 50.0% | 51.3% | −$2.61 |
| 7 QB form (side) | spread | 1,448 | 710–702 | 50.3% | 51.3% | −$1.93 |
| 9 Rest & travel | spread | 547 | 256–279 | 47.9% | 51.7% | −$7.23 |
| 5 Red zone (total) | total | 718 | 343–368 | 48.2% | 51.6% | −$6.53 |
| 7 QB form (total) | total | 308 | 165–140 | 54.1% | 51.7% | +$4.65 |
| 10 Scoring pace | total | 965 | 456–500 | 47.7% | 51.7% | −$7.48 |
| 11 Offense vs defense (EPA) | total | 1,178 | 574–593 | 49.2% | 51.6% | −$4.64 |
| 12 Wind ≥ 15 mph → Under | total | 192 | 105–86 | 55.0% | 51.5% | +$6.32 |
| 13 Defense strength | total | 461 | 202–254 | 44.3% | 51.6% | −$14.04 |

Wind unders (55.0% on 191 graded bets) repeat the round-1 finding (54.7% on 193), so this is a re-look at the same data, not new evidence. It is still underpowered and still on the watch list only. Factor 8 (non-QB injuries) was excluded by the pre-registration (context only).
How often each factor leaned (TEST): EPA matchup 73%, yards/play 67%, turnovers 65%, recent form 64%, QB form side 56%, red zone side 54%, EPA total 45%, scoring pace 37%, red zone total 28%, QB change 26%, rest/travel 21%, defense strength 18%, QB form total 12%, wind 7%.

## Disclosed readings of the pre-registration (chosen before the results run; most literal reading)

1. **"≥ includes equality"** is coded as `x ≥ cut − 0.000000001` so rounding noise (0.04999999…) can't flip an exact tie.
2. **"Previous 10 games that have pbp rows"** = games where the team had at least one counted play on offense or defense. Every 2009–2026 completed game has pbp, so in practice this is simply the previous 10 games. Turnovers (factor 4) use the previous 8 games with pbp rows (also = previous 8 games in practice). Points (`pf`, `pa`), recent form and "usual starter" use previous completed games from `games.csv`.
3. **Red-zone trip** = (game, drive, offense) with any pbp row at `yardline_100 ≤ 20`, including penalty/no-play rows ("any play type"). This gives about 4.0 trips per team-game, a bit more than official red-zone counts. The same definition is used for the league baseline, so the factor compares like with like.
4. **QB form "starts"** = completed games (any type, 2009 on) where he is the listed `home_qb_id`/`away_qb_id`. If his previous starts contain zero credited dropbacks, his form is missing. 55 of 9,596 starts had zero dropbacks credited.
5. **League EPA per dropback (`L_db`)** = all season S−1 regular-season plays with `qb_dropback == 1` and EPA present (the same play filter as factor 7).
6. **Roof missing** (16 rows in games.csv) is treated as not dome/closed, so wind counts if it is filled.
7. **Defense rank** is taken among teams with a `def_epa` value. That was always all 32 in the bet windows.
8. **Who-wins check 3** ("win rate above break-even without the best season") compares win % with the average break-even of the remaining bets. That is the same as wins > Σp.
9. **Stadiums:** only the two overrides listed (LV 2016–19 = Oakland, LAC 2016 = San Diego). The Rams' 2016–19 Coliseum and the Chargers' 2017–19 Carson years use the `stadiums.json` (SoFi) point, per the literal rule. The distance difference is a few miles.
10. **Tie games:** for who-wins, a tie is a push. One test game had no closing moneyline, so it had no who-wins bet (1,907 vs 1,908 spread bets).

## Code fixes before the results run (no results had been seen)
1. A unit test showed that `has_pbp` required both offense and defense rows. It was changed to "either", matching the literal "games that have pbp rows". This had no effect on real games, since every 2009+ game has both.
2. The 2026 walk-forward was limited to Weeks 1–12, as the pre-registration says.
Before the run, only input checks were made: team codes, pbp coverage, missing QB ids, and one sample game's factor values. No outcome was looked at.

## Verdict and next step
**FAIL on all 6 tests. `MODEL_PROVEN` stays false.** This is the 33rd closing-line game test without a pass. The football read mostly agrees with the market (86% of side picks were the favorite), so where it differs from the market, it doesn't add value. The live read (W2b) can still show these factors as football *explanations*, labeled "Practice". The honest way forward is unchanged: paper-track live picks with CLV (W2c), not more searching through 2016–2025 data.

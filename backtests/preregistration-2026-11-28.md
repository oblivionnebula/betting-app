# Pre-registration: game-line hypothesis search (Quant, written 2026-11-28, BEFORE any results were run)

Source of hypotheses: `research/model-research-2026-11-28.md`, section 2 (Researcher, 2026-11-28).
Hypothesis 2 (props CLV) is **not** tested here: it needs EndzoneAPI prop movement data (credits), and this task allows zero EndzoneAPI calls.

This file is committed before any script that grades outcomes is written or run. Nothing below may change after results are seen. Any deviation will be listed in the results file as a deviation, with the reason.

## Data
- Free nflverse schedule file `data/nflverse/games.csv`, refreshed 2026-11-28 via `scripts/fetch_nflverse.py 2026`.
  SHA-256 at registration: `826964991d85f957f709187b1c93b91d29a2885499fd766db8860dde428cb02e`.
- **Zero EndzoneAPI / connector calls.**
- Regular season only (`game_type == REG`). Only games with a final score. Lines are nflverse **consensus closing** lines.
- Conventions: `spread_line` = points the home team is favored by; `result` = home score − away score; `total` = combined points.
  Home covers if `result − spread_line > 0`; push if `= 0`. Over wins if `total − total_line > 0`; push if `= 0`.
- Neutral site = `location == "Neutral"`.

## Windows
- **LOOK / train: 1999–2015** — report only (direction check).
- **TEST: 2016–2025** — the window that decides PASS/FAIL.
- **FORWARD: 2026 season to date** — direction check only.
- **H6 exception:** TEST = 2024, 2025 and 2026-to-date combined (2002–2023 is already in the published paper). Its direction check uses the published post-change period **2011–2023** instead of 1999–2015 (the hypothesis is explicitly about the post-2011 market); 1999–2015 is still reported for reference. The 2026 direction check still applies.
- **H7 exception:** moneylines exist from 2006, so its LOOK window is 2006–2015. Calibration halves: 2010–2017 and 2018–2025.

## Grading (all hypotheses)
- Pushes are excluded from win rate but counted and reported (W-L-P).
- Profit is shown per **$100 risked** per bet at the stated price; ROI = profit / total risked (pushes count as risked, return $0).
  −110 pays $90.91; −120 pays $83.33; −130 pays $76.92.
- p-value: **one-sided exact binomial**, H0: win rate = break-even, on decided bets (W+L). For H7 (varying prices) a one-sided normal test on wins minus the sum of per-bet break-even probabilities.
- 95% range: Wilson interval on win rate.
- Closing-line value: **cannot be measured** — every rule bets the closing line itself (CLV = 0 by construction). Stated as a limitation.
- By-season table for every hypothesis.

## Success criteria (all must hold for PASS)
1. TEST-window win rate above break-even with one-sided **p < 0.007** (Bonferroni, 7 hypotheses: 0.05/7).
2. Same direction (win rate above BE) in the LOOK window (H6: 2011–2023) — significance not required.
3. Same direction in 2026 YTD — significance not required. (If 2026 has fewer than 10 decided bets, report as "too few", which does **not** count as same direction.)
4. No single TEST-window season provides more than 30% of TEST-window profit.

Verdicts: **PASS** (all four). **FAIL** if the TEST win rate is at or below BE; or it is above BE but any of criteria 2–4 is broken; or it is above BE with p ≥ 0.007 although the TEST sample was large enough to detect a true edge of BE + 2 points (one-sided α = 0.007, 80% power). **INCONCLUSIVE (underpowered)** if the TEST win rate is above BE, criteria 2–4 hold, p ≥ 0.007, and the TEST sample is smaller than that. Even a PASS is labelled "promising, unproven live"; `MODEL_PROVEN` is not changed.

## Hypotheses (rules frozen)

### H1 — Wong teaser legs (2-team, 6-point)
- Legs: favorites closing −7.5, −8, −8.5 (teased to −1.5 … −2.5) and underdogs closing +1.5, +2, +2.5 (teased to +7.5 … +8.5). Closing total ≤ 49 (games with a missing total are excluded). Neutral sites are included. Each game gives at most one leg.
- Leg wins if the teased side covers the teased line; push if exactly on it.
- **Primary test:** leg cover rate vs **73.85%** (break-even per leg at −120); also reported vs 75.18% (−130).
- **Tickets:** within each season-week, legs are shuffled and paired at random (an odd leftover leg is dropped); 10,000 simulations, `random.seed(20261128)`. A ticket wins if both legs win; loses if any leg loses; a pushed leg with the other leg winning = ticket push (stake back); pushed leg with the other losing = loss (conservative "ties reduce to no action" is not assumed). Report mean ticket win rate, mean ROI at −120 (BE 54.55%) and −130 (BE 56.52%), and the 2.5–97.5 percentile range across simulations.
- Pre-declared splits (reported, not used to select): home/road, favorite/underdog.

### H3 — Home underdogs ATS
- Bet the home team ATS when `spread_line ≤ −3` (home is a +3 or bigger underdog). Neutral sites excluded. −110, BE 52.38%.

### H4a — Division-game unders
- Bet the Under on the closing total when `div_game == 1`. All sites. −110, BE 52.38%.

### H4b — Division-game away team ATS
- Bet the away team ATS when `div_game == 1`. Neutral sites excluded. −110, BE 52.38%.

### H5 — Strong-wind unders
- Bet the Under when `roof` is `outdoors` or `open` and recorded `wind ≥ 15` mph. Only games with recorded wind; missingness (share of outdoor/open games with no wind value) reported per season. −110, BE 52.38%. Expected to be low-power.

### H6 — Fade the home team off a bye
- Bet the **away** team ATS when `home_rest ≥ 13` and `away_rest ≤ 8`. Neutral sites excluded. −110, BE 52.38%. TEST = 2024–2026 YTD (see Windows).

### H7 — Moneyline calibration (favorite–longshot)
- Closing moneylines → no-vig probability for each side: p_home = i_h / (i_h + i_a) where i is the vig-inclusive implied probability.
- Every team-side in every game with both moneylines is placed in a bucket by its no-vig probability: ≤20%, 20–35%, 35–50%, 50–65%, 65–80%, ≥80% (lower bound exclusive except the first; e.g. 0.35 goes to 20–35%).
- Report per bucket: n, mean no-vig probability, actual win rate (ties count as half a win for calibration; excluded for betting), for 2010–2017, 2018–2025, 2006–2015, 2016–2025 and 2026 YTD.
- Betting test per bucket: bet every side in the bucket at its own closing moneyline, $100 risked. A bucket passes only if, in TEST 2016–2025, wins exceed the sum of per-bet break-even probabilities with one-sided **p < 0.007/6 = 0.00117** (Bonferroni inside H7 as well), AND the same direction holds in both halves (2010–2017 and 2018–2025), in 2006–2015 and in 2026 YTD, AND no season > 30% of profit. H7 as a whole passes if any bucket passes.

## Files
One script per hypothesis: `backtests/h1_wong_teaser.py`, `h3_home_dogs.py`, `h4a_div_unders.py`, `h4b_div_away.py`, `h5_wind_unders.py`, `h6_bye_fade.py`, `h7_ml_calibration.py`, shared helpers in `backtests/hyp_common.py`; rows saved to `backtests/h<N>_<name>_rows.json`. Results in `backtests/model-search-2026-11-28-results.md`.

Practice/education only. Nothing here is a recommendation to bet real money.

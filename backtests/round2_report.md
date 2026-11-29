# Round 2 model search: results (Quant, 2026-11-28)

Rules frozen in `backtests/round2_preregistration.md` (commit 5750839, made before any code or result existed).
Code `backtests/round2.py`, every bet in `backtests/round2_results.json`. Free nflverse data only; zero EndzoneAPI
or connector calls. Rule #6 (rain) skipped: the Open-Meteo archive is not approved.

## Bottom line

**None of the 6 rules passed. All six lost money in the 2016–2025 test, and none even beat break-even.**
`MODEL_PROVEN` stays false; the app stays practice-only.

## Results (TEST 2016–2025, actual closing prices where nflverse has them, else −110; $100 risked per bet)

Family-wise bar: one-sided p < 0.00185 (27 tests counted). Break-even is about 51.9%, not 52.4%, because many closing prices were better than −110.

| Rule | Bets | W–L–Push | Win % | Break-even | ROI | Profit | p (one-sided) | Seasons + /10 | Win % w/o best season | 95% range | Verdict |
|---|---|---|---|---|---|---|---|---|---|---|---|
| R1 Season overreaction | 265 | 128–132–5 | 49.2% | 51.9% | −5.2% | −$1,388 | 0.82 | 6 | 48.5% | 43.2–55.3% | FAIL |
| R2 Big-win fade | 364 | 181–177–6 | 50.6% | 51.9% | −2.5% | −$917 | 0.71 | 4 | 49.2% | 45.4–55.7% | FAIL |
| R3 Extreme totals over | 720 | 342–370–8 | 48.0% | 51.7% | −7.0% | −$5,032 | 0.98 | 2 | 47.4% | 44.4–51.7% | FAIL |
| R4 New-QB underdog | 354 | 176–168–10 | 51.2% | 51.9% | −1.4% | −$492 | 0.63 | 5 | 50.0% | 45.9–56.4% | FAIL |
| R5 EPA rating vs close | 1,072 | 532–515–25 | 50.8% | 51.9% | −2.1% | −$2,202 | 0.76 | 3 | 49.9% | 47.8–53.8% | FAIL |
| R7 Turnover-luck regression | 500 | 232–249–19 | 48.2% | 51.8% | −6.8% | −$3,398 | 0.95 | 4 | 47.0% | 43.8–52.7% | FAIL |

Closing-line value: n/a. Every bet is placed at the closing line, so CLV is zero by construction.

## Both windows plus the 2026 walk-forward (descriptive; not part of the verdict)

| Rule | Look 1999–2015 (W–L, win %, ROI) | TEST 2016–25 win % | 2026 Weeks 1–12 (W–L–P, ROI) |
|---|---|---|---|
| R1 | 200–181, 52.5%, +1.9% | 49.2% | 15–8–2, +23% (25 bets) |
| R2 | 337–318, 51.5%, −0.2% | 50.6% | 14–12–1, +2% |
| R3 | 454–429, 51.4%, −0.7% | 48.0% | 22–22–0, −4% |
| R4 | 264–256, 50.8%, −2.0% | 51.2% | 11–11–1, −4% |
| R5 | 760–739, 50.7%, −1.8% (fit window) | 50.8% | 29–42–3, −22% |
| R7 | 570–502, 53.2%, +2.6% | 48.2% | 14–13–0, +1% |

R1 and R7 looked slightly profitable in 1999–2015 and then lost in 2016–2025. That's the usual pattern for a published edge that fades. R1's 15–8 in 2026 is 25 bets and means nothing on its own. Its 10-year test lost.
R5 fit (1999–2015, 4,041 games): predicted home margin = 2.57 + 37.1 × rating gap.

## Bugs fixed during the run (code only; no rule changed)
1. The first run crashed in R7 before anything was printed or saved: `st.take` hit pandas' built-in `DataFrame.take` method instead of the column. It now reads `st["take"]`.
2. Before that crash was diagnosed, R5's `s.oe / s.on …` attribute access was also changed to bracket access (`s["oe"]`). Both forms compute the same value.
No results were seen before these fixes. The second run is the only one with output.

## Which came closest, and the honest next step
R4 (new-QB underdogs) came closest: 51.2% against 51.9% needed, p = 0.63. That's still a loss, nowhere near the bar. The power table said these tests could only detect true win rates of 58–63%. So "FAIL" means "no edge visible, and certainly not a big one." It does not prove a small edge is impossible.

Ways to get more power, in honest order:
1. **Stop searching closing-line game rules.** Across 27 tests, sides and totals at the close have looked efficient every time.
2. **Paper-track forward** at the moment we would "bet", and record the line then and at close (CLV). This tests Wong teasers at real teaser prices.
3. **Prop line movement** (our only positive signal: lines moved our way 46–27 and 19–9). This needs EndzoneAPI `get_prop_movement` credits, so **Nebula's approval** is required.
4. **Rain unders** need the Open-Meteo archive. That's a new address, and Nebula must check its licence first.
More past seasons of the same game rules won't help. The 2016–25 data is already used up, and reusing it means fitting to results we've already seen.

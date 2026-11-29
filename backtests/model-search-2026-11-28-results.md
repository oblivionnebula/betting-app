# Model search results: 7 pre-registered game-line hypotheses (Quant, 2026-11-28)

- Rules were frozen in `backtests/preregistration-2026-11-28.md` and committed **before** any outcome was graded (commit "Pre-register game-line hypotheses …"). No rule was changed afterwards and no filters were added.
- Data: free nflverse `data/nflverse/games.csv`, refreshed 2026-11-28 (the network worked). Regular season only, consensus **closing** lines. **Zero EndzoneAPI or connector calls.**
- Windows: LOOK 1999–2015 (direction check only), **TEST 2016–2025 (decides)**, FORWARD 2026 to date (direction check). H6: TEST 2024–2026, direction check 2011–2023. H7: LOOK 2006–2015.
- PASS needs all four: TEST p < 0.007 (one-sided, Bonferroni for 7 tests), same direction in LOOK, same direction in 2026 (at least 10 bets), and no TEST season giving more than 30% of TEST profit.
- Money is shown per $100 risked. "Win %" leaves pushes out. CI = 95% Wilson range. "n for 2-pt edge" = TEST bets needed to detect a true edge of break-even + 2 points (80% power, α = 0.007).
- Scripts: `backtests/h1_wong_teaser.py`, `h3_home_dogs.py`, `h4a_div_unders.py`, `h4b_div_away.py`, `h5_wind_unders.py`, `h6_bye_fade.py`, `h7_ml_calibration.py` (shared `hyp_common.py`). Every bet, plus summaries, is saved in the matching `*_rows.json`.
- H2 (closing-line value of our props rule) was **not tested**: it needs paid EndzoneAPI prop-movement data.

## Scoreboard

| # | Rule | TEST 2016–25 W-L-P | Win % (CI) | BE | p | ROI | LOOK 1999–2015 | 2026 YTD | Max season share | Verdict |
|---|---|---|---|---|---|---|---|---|---|---|
| H1 | Wong teaser legs | 404-125-2 | **76.4%** (72.6–79.8) | 73.85% | 0.10 | +3.4% leg-equiv | 451-161-4, 73.7% (below BE) | 31-10, 75.6% | 46% | **FAIL** |
| H3 | Home dogs +3 or more ATS | 356-337-21 | 51.4% (47.7–55.1) | 52.38% | 0.72 | −1.9% | 522-515-36, 50.3% | 17-26-2, 39.5% | n/a (loss) | **FAIL** |
| H4a | Division unders | 485-467-8 | 50.9% (47.8–54.1) | 52.38% | 0.82 | −2.7% | 888-812-34, 52.2% | 25-29, 46.3% | n/a (loss) | **FAIL** |
| H4b | Division away team ATS | 479-454-19 | 51.3% (48.1–54.5) | 52.38% | 0.75 | −1.9% | 889-786-55, 53.1% | 29-23, 55.8% | n/a (loss) | **FAIL** |
| H5 | Wind ≥ 15 mph unders | 105-87-1 | 54.7% (47.6–61.6) | 52.38% | 0.29 | +4.4% | 256-194-6, **56.9%** (p 0.03) | 0 bets (wind missing) | 131% (2021) | **FAIL** (underpowered) |
| H6 | Fade home team off a bye | 17-18-0 (2024–26) | 48.6% (33.0–64.4) | 52.38% | 0.73 | −7.3% | 2011–23: 81-64-5, 55.9% | 4-7, 36.4% | n/a (loss) | **FAIL** |
| H7 | Moneyline buckets (6) | see table | none above BE | per price | ≥ 0.65 | −0.7% to −16% | — | — | — | **FAIL** |

**0 of 7 pass.** The only rule that beat break-even in the TEST window *and* in 2026 is H1 (Wong teasers), and it is not significant (p = 0.10 vs the required 0.007). It was also below break-even in 1999–2015, and 2016 + 2021 supply most of its profit.

## Details per hypothesis

### H1 — Wong teaser legs (break-even 73.85% per leg at −120, 75.18% at −130)
| Window | Legs W-L-P | Leg win % | p vs −120 | p vs −130 |
|---|---|---|---|---|
| 1999–2015 | 451-161-4 | 73.7% | 0.56 | 0.82 |
| **2016–2025** | **404-125-2** | **76.4%** | **0.10** | 0.28 |
| 2026 YTD | 31-10-0 | 75.6% | 0.48 | 0.56 |
| All 1999–2026 | 886-296-6 | 75.0% (72.4–77.3) | 0.20 | — |

By season, TEST legs (leg-equivalent $): 2016 43-7 (+822), 2017 41-14 (+51), 2018 32-13 (−167), 2019 24-8 (+50), 2020 31-7 (+397), 2021 38-6 (+745), 2022 36-15 (−226), 2023 52-17 (+141), 2024 48-17 (−1), 2025 59-21 (−11). **2022–2025 legs: 195-70 = 73.6%, at or below break-even.**

Pre-declared splits (leg win %; LOOK / TEST / 2026): home 75.2 / 73.5 / 77.3; road 71.8 / 80.0 / 73.7; favorites 74.3 / 72.2 / 63.6; underdogs 73.4 / 78.5 / 80.0. The sign flips between windows, so none of the splits is a stable pattern.

Simulated 2-leg tickets (random pairs in the same week, 10,000 sims, seed 20261128):
| Window | Tickets/sim | Ticket win % (2.5–97.5%) | ROI at −120 (BE 54.55%) | ROI at −130 (BE 56.52%) |
|---|---|---|---|---|
| 1999–2015 | 248 | 54.9% (52.7–57.3) | +0.6% (−3.4 to +5.0) | −2.9% (−6.8 to +1.4) |
| 2016–2025 | 225 | 59.2% (57.0–61.6) | +8.5% (+4.4 to +12.9) | +4.7% (+0.8 to +9.0) |
| 2026 YTD | 17 | 59.3% (52.9–70.6) | +8.6% (−2.9 to +29.4) | +4.8% (−6.3 to +24.9) |

Caution: the ticket ranges show only the luck of *which legs got paired*. They do not include sampling luck in the legs themselves, which is much bigger (see the leg CI). TEST ticket profit by season at −120 (mean of sims): 2016 +857, 2021 +621, 2020 +333, 2025 +299, and the rest near zero or negative. 2016 alone is 45% of profit.

### H3 — Home underdogs of +3 or more, ATS (−110)
TEST by season: 2016 23-27-1, 2017 33-30-4, 2018 30-26-2, 2019 31-41-2, 2020 49-38, 2021 44-41, 2022 38-25-4, 2023 30-31-7, 2024 36-44-1, 2025 42-34. Below break-even in every window. Levitt's 2001 finding (57.7%) does not hold up here.

### H4a — Division-game unders (−110)
TEST by season: 2016 42-54, 2017 57-39, 2018 51-43-2, 2019 49-46-1, 2020 42-52-2, 2021 48-48, 2022 55-38-3, 2023 51-45, 2024 40-56, 2025 50-46. Results swing from season to season with no edge. LOOK 52.2% is just under break-even.

### H4b — Division-game away team, ATS (−110)
TEST by season: 2016 47-47-1, 2017 41-50-4, 2018 49-46-1, 2019 53-36-4, 2020 45-50, 2021 48-45-3, 2022 51-43-1, 2023 50-43-3, 2024 47-47-2, 2025 48-47. LOOK 53.1% (p 0.29) matches the 2003–16 paper, but it faded to 51.3% in TEST. That is the pattern you expect once a published edge gets priced in.

### H5 — Wind ≥ 15 mph unders (−110; only games with recorded wind)
TEST by season: 2016 9-13, 2017 10-8, 2018 13-4, 2019 11-11, 2020 9-17, 2021 21-8, 2022 8-5, 2023 8-3-1, 2024 6-9, 2025 10-9. Share of outdoor/open games **missing wind**: 0–7% every season from 1999 to 2021, then **2022 48.7%, 2023 21.5%**, 2024 2.8%, 2025 2.2%, **2026 62.1%** (no 2026 game with recorded wind reached 15 mph). It is above break-even in both windows (all seasons 361-281-7, 56.2%, p 0.03 before correction). Under the pre-registered rules it **fails**: no 2026 bets and one season (2021) larger than the whole TEST profit. It is also badly underpowered: 192 TEST bets against about 6,700 needed. This is the second-most plausible idea, but it is unproven.

### H6 — Fade the home team off a bye (−110; TEST 2024–2026)
2024 7-4, 2025 6-7, 2026 4-7 = 17-18, 48.6%. The published 2011–2023 period was 55.9% in our data (81-64-5), so the paper's finding replicates on the old data, but it did not continue out of sample. Reference: pre-2011 49.2%, 1999–2015 51.9%.

### H7 — Moneyline calibration (no-vig implied vs actual; ties count as half)
| Bucket | 2010–17 implied → actual | 2018–25 implied → actual | TEST ROI at closing ML | TEST p (vs 0.00119) |
|---|---|---|---|---|
| ≤20% | 15.5 → 13.2 | 15.0 → 14.4 | −16.0% | 0.82 |
| 20–35% | 28.2 → 26.7 | 27.7 → 26.5 | −9.3% | 0.97 |
| 35–50% | 42.1 → 42.9 | 42.0 → 43.1 | −1.1% | 0.68 |
| 50–65% | 58.0 → 57.3 | 58.2 → 57.0 | −4.0% | 0.97 |
| 65–80% | 71.8 → 73.3 | 72.3 → 73.7 | −0.7% | 0.65 |
| ≥80% | 84.5 → 86.8 | 85.1 → 85.3 | −2.0% | 0.80 |

Closing moneylines are well calibrated, within about 2 points everywhere. There is a mild ordinary favorite–longshot tilt: big underdogs win a little less than priced and favorites a little more. That is the opposite of the "reverse" bias in Tuttle et al. Every gap is smaller than the vig, so no bucket makes money. **Useful for the app:** no-vig closing probabilities can be shown as honest "chance" numbers.

## For Nebula: 3 lines per idea

- **H1 Wong teasers.** *Story:* tease favorites of 7.5–8.5 and underdogs of 1.5–2.5 by 6 points, so each bet passes through the common winning margins of 3 and 7. *What it means:* it won 76% of legs in 2016–25, but that isn't strong enough to rule out luck. It broke even in 1999–2015, and 2022–25 sat right at break-even. *Rule:* "Wong teasers are only worth watching, and only at −120 or better. Not proven."
- **H3 Home underdogs.** *Story:* a 20-year-old paper said home underdogs beat the spread. *What it means:* they now cover about 51%, which loses money after the book's cut. *Rule:* "Being a home underdog isn't a reason to bet."
- **H4a Division unders.** *Story:* teams that know each other were said to play lower-scoring games. *What it means:* unders hit 51% in division games, a coin flip, so they lose after the cut. *Rule:* "Division game is not a reason to bet the under."
- **H4b Division road teams.** *Story:* home teams in division games were said to cover less. *What it means:* this worked a little before 2016 (53%) but faded to 51%. The market has caught up. *Rule:* "Division road team is not a reason to bet."
- **H5 Windy unders.** *Story:* strong wind (15 mph or more) hurts passing and kicking, so fewer points get scored. *What it means:* unders won 56% over 27 seasons. There are only about 20 such games a year, and most 2026 wind readings are missing, so we can't prove it yet. *Rule:* "Wind is a real factor to show, not yet a bet."
- **H6 Bye-week fade.** *Story:* a 2024 paper said books overrate teams coming off a bye. *What it means:* it held for 2011–23 but went 17–18 since. *Rule:* "Bye week is not a reason to bet either side."
- **H7 Moneyline fairness.** *Story:* do favorites or longshots win more often than their prices imply? *What it means:* the closing price is almost exactly right, within about 2 points. *Rule:* "Trust the no-vig moneyline as the true chance. You can't beat it by picking a price range."

## Overall honest conclusion

- **Nothing qualifies as a proven rule for "Our Picks."** None of the 7 hypotheses passed its pre-registered test, and `MODEL_PROVEN` stays off. This agrees with model v1: closing lines are very hard to beat with public information.
- **The one candidate worth live paper-tracking is H1 (Wong teaser legs)**, labelled *"promising, unproven live."* Honest expected leg win rate: 75.0% (95% range **72.4–77.3%**, all 1,182 decided legs 1999–2026). Break-even is 73.85% at −120 and 75.2% at −130. So the realistic edge is somewhere between slightly negative and small positive, and it disappears at −130. The ticket win rate this implies is about 56% (range 52–60%) against 54.5% break-even.
- **Second watch-list item: H5 wind unders**, as a display factor (showing wind on game cards), not a pick.
- **Live tracking needed before H1 could ever be called proven:** log every qualifying leg *before kickoff* with the actual teaser price at a named book and the line at the time of logging (not the close). Grade legs and tickets weekly. Compare logged lines to closing lines (CLV). Proof needs roughly 5,000 legs for a 2-point edge, which is decades of NFL games at about 50 legs per season. Realistically, this can only stay a practice-mode "watch" rule. Never present it as a sure thing.

## Caveats
1. **Closing lines are not prices you could actually get.** Every test uses the consensus closing number. Real bets get earlier or worse numbers, and CLV is zero by construction here, so we can't measure it.
2. **Teaser prices vary by book** (−110 years ago, now usually −120 to −140, some books lower). Books also shade 7.5 and 1.5 lines to dodge Wong legs. The result depends entirely on the price you get.
3. **Multiple testing:** 7 hypotheses, 6 moneyline buckets and 8 teaser splits. Some "good-looking" numbers (H5 LOOK p 0.03, H4b LOOK 53%, H6 2011–23 56%) are what chance alone produces across this many cuts.
4. **Data gaps:** wind is missing for about 49% of 2022 and 62% of 2026 outdoor games. Pushes in teasers use a conservative rule (a pushed leg plus a loss counts as a loss).
5. **Publication decay:** H4b and H6 worked in the periods their papers studied and faded afterwards.

Practice mode only. This is not advice to bet real money.

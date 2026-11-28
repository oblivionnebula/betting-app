# Model search, round 2: new ideas to pre-register (Researcher, 2026-11-28)

Web research plus **counts of qualifying games only** from `data/nflverse/games.csv`. No outcome of any new rule was graded, so the tests stay blind. **Zero EndzoneAPI or connector calls.** No picks; facts and test design only. "ATS" (against the spread) means the result after the point spread is applied. "BE" (break-even) is the win rate needed to make money: 52.38% at −110.

## 1) Plain-English summary for Nebula

Honestly, the chance that any of these passes is low, maybe 1 in 10. Each idea yields only 300 to 550 qualifying games in 2016–2025. With that few games, a rule has to win about 60–63% to prove itself. No published NFL edge that has survived since publication is that big. Most are 53–56%. A "fail" here usually means "too small to prove," not "proven worthless."

Why we count every attempt: test 20 random coin-flip rules and one will look like a winner by luck. We have already tested **20 rules**, and this round adds 7, for 27. So the bar is "1 chance in 540 of being luck," not 1 in 20. If we quietly dropped the failures, a lucky fluke would look like a real model and lose real money.

## 2) Ranked candidates

The ranking weighs four things: published evidence, whether the idea could still work after being published, whether our free data can test it, and how many games qualify. Expected test games are counted from nflverse for 2016–2025, regular season.

| # | Idea | Best source (opened) | Reported effect | Still alive after publication? | Test games (≈/season) |
|---|---|---|---|---|---|
| 1 | **Season-to-season overreaction**: teams that beat the spread by the most last year are overpriced early this year | Sapra, *J. Sports Econ.* 9(5), 2008, 1988–2006 ([abstract](https://econpapers.repec.org/RePEc:sae:jospec:v:9:y:2008:i:5:p:488-503)) | Market efficient within a season but overreacts **across** seasons (abstract; no profit figure) | Unknown. Our 2016–25 window is fully after publication, so it's a clean test | ~320 (32) |
| 2 | **Fade a team after a 21+ point win** | Vergin, *Applied Fin. Econ.* 11(5), 2001, 2,264 games 1981–95 ([abstract](https://ideas.repec.org/a/taf/apfiec/v11y2001i5p497-509.html)) | Bettors overreact to outstanding *positive* performance, not negative | Doubtful. Moskowitz (round 1) found momentum overreaction too small to beat costs. A Duke thesis (2011–16) found recent win% priced at the close ([PDF](https://sites.duke.edu/econhonors/files/2017/04/gidumalmuench2017.pdf)) | 401 (40) |
| 3 | **Extreme totals go over** (very low or very high totals) | Shank, *J. Econ. & Finance* 42(4), 2018 ([abstract](https://ideas.repec.org/a/spr/jecfin/v42y2018i4d10.1007_s12197-018-9431-4.html)) | Overs more likely when the closing total is small or large (a U-shaped pattern). Period and profit not shown in the abstract | Unknown. The study period may overlap 2016 | ~540 (54) |
| 4 | **New starting QB, as an underdog** | Action Network ([link](https://www.actionnetwork.com/nfl/how-do-backup-nfl-quarterbacks-fare-straight-up-against-the-spread-in-first-start), ~Sep 2024); TeamRankings/Lisk 2019 ([link](https://www.teamrankings.com/blog/nfl/first-time-starters-quarterbacks-against-point-spread-performance)); ESPN 2023 ([link](https://africa.espn.com/sports-betting/story/_/id/38799454/hype-trap-nfl-year-backup-qb)) | Backup first starts as underdogs 2021–24: 37-30-2 (55%). First-time starters 2009–18: **26-31-1**. 2023 to Week 8: 14-13-3 | Mixed. Small samples pointing both ways. The 2021–24 numbers overlap our test window | 358 (36) |
| 5 | **EPA-based team rating vs the closing line** (EPA = expected points added, a per-play efficiency measure) | nfelo model performance page ([link](https://www.nfeloapp.com/games/nfl-model-performance), opened 2026-11-27) | Self-reported ATS vs the close: 2009–19 ≈55.8% (1,189 bets), **2020–25 ≈53.4% (680 bets)** (my sums of its season rows). Its 2020 article: the model alone "slightly underperforms the market" ([link](https://www.nfeloapp.com/analysis/using-market-regression-to-improve-prediction-accuracy-in-the-nfl/)). 538's QB-Elo moneyline return was −6.7% ([ECU PDF](https://myweb.ecu.edu/robbinst/PDFs/Betting%20on%20FPI%20-%20DSI.pdf)) | Weak. The decay looks like the usual backfit-vs-live gap. Our own power model lost | ~1,000 (100) |
| 6 | **Rain → under** | Borghesi, *Applied Fin. Econ.* 18(12), 2008, 1984–2004 ([abstract](https://ideas.repec.org/a/taf/apfiec/v18y2008i12p947-953.html)) | Heat, wind and rain cut scoring, and totals don't fully price it. Out-of-sample win rate "significantly" above 52.38% | Wind has already been tested (H5). Rain is new. **nflverse has no rain data**, so this needs the Open-Meteo archive | unknown until backfilled |
| 7 | **Turnover-luck regression** (bet the team whose turnover margin has been worse) | Covers, updated 2026-08-31 ([link](https://www.covers.com/nfl/turnover-margin-and-betting)) | Teams at +10 or better fell 10.3 the next year. About 54% of turnovers are luck (cited Harvard study). **No ATS test found.** theScore's 75–79% figure is same-game, not predictive ([link](https://thescore.com/news/1974957)) | Mechanism is real. Whether the market already prices it is untested | ~600–1,000 (est.) |
| 8 | **Pacific vs Eastern team, kickoff 8pm ET or later: back the Pacific team** | Smith et al. study via Deadspin 2013-12-04 ([link](https://deadspin.com/west-coast-nfl-teams-have-a-huge-advantage-in-night-gam-1475690606/)); AASM ([link](https://aasm.org/nfl-teams-on-west-coast-may-have-circadian-edge-in-night-games/)) | 1970–2011: 70-36 ATS at night vs 143-150 in day games. The theory: night kickoffs fall nearer West Coast players' body-clock peak | Unknown, and the sample is tiny | 61 (6) |
| 9 | West Coast road team, 1pm ET: fade | BettingPros 2019 ([link](https://www.bettingpros.com/articles/are-west-coast-teams-traveling-east-less-likely-to-cover-the-spread/)); TeamRankings 2020 ([link](https://www.teamrankings.com/blog/sports-betting/nfl-betting-how-west-coast-teams-perform-when-going-east/)) | 2015–18: 27-39-5. But 2013–18: 45-34-3 (the other way), and Lisk: "Lately, the answer is no" | Likely gone | 124 (12) |
| 10 | Referee crew over/under tendencies carrying over to the next season | Sharp Football, 2026-11-26 ([link](https://www.sharpfootballanalysis.com/betting/nfl-referee-assignments-penalty-trends-betting-impact)) | Career records only, no persistence test. Several crews flipped direction in 2025 | No evidence | ~2,600 tagged games |

**Dropped:**
- **Thursday-night road teams.** Thursday home teams went 66-64-3 ATS in 2012–20 ([TeamRankings](https://www.teamrankings.com/blog/?p=24738)). FanDuel 2019–24 shows nothing stable ([link](https://fanduel.com/research/thursday-night-football-nfl-betting-trends-historical-spread-over-under-analysis)).
- **Late-season "must-win" / eliminated teams.** Must-win teams went 13-19-2 ATS since 2011 ([theScore](https://www.thescore.com/nfl/news/2267670)). The sample is tiny, and the elimination logic is complex.
- **Teaser variants.** H1's home, road, favorite and underdog splits on 2016–25 have **already been seen** (in `backtests/model-search-2026-11-28-results.md`). Any variant chosen now would be fitted to results we've already looked at. Forward paper-tracking only.
- **Key-number middling** (betting both sides at two different numbers so both can win). It needs opening and per-book lines, which nflverse doesn't have.
- **First-half lines.** nflverse doesn't have them.
- **Playoff and neutral-site games.** About 13 a year, too few.
- **Line move vs QB value.** It needs opening lines. Only the closing-line version (#4) can be tested.

## 3) Pre-registration plan for the Quant

**Run 7 (#1–#7).** Skip #8–#10. Each extra rule raises the bar for every other rule, and #8 can't reach significance on 61 games. Run #6 **only if Nebula approves** `archive-api.open-meteo.com`. That is a different address from the approved forecast address. The docs list separate non-commercial and commercial licences ([docs](https://open-meteo.com/en/docs/historical-weather-api)), so Nebula should check which one applies to a public app. Freeze all rules in a commit before grading anything, as in round 1.

**Running count: 20 tests so far.** Game model v1 (spread, total, moneyline) = 3, last-5 rules = 2, Median Gap v2 = 1, Median Gap v3 = 1, Week-12 grader look-back = 1, H1, H3, H4a, H4b, H5, H6 = 6, and the H7 moneyline buckets = 6. Adding 7 makes **27**, so a test passes only at **one-sided p < 0.05/27 = 0.00185** (Bonferroni; the bar is z ≈ 2.90). If #6 isn't approved, the count is 26 and the bar is p < 0.0019. Every future idea adds to this count.

**Pass bar (all of these must hold):**
1. TEST 2016–25 p < 0.00185 above break-even.
2. A positive result in at least 6 of the 10 TEST seasons.
3. No single season supplies more than 30% of TEST profit.
4. The same direction in 1999–2015 (describe only, never tune on it) and in the 2026 walk-forward, Weeks 1–12 (at least 10 bets, else "too few").

Further rules:
- Regular season only, closing lines, −110, pushes reported but left out of win %.
- If both teams in a game qualify in opposite directions, skip the game.
- Map relocated teams: OAK→LV, SD→LAC, STL→LA.

**Frozen rules:**
1. **Season overreaction.** For each season S, compute every team's average ATS margin in season S−1. A team's ATS margin is its own final margin plus its own closing spread. In Weeks 1–4 of season S, bet **against** the top-4 teams and **on** the bottom-4 teams.
2. **Big-win fade.** Bet against any team whose previous regular-season game in the same season was a win by 21 or more.
3. **Extreme totals.** Bet over when the closing total is at or below the 10th percentile, or at or above the 90th percentile, of the **previous** season's closing totals. Using last season's cutoffs avoids look-ahead.
4. **New-QB underdog.** The team's starter (`home_qb_id`/`away_qb_id`) differs from its starter in its previous game of the same season, and the team closes as an underdog. Bet on that team.
5. **EPA rating.**
   - Rating = offensive EPA per play minus defensive EPA per play allowed, over the team's last 16 games (crossing seasons). Count pass and run plays with EPA only; exclude kneels and spikes.
   - Predicted home margin = a + b × (home rating − away rating). Fit a and b once by OLS on 1999–2015.
   - Bet the side the model favors when it differs from the closing spread by 3.0 points or more.
   - Data: the nflverse play-by-play files, from the same GitHub releases address we already use.
6. **Rain under.**
   - Stadium coordinates from `data/stadiums.json`. Outdoor or open-roof games only.
   - Rain = Open-Meteo hourly precipitation summed over the kickoff hour plus the next 2 hours.
   - Bet the under when that sum is 2.0 mm or more.
7. **Turnover luck.** From Week 6 on, compute each team's season-to-date turnover margin per game from prior games only (nflverse weekly stats). When the two teams differ by 1.0 or more, bet on the team with the lower margin.

**Power** (80% power, α = 0.00185, BE 52.38%). These are the smallest true win rates each test can detect:

| Rule | TEST bets | Detectable true win rate |
|---|---|---|
| 1 | ~320 | ≥62.8% |
| 2 | ~400 | ≥61.7% |
| 3 | ~540 | ≥60.5% |
| 4 | ~358 | ≥62.2% |
| 5 | ~1,000 | ≥58.3% |
| 6 | (unknown) | e.g. 250 bets → ≥64.2% |
| 7 | ~600–1,000 | ≥58–60% |

For reference, a true 55% edge needs about 5,100 bets and a true 57% edge needs about 1,630. Every candidate is **underpowered** for realistic edges. Report confidence intervals, and call a fail "not proven," not "disproven."

## 4) Could not confirm

- Shank's 2018 study period and sample size (paywalled).
- Sapra's and Borghesi's effect sizes and profit figures (abstracts only).
- The Smith et al. night-game paper itself (the PMC page was blocked by a robot check). Its numbers come from Deadspin and AASM.
- Which of nfelo's seasons were live predictions and which were backfit. The page doesn't say.
- The Action Network backup-QB index page (failed to load).
- The qualifying-game count for rule #6 and for rule #7. Rule #7's count is an estimate, because it needs the team-stats file.

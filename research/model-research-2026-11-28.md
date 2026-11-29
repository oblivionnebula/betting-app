# What actually beats NFL betting markets, and what's myth? (Researcher, 2026-11-28)

Scope: web research only (WebSearch/WebFetch) plus descriptive counts from our free nflverse file `data/nflverse/games.csv`. **Zero EndzoneAPI calls.** I did not run any of the hypotheses below against our data, so the Quant's pre-registered tests stay "blind" (no one has seen how the rules do on our data). Nothing here is a pick or betting advice.

---

## 1) Plain-English summary for Nebula

**The story.** Our game-line model lost (spread 47.7%, total 42.7%, moneyline 47.0%) because it was a homemade power rating trying to out-guess the **closing line**. The closing line is the sportsbooks' final price right before kickoff. By then, millions of dollars and the sharpest bettors have pushed it to almost exactly the right number. Research going back 20+ years says the same thing: bookmakers forecast games better than bettors do (Levitt, 2004). Small patterns do exist. But most are too small to beat the sportsbook's cut (the **vig**: you risk $110 to win $100, so you need 52.4% wins just to break even), or they disappear once they're published. The bye-week edge is a good example: it was real before 2011 and has since flipped (Lopez & Bliss, 2024).

**What it means for us.**
- Stop trying to "beat the closing line with a better rating." Pros don't win that way. They win by **betting before the line moves the right way**, which is called **closing line value (CLV)**, or by finding structural pricing gaps (teasers, slow-to-update prop markets).
- The most credible structural gap for game lines is the **Wong teaser**, a two-team, 6-point teaser that moves lines through 3 and 7, the most common winning margins. It worked strongly from 1999 to 2021. Books have since raised the price (to −120 or worse) and shaded lines away from the qualifying numbers. Whether it still works depends on the price.
- Our props work has one real signal. The lines **moved our way after we "bet"** (46 times vs 27 in v2, 19 vs 9 in v3). That is positive CLV, and pros consider it a better sign than the win/loss record. 40 or 99 bets is far too few to judge by wins alone.
- **Sample size is the big trap.** Telling a true 54% bettor from a 52.4% break-even bettor takes about **5,900 bets** (95% confidence, 80% power). Telling apart 56% takes about 1,200 bets. Our props rule's 21–19 record is within ±15 percentage points of pure luck.

**One-line rule:** *Judge every idea by whether it beats the closing price (CLV) and by a pre-registered test on thousands of bets, never by a hot 40-bet streak.*

---

## 2) Ranked shortlist of hypotheses to pre-register

Every rule uses **closing** lines from nflverse unless it says otherwise. "Break-even" (BE) is the win rate needed to make money at the stated price. Each rule has to be written down and frozen **before** anyone looks at results. Use one fixed test window: **train/look 1999–2015, test 2016–2025, then 2026 as live walk-forward**. Report all rules, not just the winners. Correct for testing many ideas at once: with 7 hypotheses, require p < 0.007 (Bonferroni) before calling anything "real."

| # | Hypothesis | Exact rule | BE | Free nflverse? | Why it ranks here |
|---|---|---|---|---|---|
| 1 | **Wong teaser legs** | Two-team, 6-point teaser. Legs are favorites closing −7.5 to −8.5 (teased to −1.5 to −2.5) and underdogs closing +1.5 to +2.5 (teased to +7.5 to +8.5). Both legs cross 3 and 7. Only games with a closing total ≤ 49. Score each leg's cover rate, then simulate random two-leg pairs from the same week. Report home/road and fav/dog splits (pre-declared, not used to choose). | Per leg: **73.85% at −120**, 75.2% at −130, 76.4% at −140. Ticket: 54.5% at −120. | **Yes** (spreads, totals, scores) | Strongest published evidence that lasted after publication: Wong 1999–2010 legs ~74–75%, 2010–19 ~78–82%, 2016–21 ~78%. Risks: 2022 dip, books moved prices to −120/−130, and our data can't show the teaser price we'd actually get. |
| 2 | **CLV of our props rule (Median Gap v3)** | For every v3-qualifying prop, record the line at our "bet time" and the closing line. Success = average line movement in our favor > 0 with 95% confidence, plus win rate vs 53.5%. Paper-track it forward for the 2026 season. | CLV > 0 (and 53.5% wins) | **No.** Needs opening/closing prop lines (EndzoneAPI `get_prop_movement`, 10 cr/game) | Our only real signal so far (46–27 and 19–9 line moves our way). Props are the market pros call least efficient: low limits and lines that lag news. |
| 3 | **Home underdogs, ATS** | Bet the home team ATS when it closes as an underdog of +3 or more. Neutral sites excluded. −110. | 52.4% | **Yes** | Levitt (2004): home dogs 57.7% in 2001; favorites 48.2% over 1980–2001. Shank (2018): books underestimate home teams that are substantial underdogs. Probably shrunk since; that is what we're testing. |
| 4 | **Divisional games: unders and home-team fade** | (a) Under on the closing total in division games. (b) Separately, the away team ATS in division games. −110. | 52.4% | **Yes** (`div_game`) | Shank (2019), 2003–2016: division games went over less often and the home team covered less often. A combined model hit ~57% out of sample. Single study; needs replication on 2017–2025. |
| 5 | **Strong-wind unders** | Under on the closing total in outdoor/open-roof games with listed wind ≥ 15 mph. −110. | 52.4% | **Partly.** Wind is filled ~95% for 2015–2021 and 2023–25; 2022 is about half missing and 2026 is mostly missing. Only ~20 games a season qualify. Historical backfill would need Open-Meteo's archive service (a different address from the one Nebula approved, so it needs her OK). | Plausible cause (wind hurts passing and kicking) and widely cited. The academic source (Borghesi, *Applied Financial Economics* 2008) is paywalled and I couldn't open it. About 250 games total won't separate 55% from break-even. **Low power.** |
| 6 | **Bye-week "market overcorrection"** | Bet *against* the home team coming off a bye (rest ≥ 13 days vs opponent ≤ 8), ATS, −110. Clean test is **2024–2026 only**, because 2002–2023 is already in the paper. | 52.4% | **Yes** (`home_rest`/`away_rest`) | Lopez & Bliss (2024): after 2011 the bye edge on the field is ~0.3 pt, yet markets price ~1.0 pt. Home bye teams covered 44.6% in 2011–23. Small out-of-sample window. |
| 7 | **Moneyline calibration (favorite–longshot)** | Not a bet at first. Convert closing moneylines to no-vig probabilities. Bucket by ≤20%, 20–35%, 35–50%, 50–65%, 65–80%, ≥80%. Compare actual win rates to implied, 2010–2025. Only bet if a bucket is off by more than the vig and the result is stable in both halves of the period. | vig (~4.5%) | **Yes** (5,462 games with moneylines) | Tuttle, Pion & Bumpass (2024): NFL moneylines 2007–16 show a *reverse* favorite–longshot bias (favorites over-bet). They also found it "unpredictable and varies by season." Mostly a calibration check for the app. |

Dropped from the shortlist: early-week vs closing line movement. It needs opening lines (EndzoneAPI `get_line_movement`, 25 cr), and the best study found the effect too small to beat costs (Moskowitz). Re-evaluate if Nebula wants to spend credits.

### How many bets each test needs (one-sided 95%, 80% power)
- True 54% vs 52.4% BE: **~5,900 bets**. True 55%: ~2,250. True 56%: ~1,170. True 57%: ~720.
- Teaser legs, true 78% vs 73.85% BE: **~670 legs**. True 76%: ~2,500 legs.
- Margin of error (95%) on a win rate: 40 bets ±15.5 pts; 354 bets ±5.2; 1,000 bets ±3.1; 6,000 bets ±1.3.

### Key-number check (descriptive, our nflverse file, regular season)
| Final margin | 1999–2014 (4,072 games) | 2015–2025 (2,895) | 2026 so far (167) |
|---|---|---|---|
| 3 | 15.3% | 14.6% | 16.8% |
| 7 | 9.4% | 8.7% | 7.8% |
| 6 | 5.3% | 6.9% | 7.8% |
| 8 | 3.4% | 4.3% | 5.4% |
| 10 | 6.1% | 4.9% | 3.6% |

Since the 2015 extra-point change, 3 and 7 still dominate but have weakened slightly, and 6 and 8 have grown. That makes Wong teasers a little less valuable than before. This matches Covers (2025): 6 and 8 together up 2.4 points.

---

## 3) Evidence table (all URLs opened)

| Topic | Source (type) | Date | Key numbers / finding | Still works? |
|---|---|---|---|---|
| Market efficiency | Levitt, *Economic Journal* 114 (2004), [PDF](https://www.stat.berkeley.edu/users/aldous/157/Papers/Levitt_Gambling_2004.pdf), [NBER w9422](https://www.nber.org/papers/w9422) (academic) | 2004 | 19,770 bets, 2001 season. Bettors overall 50.1%. Home dogs 57.7%. Favorites 48.2% over 1980–2001 (4,793 games). Bookmakers out-predict bettors; "little evidence" bettors consistently win. | Old; home-dog edge untested recently |
| Home dogs / totals | Shank, "Is the NFL betting market still inefficient?" *J. Econ. & Finance* 42 (2018), [Springer](https://link.springer.com/article/10.1007/s12197-018-9431-4) (paywalled; abstract only) | 2018 | Home teams under-valued when substantial dogs. Totals go over more when the total is very low or very high. | Unknown |
| Divisional games | Shank, *Studies in Econ. & Finance* 36(4) (2019), [doi](https://www.doi.org/10.1108/SEF-11-2018-0354) (paywalled abstract) | 2019 | 2003–2016: division home teams cover less, fewer overs. Out-of-sample model ~57%. | Unknown; single study |
| Line movement | Moskowitz, "Asset Pricing and Sports Betting," *J. Finance* 76(6) 2021; summary at [Alpha Architect](https://alphaarchitect.com/2015/09/value-momentum-sports-betting/) | 2015/2021 | 100,000+ contracts. Open-to-close moves tied to momentum are reversed by outcomes (overreaction), but the effect is ~1/5 of what's found in financial markets and **too small to beat costs**. | Not profitable |
| Intra-week lines | Miller & Rapach, via [Alpha Architect](https://alphaarchitect.com/2013/12/are-nfl-betting-markets-inefficient/) | 2013 (1972 data) | Information content rises through the week, so closing lines are the most informed. | Supports CLV logic |
| CLV caveat | Whelan, ["The Truth about Closing Line Value"](https://www.karlwhelan.com/?p=2595) (economist blog; book promo) | 2026-08-12 | NBA ML, 3,670 games: only the top CLV decile reliably profitable (~11%). CLV is a skill signal, **not** a profit guarantee. | Use CLV plus results |
| Wong teasers | [TeamRankings](https://www.teamrankings.com/blog/sports-betting/teasers-betting-nfl-key-numbers-wong) (betting site, undated) | ~2020 | Wong 1999–2010: home fav −7.5/−8.5 75% (128–42), home dog 74%, road dog 74% (170–60), road fav 63%. 2010–19: −7.5 82.5%, −8.5 80%, +1.5 80.8%, +2.5 77.6%. | Yes through 2019 |
| Wong teasers | [The 33rd Team](https://www.the33rdteam.com/nfl-betting-is-getting-even-harder-but-why/) | late 2022 | 2016–21 legs 78% (road 83%, home 74%). 2022 through Week 8: 48%. Fewer qualifying games (36 in 2016 vs 23 in 2022); books shading lines away; price moved from −110 to −120+. | Weakening; price-sensitive |
| Wong teasers | [Covers teaser strategy](https://www.covers.com/nfl/teaser-strategy) (marketing/affiliate) | 2026-08-31 | Don't tease totals (key-number density ~2.3x lower). Road legs +3–4.5 pts; totals ≤49 +1 pt (author's own data, no n). | Opinion |
| Wong teasers | [Yahoo/Sportsbook writer](https://sg.news.yahoo.com/betting-football-shifting-away-from-the-traditional-wong-teaser-for-week-8-174924458.html) | 2022-10-27 | Anecdote: "rocky" season, small sample. | Anecdote |
| Key numbers | [Covers key numbers](https://www.covers.com/nfl/key-numbers) (affiliate) | 2025-08-25 | 6 and 8 margins up 2.4 pts (2015–23 vs 2006–14). Matches our own count above. | n/a |
| Bye / rest | Lopez & Bliss, [arXiv 2408.10867](https://www.arxiv.org/pdf/2408.10867) (NFL staff; preprint) | 2024-08-19 | 5,679 games 2002–23. Bye edge 2.2 pts before 2011 vs 0.3 after. Market bye adjustment 0.4 vs 1.0. Home bye ATS 55.8% then **44.6%** in 2011–23. | Reversed after 2011 |
| Fave–longshot (ML) | Tuttle, Pion & Bumpass, [J. Econ. Insight 50(2)](https://journalofeconomicinsight.com/index.php/joei/article/view/1335) (paywalled, abstract) | 2024 | 2007–16 opening/closing ML: *reverse* fave–longshot bias (favorites over-bet). "Unpredictable, varies by season." Precipitation → favorites. | Unstable |
| Public / streaks | Paul, Weinbach & Humphreys, [U. Alberta WP 2011-16](https://sites.ualberta.ca/~econwps/2011/wp2011-16.pdf) (academic) | 2011 | 1,278 games 2005–09. Bettors chase streaks (+3 pts bet share), but contrarian streak strategies won 50.7–52.8%, **not significant**. | No edge |
| Unders | [theScore](https://www.thescore.com/news/2740613) (media) | ~Oct 2023 | Unders 2023 61.3%, 2022 57.6%, 2021 55.1%, but 2018–20 ~48–49%; since 2003 48.5%. | Comes and goes in waves |
| Wind | [StartupHub.ai](https://www.startuphub.ai/news/nfl-betting-does-moderate-wind-create-unders-market-inefficiencies) (low quality) | 2026-08-27 | Claims 10–15 mph is underpriced; **no data or sample given**. Unreliable. Borghesi (2008) paywalled; [econbiz record](https://econbiz.de/Record/weather-biases-in-the-nfl-totals-market-borghesi-richard/10005485078) blocked. | Unconfirmed |
| Season props unders | [Action Network](https://www.actionnetwork.com/nfl/nfl-betting-player-props-over-unders-season-long-percentages) (media) | ~2018 | 2017 season-long props: unders 250–101 (71%). Analyst expected 55–60% going forward. | One season; season-long props, not weekly |
| Prop market structure | [Establish The Run](https://establishtherun.com/miller-why-prop-betting-is-profitable/) (subscription site, promo) | ~2025 | Props have low limits ($200–300, sometimes ≤$10), lag injury/weather news, and many books copy market makers. More beatable than sides/totals, but winners get limited. | Structural |
| Parlay / SGP hold | [DeucesCracked](https://www.deucescracked.com/blog/sportsbook-hold-rates-by-sport-and-state-data) (affiliate blog) | 2025–26 | Straight bets hold ~4–5%. Parlays 20–30%. SGPs 10–20%, can exceed 35%. Parlays ≈60% of operator winnings in six states. | Books' best product = bettor's worst |
| Our own | DECISIONS.md (team) | 2026-11-27 | WR receiving overs 49.0% of 6,232 (2023–26), so blanket unders ~51%, **below** 53.4% BE. v2/v3 lines moved our way 46–27 and 19–9. | Unders bias too small at −115-ish prices |

Not opened or unavailable: Unabated articles, Pinnacle betting-resources pages, and Miller & Davidow's *The Logic of Sports Betting* (book, paid). Their positions (CLV as the yardstick, props and teasers as structural spots) are widely cited, but **I couldn't verify specific numbers from them this session.**

---

## 4) What's likely myth (or not worth our time)

- **"A better power rating beats the spread."** Our own 47–48% result matches the literature: closing lines are the best forecasts available. Sustained profit comes from beating the line *before* it closes, not from disagreeing with it at close.
- **Fade the public / reverse line movement.** No free public-betting data, and the one academic test of contrarian streak strategies found nothing significant (Paul et al., 2011). Most "RLM" content comes from paid-tout sites. Treat as myth until shown otherwise.
- **Hot/cold streaks, "bounce back after a blowout."** Bettors do overreact, but the overreaction is too small to beat the vig (Paul et al. 2011; Moskowitz 2021).
- **Bye week = bet the rested team.** True before 2011, reversed after (Lopez & Bliss 2024).
- **"Always bet unders / primetime unders."** Unders run in waves: 2021–23 hot, 2018–20 not, 48.5% long-run (theScore). Weekly WR overs hit 49% in our data, so blanket unders don't clear −110/−115.
- **Same-game parlays.** 10–35% built-in margin vs ~4.5% for straight bets. Even a skilled bettor starts deep in the hole.
- **Buying half-points / teasing totals.** Totals rarely land on any one number (Covers), so teasing totals or buying off non-key numbers is overpriced.
- **Any 40-bet trend.** ±15 percentage points of noise. Ignore.

**Unconfirmed / couldn't verify:** current two-team teaser prices at US books (−120 to −140 is widely reported, not checked per book); wind-under evidence (only a low-quality source opened; academic paper paywalled); whether the 2022 Wong-teaser dip continued in 2023–2026 (no source opened; our nflverse data can answer this in hypothesis #1).

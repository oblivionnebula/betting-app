# H1 Wong teaser tracker (forward paper test)

Practice mode only. These are paper bets on free public data. Nothing here is a tip or a recommendation to bet real money. Zero EndzoneAPI calls: lines and scores come from the free nflverse schedule (`scripts/fetch_nflverse.py`).

## The rule (fixed 2026-11-28, copied from H1 in `backtests/preregistration-2026-11-28.md`)
- Regular-season NFL games only. 6-point, 2-team teasers.
- **Favorites of −7.5, −8 or −8.5**, teased to −1.5, −2 or −2.5.
- **Underdogs of +1.5, +2 or +2.5**, teased to +7.5, +8 or +8.5.
- The game total must be **49 or lower** (games with no total are skipped). Neutral sites count. One leg per game at most.
- A leg **covers** if the team's final margin plus the teased line is above 0. It **pushes** if it is exactly 0. Otherwise it **misses**.

The rule is not changed after results come in. If someone wants a different rule, it gets a new name and a new pre-registration.

## Tickets and pushes (the rule we use)
- Within each week, qualifying legs are paired **by kickoff time**: 1st + 2nd, 3rd + 4th, and so on. Ties are broken by game id. An odd leftover leg is recorded as an **unpaired leg**. It counts in the leg record but not as a ticket.
- **Ticket result:**
  - both legs cover = **win**
  - any leg misses = **loss**
  - one leg pushes and the other covers = **push** (stake back, no action). Two pushes also = push.
  - This is the common sportsbook rule for 2-team teasers, and it matches the backtest. Some books handle ties differently, so check the house rules of any book you compare against.
- Profit per $100: a win pays +$83.33 at −120 and +$76.92 at −130. A loss costs −$100. A push is $0.
- **Real teaser prices vary by book and change over time.** Common prices are −110 to −140 for 2-team 6-point teasers, and some books no longer offer them at all. Whenever we compare against a real book, write down the book name and its price next to the week. A rule that only works at −120 does not work at −130.
- Break-even per leg is 73.85% at −120 and 75.18% at −130.

## Why paper-tracking?
The rule was written down and tested on old seasons first (pre-registration). It came closest of the 7 rules but did not pass:
- 2016–2025: 76.4% of legs covered, against 73.85% needed. The p-value was 0.10, and we required 0.007.
- 1999–2015: 73.7%, which is at break-even.

The only clean way to learn more is a **forward test**:
- log every leg **before kickoff**, using only the lines known at that moment
- grade the legs after the games
- never go back and edit the log

## Differences from the backtest (decided before any forward result)
- The backtest used closing lines. The tracker uses the nflverse line **at the time of `log`**.
  - Re-running `log` before kickoff refreshes `line_at_log`.
  - The first line seen is kept as `first_seen_line`.
  - If the line moves out of the rule, the leg is marked `dropped` and is not graded.
- Once either leg of a ticket kicks off, that ticket is frozen.
- **Closing-line value (CLV)** = first-seen line minus closing line, in points, from the team's side. A positive number means we logged a better number than the close.
- Tracking started late in week 12. Games already played (Wed–Fri, Nov 25–27) were not logged. That includes GB +2.5 on Wed, which would have qualified. Only games that had not kicked off yet count.

## The honest bar before any verdict
- The 2016–2025 backtest produced about **53 qualifying legs per season**. Across 1999–2025 the average was about 42.
- **At least ~670 graded legs is the minimum before we even look for a verdict.** At about 53 a season, that is roughly **12–13 seasons** of tracking.
- 670 legs only shrinks the luck range to about ±3.2 points (a 95% range of about 73–79% if the true rate is 76%). That still overlaps the −130 break-even.
- To really prove a 2-point edge over the −120 break-even (80% power) takes about **2,900 legs** at the usual 5% significance. It takes about **5,200 legs** at the stricter 0.7% level the project used for the 7-rule search. That is 55–100 seasons.
- So in practice this stays a **"watch, unproven"** rule. The grade stays capped at B.
- Early hot or cold streaks mean nothing. 20 legs at 90% or 60% are both normal luck.

## Files
- `teaser_tracker.py`: the tool. `log.csv` holds one row per leg. `tickets.csv` holds the pairings and ticket results. `REPORT.md` holds the running totals.
- `test_teaser_tracker.py`: unit tests for the qualifying filter, pairing, leg grading (cover, miss, push), ticket push and loss, and the full log → line move → grade → report flow. Run with `python3 -m pytest backtests/teaser_tracker -q`.

## Weekly run (from the repo root, free data only)
```
python3 scripts/fetch_nflverse.py 2026
python3 backtests/teaser_tracker/teaser_tracker.py grade --week <LAST_WEEK>
python3 backtests/teaser_tracker/teaser_tracker.py log --week <THIS_WEEK>
python3 backtests/teaser_tracker/teaser_tracker.py report
```
- Run `log` once mid-week (Tuesday) and again before Sunday kickoffs (Sunday about 15:00 UTC), so line moves are captured before games start.
- Run `grade` on Tuesday for the week that just finished. Thursday-night games only get logged if a `log` run happens before they kick off, so a Tuesday or Wednesday run matters.

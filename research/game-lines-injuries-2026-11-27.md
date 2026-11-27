# Why game-line model v1 lost — research notes (2026-11-27)

1. Not an upset week. Wk11–12 2026: favorites won 12/17 straight up (normal: 62–71% per season 2018–2026) and covered 9/16. The model was simply wrong more often than the line.
2. The closing line already contains injury and starting-QB news. Oddsmakers price every starter, QB value is typically ~1.5–7 points vs his backup (ESPN, theScore, CBS oddsmaker surveys). Example: Bears went from −1.5 to +4.5 vs Eagles when Caleb Williams got hurt (ESPN, Oct 2026).
3. Our model ignored injuries (except a crude "different QB than usual" flag), so when it disagreed with the line it was often disagreeing with injury news the line already had.
4. Where injury edges actually come from: TIMING (betting before the line adjusts) and OVERREACTIONS to non-QB injuries (e.g. ~6-pt swing for two WR injuries called a likely overreaction by theScore). Testing timing needs opening lines (EndzoneAPI credits); nflverse has closing lines only.
5. Free data available: nflverse injury reports (weekly status: Out/Doubtful/Questionable, practice status) — `injuries_<season>.csv`; starting QBs per game in games.csv; depth charts.

Next (v2 ideas): start from the market line and adjust only for news (market + adjustments), position-weighted injuries, situational tests (key numbers 3/7, divisional underdogs, wind & totals, short rest, backup QBs), then opening-vs-closing timing with credits.

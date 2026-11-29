"""H4b — Division-game away team ATS. PRE-REGISTERED 2026-11-28 in backtests/preregistration-2026-11-28.md (before running).
Rule: bet the away team ATS when div_game == 1. Neutral sites excluded. -110, BE 52.38%.
Windows: look 1999-2015 (report only), TEST 2016-2025, forward 2026 YTD. Free nflverse closing lines; 0 EndzoneAPI calls."""
from hyp_common import *
rows = []
for g in load():
    if not g['div_game'] or g['neutral'] or g['spread_line'] is None: continue
    res, pnl = grade(-(g['result'] - g['spread_line']), -110)
    rows.append(dict(game=g['game_id'], season=g['season'], week=g['week'], bet='AWAY ATS', line=g['spread_line'], res=res, pnl=pnl))
BE = be_of(-110); ev = evaluate(rows, BE); extra = dict(all_seasons=by_season(rows, BE))
report('H4b division away ATS', ev); save('h4b_div_away_rows.json', rows, ev, extra)

"""H5 — Strong-wind unders. PRE-REGISTERED 2026-11-28 in backtests/preregistration-2026-11-28.md (before running).
Rule: bet the Under when roof is outdoors/open and recorded wind >= 15 mph. Only games with recorded wind; missingness per season reported. -110, BE 52.38%.
Windows: look 1999-2015 (report only), TEST 2016-2025, forward 2026 YTD. Free nflverse closing lines; 0 EndzoneAPI calls."""
from hyp_common import *
rows = []; miss = {}
for g in load():
    if g['roof'] not in ('outdoors', 'open'): continue
    m = miss.setdefault(g['season'], [0, 0]); m[0] += 1
    if g['wind'] is None: m[1] += 1; continue
    if g['wind'] < 15 or g['total_line'] is None: continue
    res, pnl = grade(g['total_line'] - g['total'], -110)
    rows.append(dict(game=g['game_id'], season=g['season'], week=g['week'], bet='UNDER', line=g['total_line'], wind=g['wind'], res=res, pnl=pnl))
BE = be_of(-110); ev = evaluate(rows, BE)
missing = {s: dict(outdoor_open_games=v[0], wind_missing=v[1], pct_missing=round(100 * v[1] / v[0], 1)) for s, v in sorted(miss.items())}
extra = dict(all_seasons=by_season(rows, BE), wind_missingness=missing)
report('H5 wind >= 15 unders', ev)
print('  wind missing % by season:', ', '.join(f"{s}:{v['pct_missing']}%" for s, v in missing.items()))
save('h5_wind_unders_rows.json', rows, ev, extra)

"""H6 — Fade the home team off a bye. PRE-REGISTERED 2026-11-28 in backtests/preregistration-2026-11-28.md (before running).
Rule: bet the AWAY team ATS when home_rest >= 13 and away_rest <= 8. Neutral sites excluded. -110, BE 52.38%.
TEST = 2024, 2025, 2026 YTD (2002-2023 is in the published paper). Direction check = 2011-2023; 1999-2015 reported for reference;
2026 direction check still applies. Free nflverse closing lines; 0 EndzoneAPI calls."""
from hyp_common import *
rows = []
for g in load():
    if g['neutral'] or g['spread_line'] is None or g['home_rest'] is None or g['away_rest'] is None: continue
    if not (g['home_rest'] >= 13 and g['away_rest'] <= 8): continue
    res, pnl = grade(-(g['result'] - g['spread_line']), -110)
    rows.append(dict(game=g['game_id'], season=g['season'], week=g['week'], bet='AWAY ATS', line=g['spread_line'],
                     home_rest=g['home_rest'], away_rest=g['away_rest'], res=res, pnl=pnl))
BE = be_of(-110)
ev = evaluate(rows, BE, test=range(2024, 2027), look=range(2011, 2024), fwd=FWD)
ref = dict(look_1999_2015=summarize([r for r in rows if r['season'] in LOOK], BE),
           pre_2011=summarize([r for r in rows if r['season'] < 2011], BE),
           y2016_2025=summarize([r for r in rows if r['season'] in TEST], BE))
extra = dict(all_seasons=by_season(rows, BE), reference=ref)
report('H6 fade home team off bye (look=2011-2023, test=2024-2026)', ev)
for k, v in ref.items(): print(f'  ref {k}: {fmt(v)}')
save('h6_bye_fade_rows.json', rows, ev, extra)

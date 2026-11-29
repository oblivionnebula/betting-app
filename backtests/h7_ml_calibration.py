"""H7 — Moneyline calibration (favorite-longshot). PRE-REGISTERED 2026-11-28 in backtests/preregistration-2026-11-28.md (before running).
Closing moneylines -> no-vig probability per side (i / (i_home + i_away)). Each side bucketed by no-vig prob:
<=20%, 20-35%, 35-50%, 50-65%, 65-80%, >=80% (upper bound inclusive; first bucket includes 0.20).
Calibration: n, mean no-vig prob, actual win rate (tie = half win) for 2010-2017, 2018-2025, 2006-2015, 2016-2025, 2026 YTD.
Betting test per bucket: bet every side at its own closing moneyline, $100 risked; ties = push.
Bucket passes only if TEST 2016-2025 wins exceed the sum of per-bet break-even probs with one-sided p < 0.007/6,
AND same direction in 2010-2017, 2018-2025, 2006-2015 and 2026 YTD, AND no season > 30% of TEST profit.
Free nflverse closing lines; 0 EndzoneAPI calls."""
from hyp_common import *
BUCKETS = [(0, .20, '<=20%'), (.20, .35, '20-35%'), (.35, .50, '35-50%'), (.50, .65, '50-65%'), (.65, .80, '65-80%'), (.80, 1.01, '>=80%')]
def bucket(p):
    for lo, hi, lab in BUCKETS:
        if (p <= hi if lo == 0 else lo < p <= hi): return lab
rows = []
for g in load():
    hm, am = g['home_moneyline'], g['away_moneyline']
    if not hm or not am: continue
    ih, ia = be_of(hm), be_of(am); ph = ih / (ih + ia)
    for side, odds, p, m in (('HOME', hm, ph, g['result']), ('AWAY', am, 1 - ph, -g['result'])):
        res, pnl = grade(m, odds)
        rows.append(dict(game=g['game_id'], season=g['season'], week=g['week'], side=side, odds=odds, novig=round(p, 4),
                         be=be_of(odds), bucket=bucket(p), res=res, pnl=round(pnl, 2)))
WIN = dict(h1=range(2010, 2018), h2=range(2018, 2026), look=range(2006, 2016), test=TEST, fwd=FWD)
calib = {}
for lo, hi, lab in BUCKETS:
    calib[lab] = {}
    for k, w in WIN.items():
        R = [r for r in rows if r['bucket'] == lab and r['season'] in w]
        if not R: calib[lab][k] = None; continue
        act = sum(1 if r['res'] == 'W' else .5 if r['res'] == 'P' else 0 for r in R) / len(R)
        calib[lab][k] = dict(n=len(R), novig=sum(r['novig'] for r in R) / len(R), actual=act,
                             gap_pts=100 * (act - sum(r['novig'] for r in R) / len(R)), bet=summarize(R, None))
results = {}
for lo, hi, lab in BUCKETS:
    R = [r for r in rows if r['bucket'] == lab]
    ev = evaluate(R, None, test=TEST, look=range(2006, 2016), fwd=FWD, alpha=ALPHA / 6)
    halves = all(calib[lab][k] and calib[lab][k]['bet']['win'] is not None and calib[lab][k]['bet']['win'] > calib[lab][k]['bet']['be'] for k in ('h1', 'h2'))
    ev['criteria']['halves_dir'] = halves
    if ev['verdict'] == 'PASS' and not halves: ev['verdict'] = 'FAIL'
    if ev['verdict'].startswith('INCONCLUSIVE') and not halves: ev['verdict'] = 'FAIL'
    results[lab] = ev
    report(f'H7 bucket {lab} (alpha {ALPHA/6:.5f})', ev)
print('\nCalibration (no-vig implied vs actual win %, tie = half):')
for lab in calib:
    print(f'  {lab:7s}', ' | '.join(f"{k} n={v['n']} imp={100*v['novig']:.1f} act={100*v['actual']:.1f} gap={v['gap_pts']:+.1f} ROI={100*v['bet']['roi']:+.1f}%" if v else f'{k} n=0' for k, v in calib[lab].items()))
overall = 'PASS' if any(v['verdict'] == 'PASS' for v in results.values()) else (
    'INCONCLUSIVE (underpowered)' if any(v['verdict'].startswith('INCONCLUSIVE') for v in results.values()) else 'FAIL')
print('H7 OVERALL:', overall)
save('h7_ml_calibration_rows.json', rows, dict(buckets=results, overall=overall), dict(calibration=calib))

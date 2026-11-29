"""Shared helpers for the 2026-11-28 pre-registered hypothesis search.
Rules live in backtests/preregistration-2026-11-28.md (committed before any results).
Free nflverse data only; zero EndzoneAPI calls. Practice/education only."""
import csv, json, math, os
from scipy.stats import binom, norm

HERE = os.path.dirname(os.path.abspath(__file__))
GAMES = os.path.join(HERE, '..', 'data', 'nflverse', 'games.csv')
ALPHA = 0.05 / 7  # Bonferroni for 7 hypotheses (pre-registered as p < 0.007)
LOOK = range(1999, 2016); TEST = range(2016, 2026); FWD = range(2026, 2027)


def f(x):
    return float(x) if x not in ('', None, 'NA') else None


def load():
    G = []
    for r in csv.DictReader(open(GAMES)):
        if r['game_type'] != 'REG' or r['result'] in ('', 'NA'):
            continue
        r['season'] = int(r['season']); r['week'] = int(r['week'])
        for k in ('result', 'total', 'spread_line', 'total_line', 'home_rest', 'away_rest', 'wind', 'temp',
                  'home_moneyline', 'away_moneyline'):
            r[k] = f(r[k])
        r['div_game'] = r['div_game'] in ('1', '1.0', 'TRUE', 'True')
        r['neutral'] = r['location'] == 'Neutral'
        G.append(r)
    G.sort(key=lambda r: (r['gameday'], r['game_id']))
    return G


def win_pay(odds):
    """Profit on $100 risked at American odds."""
    return 100 * 100 / -odds if odds < 0 else odds


def be_of(odds):
    return -odds / (-odds + 100) if odds < 0 else 100 / (odds + 100)


def grade(margin, odds):
    """margin > 0 win, = 0 push, < 0 loss. Returns (res, pnl)."""
    if margin > 0: return 'W', win_pay(odds)
    if margin < 0: return 'L', -100.0
    return 'P', 0.0


def wilson(w, n, z=1.96):
    if n == 0: return (None, None)
    p = w / n; d = 1 + z * z / n; c = p + z * z / (2 * n); h = z * math.sqrt(p * (1 - p) / n + z * z / (4 * n * n))
    return ((c - h) / d, (c + h) / d)


def n_needed(be, edge=0.02, alpha=ALPHA, power=0.80):
    p1 = be + edge; za = norm.ppf(1 - alpha); zb = norm.ppf(power)
    return math.ceil(((za * math.sqrt(be * (1 - be)) + zb * math.sqrt(p1 * (1 - p1))) / edge) ** 2)


def summarize(rows, be):
    """rows: dicts with res in W/L/P and pnl; flat break-even `be` (or per-row 'be' when be is None)."""
    W = sum(r['res'] == 'W' for r in rows); L = sum(r['res'] == 'L' for r in rows); P = sum(r['res'] == 'P' for r in rows)
    n = W + L; prof = sum(r['pnl'] for r in rows); risked = 100 * len(rows)
    out = dict(n=len(rows), W=W, L=L, P=P, win=(W / n if n else None), profit=round(prof, 1),
               roi=(prof / risked if risked else None))
    if n:
        if be is not None:
            out['be'] = be; out['p'] = float(binom.sf(W - 1, n, be)); out['ci'] = wilson(W, n)
        else:
            dec = [r for r in rows if r['res'] != 'P']; mu = sum(r['be'] for r in dec); var = sum(r['be'] * (1 - r['be']) for r in dec)
            out['be'] = mu / n; out['p'] = float(norm.sf((W - mu) / math.sqrt(var))) if var else None; out['ci'] = wilson(W, n)
    return out


def by_season(rows, be):
    seasons = sorted({r['season'] for r in rows})
    return {s: summarize([r for r in rows if r['season'] == s], be) for s in seasons}


def evaluate(rows, be, test=TEST, look=LOOK, fwd=FWD, alpha=ALPHA):
    T = [r for r in rows if r['season'] in test]; Lk = [r for r in rows if r['season'] in look]; F = [r for r in rows if r['season'] in fwd]
    st, sl, sf = summarize(T, be), summarize(Lk, be), summarize(F, be)
    bs = by_season(T, be)
    tb = st.get('be'); lb = sl.get('be'); fb = sf.get('be')
    c1 = st['win'] is not None and st['win'] > tb and st['p'] < alpha
    c2 = sl['win'] is not None and sl['win'] > lb
    c3 = (sf['W'] + sf['L']) >= 10 and sf['win'] > fb
    if st['profit'] > 0:
        share = max(v['profit'] for v in bs.values()) / st['profit']
    else:
        share = None
    c4 = share is not None and share <= 0.30
    need = n_needed(tb) if tb else None
    above = st['win'] is not None and st['win'] > tb
    if c1 and c2 and c3 and c4: verdict = 'PASS'
    elif not above: verdict = 'FAIL'
    elif not (c2 and c3 and c4): verdict = 'FAIL'
    elif (st['W'] + st['L']) < need: verdict = 'INCONCLUSIVE (underpowered)'
    else: verdict = 'FAIL'
    return dict(test=st, look=sl, fwd=sf, test_by_season=bs, max_season_profit_share=share,
                criteria=dict(c1_test_sig=c1, c2_look_dir=c2, c3_2026_dir=c3, c4_concentration=c4),
                n_needed_for_2pt_edge=need, verdict=verdict)


def fmt(s):
    if s['W'] + s['L'] == 0: return 'n=0'
    ci = s.get('ci', (None, None))
    return (f"n={s['n']} {s['W']}-{s['L']}-{s['P']} win={s['win']*100:.1f}% BE={s['be']*100:.2f}% "
            f"p={s['p']:.4f} profit=${s['profit']:,.0f} ROI={s['roi']*100:+.1f}% CI=[{ci[0]*100:.1f},{ci[1]*100:.1f}]")


def report(name, ev, extra=None):
    print(f"== {name} ==")
    for k in ('look', 'test', 'fwd'):
        print(f"  {k:5s} {fmt(ev[k])}")
    print('  by season (test):', ', '.join(f"{s}:{v['W']}-{v['L']}-{v['P']} ${v['profit']:+.0f}" for s, v in ev['test_by_season'].items()))
    print('  max season share:', ev['max_season_profit_share'], 'criteria:', ev['criteria'], 'n_needed:', ev['n_needed_for_2pt_edge'])
    print('  VERDICT:', ev['verdict'])
    if extra: print('  extra:', json.dumps(extra, default=str)[:3000])


def save(fname, rows, ev, extra=None):
    with open(os.path.join(HERE, fname), 'w') as fh:
        json.dump(dict(summary=ev, extra=extra, rows=rows), fh, indent=1, default=str)

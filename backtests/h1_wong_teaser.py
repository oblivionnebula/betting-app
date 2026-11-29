"""H1 — Wong teaser legs (2-team, 6-point). PRE-REGISTERED 2026-11-28 in backtests/preregistration-2026-11-28.md (before running).
Legs: favorites closing -7.5/-8/-8.5 (teased to -1.5..-2.5) and underdogs closing +1.5/+2/+2.5 (teased to +7.5..+8.5);
closing total <= 49 (missing total excluded); neutral sites included; one leg per game.
Primary test: leg cover rate vs 73.85% (per-leg break-even at -120); also vs 75.18% (-130).
Tickets: random pairs within each season-week (odd leftover dropped), 10,000 sims, random.seed(20261128);
both legs win = win; any leg loses = loss; pushed leg + other wins = push; pushed leg + other loses = loss.
Leg-level profit uses the leg-equivalent price of a -120 ticket (decimal sqrt(1+100/120) = 1.354, +35.4 per $100) so that leg BE = 73.85%.
Windows: look 1999-2015 (report only), TEST 2016-2025, forward 2026 YTD. Free nflverse closing lines; 0 EndzoneAPI calls."""
import random, statistics as stt
from hyp_common import *

FAV = {7.5, 8.0, 8.5}; DOG = {1.5, 2.0, 2.5}
LEG_DEC = math.sqrt(1 + 100 / 120); LEG_PAY = 100 * (LEG_DEC - 1)
BE120 = 1 / LEG_DEC; BE130 = 1 / math.sqrt(1 + 100 / 130)
rows = []
for g in load():
    sl = g['spread_line']
    if sl is None or g['total_line'] is None or g['total_line'] > 49: continue
    if sl in FAV: side, F, m = 'HOME', sl, g['result']; kind = 'FAV'
    elif -sl in FAV: side, F, m = 'AWAY', -sl, -g['result']; kind = 'FAV'
    elif -sl in DOG: side, F, m = 'HOME', sl, g['result']; kind = 'DOG'
    elif sl in DOG: side, F, m = 'AWAY', -sl, -g['result']; kind = 'DOG'
    else: continue
    margin = m - F + 6
    res = 'W' if margin > 0 else 'L' if margin < 0 else 'P'
    pnl = LEG_PAY if res == 'W' else -100.0 if res == 'L' else 0.0
    rows.append(dict(game=g['game_id'], season=g['season'], week=g['week'], side=side, kind=kind, close=-F, teased=-F + 6,
                     total_line=g['total_line'], res=res, pnl=round(pnl, 2)))

ev = evaluate(rows, BE120)
ev130 = {k: summarize([r for r in rows if r['season'] in w], BE130) for k, w in (('look', LOOK), ('test', TEST), ('fwd', FWD))}
splits = {}
for lab, cond in (('home', lambda r: r['side'] == 'HOME'), ('road', lambda r: r['side'] == 'AWAY'),
                  ('fav', lambda r: r['kind'] == 'FAV'), ('dog', lambda r: r['kind'] == 'DOG'),
                  ('home_fav', lambda r: r['side'] == 'HOME' and r['kind'] == 'FAV'), ('road_fav', lambda r: r['side'] == 'AWAY' and r['kind'] == 'FAV'),
                  ('home_dog', lambda r: r['side'] == 'HOME' and r['kind'] == 'DOG'), ('road_dog', lambda r: r['side'] == 'AWAY' and r['kind'] == 'DOG')):
    splits[lab] = {k: summarize([r for r in rows if cond(r) and r['season'] in w], BE120) for k, w in (('look', LOOK), ('test', TEST), ('fwd', FWD))}

# ---- ticket simulation ----
random.seed(20261128)
weeks = {}
for r in rows: weeks.setdefault((r['season'], r['week']), []).append(r['res'])
WIN = {'-120': 100 * 100 / 120, '-130': 100 * 100 / 130}
def ticket(a, b):
    if 'L' in (a, b): return 'L'
    if 'P' in (a, b): return 'P'
    return 'W'
groups = dict(look=LOOK, test=TEST, fwd=FWD); seasons_test = list(TEST)
acc = {k: dict(win=[], n=[], roi120=[], roi130=[]) for k in groups}
season_profit120 = {s: [] for s in seasons_test}
NS = 10000
for _ in range(NS):
    tally = {k: [0, 0, 0] for k in groups}; sp = {s: 0.0 for s in seasons_test}
    for (s, w), legs in weeks.items():
        L = legs[:]; random.shuffle(L)
        for i in range(0, len(L) - 1, 2):
            t = ticket(L[i], L[i + 1])
            for k, rng in groups.items():
                if s in rng: tally[k]['WLP'.index(t)] += 1
            if s in season_profit120: sp[s] += WIN['-120'] if t == 'W' else -100 if t == 'L' else 0
    for k, (W, Lo, P) in tally.items():
        n = W + Lo + P
        if n == 0: continue
        acc[k]['n'].append(n); acc[k]['win'].append(W / (W + Lo) if W + Lo else 0)
        acc[k]['roi120'].append((W * WIN['-120'] - 100 * Lo) / (100 * n)); acc[k]['roi130'].append((W * WIN['-130'] - 100 * Lo) / (100 * n))
    for s in seasons_test: season_profit120[s].append(sp[s])
def pct(v, q): v = sorted(v); return v[int(q * (len(v) - 1))]
tickets = {}
for k, a in acc.items():
    if not a['n']: tickets[k] = None; continue
    tickets[k] = dict(tickets_per_sim=stt.mean(a['n']), win_mean=stt.mean(a['win']), win_2p5=pct(a['win'], .025), win_97p5=pct(a['win'], .975),
                      roi120_mean=stt.mean(a['roi120']), roi120_2p5=pct(a['roi120'], .025), roi120_97p5=pct(a['roi120'], .975),
                      roi130_mean=stt.mean(a['roi130']), roi130_2p5=pct(a['roi130'], .025), roi130_97p5=pct(a['roi130'], .975),
                      share_sims_profitable_120=sum(x > 0 for x in a['roi120']) / len(a['roi120']))
ticket_season_profit120 = {s: stt.mean(v) for s, v in season_profit120.items()}
tot = sum(ticket_season_profit120.values())
ticket_max_share = (max(ticket_season_profit120.values()) / tot) if tot > 0 else None
extra = dict(vs_minus130=ev130, splits=splits, tickets=tickets, ticket_test_season_profit120_mean=ticket_season_profit120,
             ticket_test_max_season_share=ticket_max_share, all_seasons=by_season(rows, BE120), BE120_leg=BE120, BE130_leg=BE130)
report('H1 Wong teaser legs (BE 73.85% at -120)', ev)
for k, v in ev130.items(): print(f'  vs -130 {k}: {fmt(v)}')
for lab, d in splits.items(): print(f'  split {lab:9s}', ' | '.join(f"{k} {v['W']}-{v['L']}-{v['P']} {100*(v['win'] or 0):.1f}%" for k, v in d.items()))
for k, t in tickets.items(): print(f'  tickets {k}:', {a: round(b, 4) for a, b in t.items()} if t else None)
print('  ticket test season profit (-120, mean of sims):', {s: round(v) for s, v in ticket_season_profit120.items()}, 'max share', ticket_max_share)
save('h1_wong_teaser_rows.json', rows, ev, extra)

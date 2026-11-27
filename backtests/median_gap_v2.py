"""PRE-REGISTERED RULE (written 2026-11-27 before seeing results) — "Median Gap v2"
Players: each team's #1 WR/TE by 2026 targets (EndzoneAPI get_player_leaders), 32 players.
For each game, using ONLY that player's earlier games this season:
  typical = median of his last (up to) 8 receiving-yard totals; need >= 4 earlier games.
  gap = (typical - OPEN line) / OPEN line
  gap >= +15%  -> BET OVER at the open line
  gap <= -15%  -> BET UNDER at the open line
  otherwise    -> SKIP
Grade vs the open line. Price assumed -115 (we only have closing prices; -115 is the typical open).
Scorecard: record, win %, break-even 53.5%, P&L at $100/bet, 95% range, CLV (did the line move our way
from open to close), skips that would have won, first-half vs second-half stability.
Primary result = 15% threshold. Other thresholds are reported ONLY as sensitivity checks."""
import statistics as st, math, json
P=[]
for ln in open('wr_histories_2026.txt'):
    if ln.startswith('#') or not ln.strip(): continue
    name,team,rest=ln.strip().split('|')
    g=[]
    for r in rest.split(';'):
        d,o,c,oo,uo,a=r.split(',')
        g.append(dict(date=d,open=float(o),close=float(c),actual=None if a=='-' else float(a)))
    P.append((name,team,g))
WIN=100*100/115
def run(th, lookback=8, mn=4):
    rows=[]
    for name,team,g in P:
        for i,x in enumerate(g):
            if x['actual'] is None: continue
            prior=[y['actual'] for y in g[:i] if y['actual'] is not None][-lookback:]
            if len(prior)<mn: continue
            typ=st.median(prior); gap=(typ-x['open'])/x['open']
            side='OVER' if gap>=th else 'UNDER' if gap<=-th else None
            over_hits = x['actual']>x['open']
            if side is None:
                rows.append(dict(player=name,date=x['date'],side='SKIP',typical=typ,open=x['open'],actual=x['actual'],over_hit=over_hits)); continue
            won = over_hits if side=='OVER' else x['actual']<x['open']
            clv = (x['close']-x['open']) if side=='OVER' else (x['open']-x['close'])
            rows.append(dict(player=name,date=x['date'],side=side,typical=typ,open=x['open'],close=x['close'],actual=x['actual'],won=won,clv=clv,pnl=WIN if won else -100))
    return rows
def summary(rows,label):
    b=[r for r in rows if r['side']!='SKIP']; n=len(b); w=sum(r['won'] for r in b)
    p=w/n if n else 0; se=math.sqrt(p*(1-p)/n) if n else 0
    s=[r for r in rows if r['side']=='SKIP']
    out=dict(label=label,decisions=len(rows),bets=n,won=w,lost=n-w,win_rate=round(p,3),range95=[round(p-1.96*se,3),round(p+1.96*se,3)],
             pnl=round(sum(r['pnl'] for r in b)),roi=round(sum(r['pnl'] for r in b)/(100*n),3) if n else 0,
             avg_clv_pts=round(sum(r['clv'] for r in b)/n,2) if n else 0, clv_positive=sum(r['clv']>0 for r in b), clv_negative=sum(r['clv']<0 for r in b),
             skips=len(s), skipped_overs_won=sum(r['over_hit'] for r in s))
    for side in ('OVER','UNDER'):
        bs=[r for r in b if r['side']==side]; ws=sum(r['won'] for r in bs)
        out[side.lower()]=f"{ws}-{len(bs)-ws}" + (f" ({ws/len(bs):.0%})" if bs else "")
    return out
res={}
primary=run(0.15)
res['PRIMARY_15pct']=summary(primary,'Median gap 15% (pre-registered)')
early=[r for r in primary if r['date']<'10-20']; late=[r for r in primary if r['date']>='10-20']
res['primary_first_half']=summary(early,'games before Oct 20'); res['primary_second_half']=summary(late,'games Oct 20 on')
for th in (0.10,0.20,0.25): res[f'sensitivity_{int(th*100)}pct']=summary(run(th),f'sensitivity {int(th*100)}%')
allg=[x for _,_,g in P for x in g if x['actual'] is not None]
res['baseline_all_overs_vs_open']=f"{sum(x['actual']>x['open'] for x in allg)}/{len(allg)}"
res['baseline_all_unders_vs_open']=f"{sum(x['actual']<x['open'] for x in allg)}/{len(allg)}"
for k,v in res.items():
    if isinstance(v,dict):
        print(f"\n{v['label']}: bets {v['bets']} | {v['won']}-{v['lost']} = {v['win_rate']:.1%} range {v['range95']} | P&L ${v['pnl']:+} (ROI {v['roi']:+.1%}) | Over {v['over']} | Under {v['under']} | CLV avg {v['avg_clv_pts']:+} pts (+{v['clv_positive']}/-{v['clv_negative']}) | skips {v['skips']} (Overs won {v['skipped_overs_won']})")
    else: print(k,v)
json.dump(dict(results=res,primary_rows=primary),open('median_gap_v2_results.json','w'),indent=1)

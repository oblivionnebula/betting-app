"""PRE-REGISTERED GAME-LINE MODEL v1 (written 2026-11-27 ~3:00am PT, before running). Free data: nflverse games.csv. 0 credits.
Uses ONLY games played before each kickoff.
TEAM RATING (points better than average, neutral field):
  each earlier game this season: margin, with home games adjusted by -1.5 (away +1.5)
  rating = (sum of adjusted margins + 3 * 0.5 * last season's final rating) / (games + 3)   # regress early season
PROJECTED HOME MARGIN = rating_home - rating_away + 1.5 (home field)
  + rest: 0.25 pts per extra day of rest vs opponent (capped +/-1.5)
  + QB change: if a team's starting QB differs from its most common starter so far: -3 for that team
SPREAD: edge = projected margin - spread_line (nflverse spread_line = points home is favored by).
  bet HOME if edge >= +3, AWAY if edge <= -3. Win if they cover; push returns stake.
TOTAL: each team's points scored & allowed per game so far (regressed 30% to league avg of earlier games)
  projected total = (home_scored + away_allowed)/2 + (away_scored + home_allowed)/2
  outdoors/open & wind >= 15 mph: -3 ; temp <= 32F: -1.5 ; dome/closed: +1
  bet OVER if projected - total_line >= +3.5, UNDER if <= -3.5
MONEYLINE: model win chance home = NormalCDF(projected margin / 13.5); fair market chance = no-vig from both moneylines.
  bet the side whose model chance beats the fair chance by >= 5 percentage points.
GRADE (Evidence score): spread |edge| 3->60 ... 7+->85 ; total |edge| 3.5->60 ... 8+->85 ; ML gap 5pp->60 ... 15pp+->85
  minus 10 if <4 games played this season by either team. A capped at B while unproven. <60 = no bet.
Grading uses the closing line and price in nflverse."""
import csv, math, statistics as st, json, sys
G=[r for r in csv.DictReader(open('../data/nflverse/games.csv')) if r['game_type']=='REG' and int(r['season'])>=2022]
for r in G: r['s']=int(r['season'])
import os
OV=json.load(open('qb_overrides.json')) if os.path.exists('qb_overrides.json') else {}
for r in G:
    for k,v in OV.get(r['game_id'],{}).items():
        if k.endswith('_qb_id') or k.endswith('_qb_name'): r[k]=v
def f(x): return float(x) if x not in ('',None,'NA') else None
G.sort(key=lambda r:(r['gameday'],r['game_id']))
def payout(odds): o=f(odds) or -110; return 100*100/-o if o<0 else o
def Phi(x): return 0.5*(1+math.erf(x/math.sqrt(2)))
def implied(ml): o=f(ml); return -o/(-o+100) if o<0 else 100/(o+100)
final_rating={}  # (season,team)->rating at season end
hist={}          # (season,team)-> list of dicts
qbs={}
rows=[]
for r in G:
    s=r['s']; h=r['home_team']; a=r['away_team']
    def rating(t):
        L=hist.get((s,t),[]); prev=final_rating.get((s-1,t),0.0)
        return (sum(x['adj'] for x in L)+3*0.5*prev)/(len(L)+3), len(L)
    rh,nh=rating(h); ra,na=rating(a)
    def pts(t):
        L=hist.get((s,t),[]); return (sum(x['pf'] for x in L)/len(L), sum(x['pa'] for x in L)/len(L)) if L else (None,None)
    played = r['result']!=''
    if s>=2023 and nh>=1 and na>=1 and f(r['spread_line']) is not None:
        rest=( (f(r['home_rest']) or 7)-(f(r['away_rest']) or 7))*0.25; rest=max(-1.5,min(1.5,rest))
        qbadj=0
        for t,key,sign in ((h,'home_qb_id',1),(a,'away_qb_id',-1)):
            L=qbs.get((s,t),[])
            if L and r[key] and r[key]!=st.mode(L): qbadj-=3*sign
        pm=rh-ra+1.5+rest+qbadj
        out=dict(game=r['game_id'],season=s,week=int(r['week']),date=r['gameday'],away=a,home=h,spread_line=f(r['spread_line']),total_line=f(r['total_line']),
                 proj_margin=round(pm,1),qb_change=qbadj!=0,few_games=min(nh,na)<4,roof=r['roof'],wind=f(r['wind']),temp=f(r['temp']))
        # spread
        e=pm-out['spread_line']; out['spread_edge']=round(e,1)
        if abs(e)>=3:
            side='HOME' if e>0 else 'AWAY'; sc=min(85,60+(abs(e)-3)/4*25)-(10 if out['few_games'] else 0)
            out['spread_pick']=side; out['spread_score']=round(sc)
            if played:
                m=f(r['result'])-out['spread_line']; m = m if side=='HOME' else -m
                odds=r['home_spread_odds'] if side=='HOME' else r['away_spread_odds']
                out['spread_result']='PUSH' if m==0 else 'WON' if m>0 else 'LOST'; out['spread_pnl']=0 if m==0 else payout(odds) if m>0 else -100
        # total
        ph=pts(h); pa=pts(a)
        prior=[x for x in rows if x['season']==s and 'actual_total' in x]; lg=st.mean([x['actual_total'] for x in prior]) if len(prior)>10 else 44
        if ph[0] is not None and pa[0] is not None and out['total_line']:
            reg=lambda v:0.7*v+0.3*lg/2
            pt=(reg(ph[0])+reg(pa[1]))/2+(reg(pa[0])+reg(ph[1]))/2
            outdoors=r['roof'] in('outdoors','open')
            if outdoors and out['wind'] is not None and out['wind']>=15: pt-=3
            if outdoors and out['temp'] is not None and out['temp']<=32: pt-=1.5
            if r['roof'] in('dome','closed'): pt+=1
            te=pt-out['total_line']; out['proj_total']=round(pt,1); out['total_edge']=round(te,1)
            if abs(te)>=3.5:
                side='OVER' if te>0 else 'UNDER'; sc=min(85,60+(abs(te)-3.5)/4.5*25)-(10 if out['few_games'] else 0)
                out['total_pick']=side; out['total_score']=round(sc)
                if played:
                    m=f(r['total'])-out['total_line']; m=m if side=='OVER' else -m
                    odds=r['over_odds'] if side=='OVER' else r['under_odds']
                    out['total_result']='PUSH' if m==0 else 'WON' if m>0 else 'LOST'; out['total_pnl']=0 if m==0 else payout(odds) if m>0 else -100
        # moneyline
        if f(r['home_moneyline']) and f(r['away_moneyline']):
            ih,ia=implied(r['home_moneyline']),implied(r['away_moneyline']); fh=ih/(ih+ia)
            mh=Phi(pm/13.5); gap=mh-fh; out['model_home_win']=round(mh,3); out['market_home_win']=round(fh,3)
            if abs(gap)>=0.05:
                side='HOME' if gap>0 else 'AWAY'; sc=min(85,60+(abs(gap)-0.05)/0.10*25)-(10 if out['few_games'] else 0)
                out['ml_pick']=side; out['ml_score']=round(sc); out['ml_odds']=f(r['home_moneyline'] if side=='HOME' else r['away_moneyline'])
                if played:
                    won=(f(r['result'])>0) if side=='HOME' else (f(r['result'])<0)
                    out['ml_result']='WON' if won else 'LOST' if f(r['result'])!=0 else 'PUSH'; out['ml_pnl']=payout(out['ml_odds']) if won else (-100 if f(r['result'])!=0 else 0)
        if played: out['actual_margin']=f(r['result']); out['actual_total']=f(r['total']); out['final']=f"{a} {r['away_score']} @ {h} {r['home_score']}"
        rows.append(out)
    if played:
        res=f(r['result'])
        hist.setdefault((s,h),[]).append(dict(adj=res-1.5,pf=f(r['home_score']),pa=f(r['away_score'])))
        hist.setdefault((s,a),[]).append(dict(adj=-res+1.5,pf=f(r['away_score']),pa=f(r['home_score'])))
        for t,key in((h,'home_qb_id'),(a,'away_qb_id')):
            if r[key]: qbs.setdefault((s,t),[]).append(r[key])
        for t in (h,a):
            L=hist[(s,t)]; final_rating[(s,t)]=(sum(x['adj'] for x in L)+3*0.5*final_rating.get((s-1,t),0))/(len(L)+3)
json.dump(rows,open('game_lines_v1_rows.json','w'),indent=1)
def rep(kind,rs,label):
    b=[x for x in rs if x.get(kind+'_result') and x.get(kind+'_score',0)>=60]; n=len([x for x in b if x[kind+'_result']!='PUSH']); w=sum(x[kind+'_result']=='WON' for x in b)
    p=w/n if n else 0; se=math.sqrt(p*(1-p)/n) if n else 0; pnl=sum(x[kind+'_pnl'] for x in b)
    print(f"  {label:9} {kind:6}: {w}-{n-w}{'-'+str(len(b)-n)+'P' if len(b)>n else ''} = {p:.1%} [{p-1.96*se:.2f}-{p+1.96*se:.2f}] P&L ${pnl:+.0f} ROI {pnl/(100*len(b)) if b else 0:+.1%}")
hist_rows=[x for x in rows if not (x['season']==2026 and x['week']>=11)]
print("BACKTEST 2023 -> 2026 wk10 (model locked in advance):")
for s in (2023,2024,2025,2026):
    for k in ('spread','total','ml'): rep(k,[x for x in hist_rows if x['season']==s],str(s))
for k in ('spread','total','ml'): rep(k,hist_rows,'ALL')

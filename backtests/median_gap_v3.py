"""PRE-REGISTERED RULE v3 (written 2026-11-27 2:45am, before running). Credits: 0 (free nflverse + props already pulled).
Same 32 players, same open lines and -115 price as v2. Adds 3 checks from nflverse, all using only pre-game info:
  A) Targets trend: avg targets in his last 3 games vs his average in all earlier games this season.
  B) Game situation: his team's pre-game spread (nflverse spread_line, home-perspective).
  C) Weather (only when nflverse has it): outdoor/open roof with wind >= 15 mph or temp <= 32F = "bad weather".
OVER  only if: median gap >= +15%  AND targets_last3 >= earlier_avg  AND his team is NOT favored by more than 7
                AND NOT bad weather.
UNDER only if: median gap <= -15%  AND targets_last3 <= earlier_avg  (bad weather also allowed to confirm Under)
Everything else: SKIP.  Grade vs open line. Scorecard as v2. Also reported (not used to choose): weather-only Unders."""
import csv, gzip, statistics as st, math, json
games={r['game_id']:r for r in csv.DictReader(open('../data/nflverse/games.csv')) if r['season']=='2026'}
stats=[r for r in csv.DictReader(gzip.open('../data/nflverse/stats_player_week_2026.csv.gz','rt')) if r['season_type']=='REG']
def norm(n): return n.lower().replace('.','').replace("'",'').replace(' jr','').replace(' iii','').strip()
by={}
for r in stats:
    gm=games.get(r['game_id']);
    if not gm: continue
    by.setdefault(norm(r['player_display_name']),[]).append(dict(date=gm['gameday'][5:],gid=r['game_id'],team=r['team'],tgt=float(r['targets'] or 0)))
for v in by.values(): v.sort(key=lambda x:x['date'])
P=[]
for ln in open('wr_histories_2026.txt'):
    if ln.startswith('#') or not ln.strip(): continue
    name,team,rest=ln.strip().split('|'); g=[]
    for r in rest.split(';'):
        d,o,c,oo,uo,a=r.split(','); g.append(dict(date=d,open=float(o),close=float(c),actual=None if a=='-' else float(a)))
    P.append((name,g))
WIN=100*100/115; rows=[]; unmatched=0
for name,g in P:
    nv=by.get(norm(name),[])
    for i,x in enumerate(g):
        if x['actual'] is None: continue
        prior=[y['actual'] for y in g[:i] if y['actual'] is not None][-8:]
        if len(prior)<4: continue
        cur=[s for s in nv if s['date']==x['date']]
        if not cur: unmatched+=1; continue
        cur=cur[0]; gm=games[cur['gid']]
        earlier=[s['tgt'] for s in nv if s['date']<x['date']]
        if len(earlier)<4: continue
        last3=sum(earlier[-3:])/3; avg=sum(earlier)/len(earlier)
        sp=float(gm['spread_line'] or 0); fav_by = sp if cur['team']==gm['home_team'] else -sp
        outdoors = gm['roof'] in ('outdoors','open')
        wind=float(gm['wind']) if gm['wind'] else None; temp=float(gm['temp']) if gm['temp'] else None
        bad = outdoors and ((wind is not None and wind>=15) or (temp is not None and temp<=32))
        typ=st.median(prior); gap=(typ-x['open'])/x['open']
        side=None
        if gap>=0.15 and last3>=avg and fav_by<=7 and not bad: side='OVER'
        elif gap<=-0.15 and last3<=avg: side='UNDER'
        over_hit=x['actual']>x['open']
        r=dict(player=name,date=x['date'],open=x['open'],close=x['close'],actual=x['actual'],typical=typ,gap=round(gap,3),tgt_last3=round(last3,1),tgt_avg=round(avg,1),team_fav_by=fav_by,bad_weather=bad,wind=wind,temp=temp,side=side or 'SKIP',over_hit=over_hit)
        if side:
            won= over_hit if side=='OVER' else x['actual']<x['open']
            r.update(won=won,pnl=WIN if won else -100,clv=(x['close']-x['open']) if side=='OVER' else (x['open']-x['close']))
        rows.append(r)
def summ(rs,label):
    b=[r for r in rs if r['side']!='SKIP']; n=len(b); w=sum(r['won'] for r in b); p=w/n if n else 0; se=math.sqrt(p*(1-p)/n) if n else 0
    o=[r for r in b if r['side']=='OVER']; u=[r for r in b if r['side']=='UNDER']
    print(f"{label}: bets {n} | {w}-{n-w} = {p:.1%} range [{p-1.96*se:.2f},{p+1.96*se:.2f}] | P&L ${sum(r['pnl'] for r in b):+.0f} | Over {sum(r['won'] for r in o)}-{len(o)-sum(r['won'] for r in o)} | Under {sum(r['won'] for r in u)}-{len(u)-sum(r['won'] for r in u)} | CLV avg {sum(r['clv'] for r in b)/max(n,1):+.2f} (+{sum(r['clv']>0 for r in b)}/-{sum(r['clv']<0 for r in b)})")
print('decisions',len(rows),'| unmatched',unmatched)
summ(rows,'v3 PRIMARY')
summ([r for r in rows if r['date']<'10-20'],'  first half'); summ([r for r in rows if r['date']>='10-20'],'  second half')
bw=[r for r in rows if r['bad_weather']]; print(f"bad-weather games: {len(bw)} | Unders won {sum(not r['over_hit'] and r['actual']!=r['open'] for r in bw)}/{len(bw)}")
fav=[r for r in rows if r['team_fav_by']>7]; print(f"team favored by 7+: {len(fav)} games | Overs won {sum(r['over_hit'] for r in fav)}/{len(fav)}")
up=[r for r in rows if r['tgt_last3']>r['tgt_avg']*1.2]; dn=[r for r in rows if r['tgt_last3']<r['tgt_avg']*0.8]
print(f"targets rising >20%: Overs won {sum(r['over_hit'] for r in up)}/{len(up)} | targets falling >20%: Overs won {sum(r['over_hit'] for r in dn)}/{len(dn)}")
json.dump(rows,open('median_gap_v3_rows.json','w'),indent=1)

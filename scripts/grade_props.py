"""Grade receiving-yards props with an Evidence Score (0-100) and a letter grade, plus plain-English reasons.
NOT a win probability. It measures how many of our tested checks agree, and how strongly.
Inputs: a props snapshot (EndzoneAPI) + free nflverse stats/games. Usage:
  python3 scripts/grade_props.py data/snapshots/2026-11-27-DEN_PIT-props.json 2026_12_DEN_PIT

SCORING (v1, 2026-11-27) — for the side the evidence points to (Over or Under):
  Median gap (typical game, last 8, vs line):  15% = 25 pts, rising to 40 pts at 35%+;  <15% = 0 (no lean)
  Targets trend agrees (last 3 vs earlier avg):            20 pts (neutral = 10)
  Game situation agrees (Over: team not favored by 7+;
      Under: team favored by 7+ or game total <= 38):      15 pts (neutral = 7)
  Weather: known & fine for Over / bad for Under = 10, unknown = 5, against = 0
  Price: break-even <= 52.4% = 15, <= 54% = 10, <= 56% = 5, worse = 0
  Low game total (<=38) on an Over: -10.  Lean needs 15% AND 8+ yards.
  Sample: 6+ earlier games = full; 4-5 games = -10;  <4 games = no grade (Pass)
GRADES: A 85+ (CAPPED AT B while the rule is unproven), B 72-84, C 60-71, D 45-59, below 45 or no lean = PASS.
Our tested record for picks the rule would bet (v3 backtest): 21-19 (52.5%), 40 bets — not proven."""
import sys,csv,gzip,json,statistics as st
games={r['game_id']:r for r in csv.DictReader(open('data/nflverse/games.csv'))}
stats=[r for r in csv.DictReader(gzip.open('data/nflverse/stats_player_week_2026.csv.gz','rt')) if r['season_type']=='REG']
def be(o): o=float(o); return -o/(-o+100) if o<0 else 100/(o+100)
def grade(name, line, over_odds, under_odds, gid, book='BetMGM', captured=None):
    gm=games[gid]; date=gm['gameday']
    src=dict(line=line,over_odds=over_odds,under_odds=under_odds,captured_at=captured)
    hist=sorted([r for r in stats if r['player_display_name']==name and games.get(r['game_id'],{}).get('gameday','9')<date], key=lambda r:games[r['game_id']]['gameday'])
    yds=[float(r['receiving_yards'] or 0) for r in hist][-8:]; tg=[float(r['targets'] or 0) for r in hist]
    team=hist[-1]['team'] if hist else None
    rec=dict(player=name,team=team,line=src['line'],book=book,captured=src['captured_at'])
    if len(yds)<4:
        rec.update(grade='PASS',score=None,side=None,why=[f"Only {len(yds)} earlier games — not enough history to judge."],watch=[]); return rec
    typ=st.median(yds); gap=(typ-src['line'])/src['line']; side='OVER' if gap>0 else 'UNDER'
    last3=sum(tg[-3:])/3; earlier=sum(tg[:-3])/max(len(tg)-3,1) if len(tg)>3 else last3
    sp=float(gm['spread_line'] or 0); fav_by= sp if team==gm['home_team'] else -sp; total=float(gm['total_line'] or 0)
    outdoors=gm['roof'] in ('outdoors','open'); wind=gm['wind']; temp=gm['temp']
    odds=src['over_odds'] if side=='OVER' else src['under_odds']
    why=[]; watch=[]; s=0
    if abs(gap)<0.15 or abs(typ-src['line'])<8:
        rec.update(grade='PASS',score=None,side=None,typical=typ,why=[f"His typical game ({typ:.0f} yds) is within 15% of the line ({src['line']}) — no clear lean (needs 15% and 8+ yards)."],watch=[]); return rec
    s+=min(40,25+ (abs(gap)-0.15)/0.20*15)
    why.append(f"Typical game {typ:.0f} yds vs line {src['line']} ({gap:+.0%}) over his last {len(yds)} games.")
    agree = (last3>=earlier) if side=='OVER' else (last3<=earlier)
    if abs(last3-earlier)<0.5: s+=10; why.append(f"Targets steady ({last3:.1f} last 3 vs {earlier:.1f} before).")
    elif agree: s+=20; why.append(f"Targets {'up' if last3>earlier else 'down'} ({last3:.1f} last 3 vs {earlier:.1f} before) — supports the {side.lower()}.")
    else: watch.append(f"Targets moving the other way ({last3:.1f} last 3 vs {earlier:.1f} before).")
    if side=='OVER':
        if fav_by<=7: s+=15; why.append(f"Team {'favored by' if fav_by>0 else 'underdog by'} {abs(fav_by)} — no blowout run-the-clock risk.")
        else: watch.append(f"Team favored by {fav_by} — may run the ball late.")
    else:
        if fav_by>7 or total<=38: s+=15; why.append(f"Low-scoring game expected (total {total})" if total<=38 else f"Team favored by {fav_by} — likely to run late.")
        else: s+=7
    if outdoors and (wind or temp):
        bad=(wind and float(wind)>=15) or (temp and float(temp)<=32)
        if (side=='OVER' and not bad) or (side=='UNDER' and bad): s+=10
        else: watch.append("Weather works against this side.")
    else: s+=5; 
    if outdoors and not (wind or temp): watch.append("Outdoor game — forecast not loaded yet (the app fetches it automatically before kickoff).")
    b=be(odds); s+= 15 if b<=0.524 else 10 if b<=0.54 else 5 if b<=0.56 else 0
    why.append(f"Price {odds:+d} needs {b:.1%} to break even.")
    if len(yds)<6: s-=10; watch.append(f"Only {len(yds)} earlier games.")
    if side=='OVER' and total<=38: s-=10; watch.append(f"Game total is low ({total}) — fewer plays overall (−10).")
    s=round(max(0,min(100,s)))
    grade='A' if s>=85 else 'B' if s>=72 else 'C' if s>=60 else 'D' if s>=45 else 'PASS'
    if grade=='A': grade='B'; watch.append("Capped at B: the rule is still unproven (needs 100+ tested bets at 54%+ before any A).")
    rec.update(side=side,odds=odds,breakeven=round(b,3),typical=typ,gap=round(gap,3),score=s,grade=grade,why=why,watch=watch,
               tested_record="Rule-tested picks: 21-19 (52.5%) in 40 bets — promising, not proven")
    return rec

if __name__=='__main__':
    snap,gid=sys.argv[1],sys.argv[2]
    props=[p for p in json.load(open(snap))['props'] if p['market']=='player_reception_yds' and p['line'] is not None]
    out=[]
    for name in sorted({p['player_name'] for p in props}):
        rows=[p for p in props if p['player_name']==name]
        mgm=[p for p in rows if p['bookmaker']=='betmgm']
        src=mgm[0] if mgm else sorted(rows,key=lambda p:p['line'])[len(rows)//2]
        book='BetMGM' if mgm else f"{src['bookmaker']} (no BetMGM price)"
        out.append(grade(name,src['line'],src['over_odds'],src['under_odds'],gid,book,src['captured_at']))
    order={'A':0,'B':1,'C':2,'D':3,'PASS':4}; out.sort(key=lambda r:(order[r['grade']],-(r['score'] or 0)))
    json.dump(dict(game=gid,generated='2026-11-27',scoring='scripts/grade_props.py v1',picks=out),open(f"data/snapshots/{gid}-graded-receiving.json",'w'),indent=1)
    for r in out:
        print(f"[{r['grade']}{'' if r['score'] is None else ' '+str(r['score'])}] {r['player']} ({r['team']}) {r['side'] or ''} {r['line']} {r.get('odds','')} — {r['book']}")

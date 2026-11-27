"""Backtest: Nebula's last-5 receiving yards rule (v1, player-only part).
Data: EndzoneAPI get_prop_history, market player_reception_yds, 2026 season,
closing line = median across books. Walk-forward: each decision uses ONLY the
player's previous 5 graded games. Stake $100 per bet at the listed Over price."""
import json, math
D = {
 "Amon-Ra St. Brown":[("09-13",78.5,-115,67),("09-17",80.5,-115,142),("09-27",76.5,-115,19),("10-04",77.5,-115,75),("10-11",81.5,-115,69),("10-25",81.5,-115,153),("11-01",77.5,-116,46),("11-08",76.5,-115,86),("11-15",82.5,-115,98),("11-22",81.5,-114,37),("11-26",82.5,-115,146)],
 "DeVonta Smith":[("09-13",65.5,-115,53),("09-20",60.5,-114,117),("09-28",70.5,-113,65),("10-26",67.5,-115,None),("11-22",53.5,-113,41),("11-26",68.5,-115,200)],
 "Rome Odunze":[("09-13",39.5,-114,52),("09-20",39.5,-115,43),("09-28",25.5,-115,44),("10-04",32.5,-115,94),("10-11",41.5,-114,40),("10-18",43.5,-115,39),("10-22",44.5,-113,69),("11-02",40.5,-115,87),("11-08",48.5,-115,60),("11-22",45.5,-115,45),("11-26",49.5,-115,87)],
 "Travis Kelce":[("09-14",42.5,-113,71),("09-20",41.5,-113,101),("09-27",52.5,-113,59),("10-04",48.5,-115,15),("10-18",50.5,-113,53),("10-25",45.5,-114,44),("11-01",46.5,-114,67),("11-08",46.5,-112,72),("11-15",48.5,-116,30),("11-22",40.5,-114,74),("11-26",44.5,-115,71)],
 "Christian Watson":[("09-13",56.5,-115,147),("09-20",60.5,-116,41),("09-24",71.5,-113,96),("10-04",68.5,-120,47),("10-11",61.5,-125,143),("10-18",75.5,-113,64),("10-25",75.5,-113,57),("10-29",71.5,-112,113),("11-08",70.5,-108,171),("11-15",75.5,-113,37),("11-25",72.5,-115,65)],
 "Jameson Williams":[("09-13",57.5,-116,45),("09-17",57.5,-113,33),("09-27",54.5,-114,49),("10-04",51.5,-114,102),("10-11",52.5,-110,47),("10-25",54.5,-110,91),("11-01",51.5,-113,70),("11-08",52.5,-115,31),("11-15",56.5,-113,50),("11-22",50.5,-115,93),("11-26",57.5,-114,68)],
}
def be(o): return -o/(-o+100) if o<0 else 100/(o+100)
def profit(o): return 100*100/-o if o<0 else o
def run(need):
    rows=[]
    for name,games in D.items():
        g=[x for x in games if x[3] is not None]
        for i in range(5,len(g)):
            date,line,odds,actual=g[i]
            prior=g[i-5:i]
            beat=sum(1 for p in prior if p[3]>line)   # beat TODAY's line in how many of last 5
            bet = beat>=need
            won = actual>line
            rows.append(dict(player=name,date=date,line=line,odds=odds,beat_last5=beat,decision="BET OVER" if bet else "SKIP",actual=actual,result=("Won" if won else "Lost") if bet else ("Skip — Over would have won" if won else "Skip — good skip"),pnl=(profit(odds) if won else -100) if bet else 0))
    return rows
out={}
for need in (4,3):
    r=run(need); bets=[x for x in r if x['decision']=="BET OVER"]; w=sum(1 for x in bets if x['result']=="Won")
    skips=[x for x in r if x['decision']=="SKIP"]; sw=sum(1 for x in skips if "would have won" in x['result'])
    n=len(bets); rate=w/n if n else 0
    se=math.sqrt(rate*(1-rate)/n) if n else 0
    out[f"rule_beat_{need}_of_5"]=dict(decisions=len(r),bets=n,won=w,lost=n-w,win_rate=round(rate,3),likely_range=[round(max(0,rate-1.96*se),2),round(min(1,rate+1.96*se),2)],breakeven_at_minus115=round(be(-115),3),pnl_100_per_bet=round(sum(x['pnl'] for x in bets),2),skips=len(skips),skips_over_would_have_won=sw,rows=r)
    print(f"\nRULE: beat today's line in >= {need} of last 5")
    print(f" decisions {len(r)} | bets {n} | won {w} lost {n-w} | win {rate:.1%} (range {out[f'rule_beat_{need}_of_5']['likely_range']}) | breakeven ~53.5% | P&L ${sum(x['pnl'] for x in bets):+.0f}")
    print(f" skips {len(skips)} | skipped Overs that would have won {sw} ({sw/len(skips):.0%})")
    for x in bets: print(f"   {x['player']:18} {x['date']} line {x['line']:>5} beat {x['beat_last5']}/5 -> actual {x['actual']:>3} {x['result']} {x['pnl']:+.0f}")
allg=[x for v in D.values() for x in v if x[3] is not None]
print(f"\nBASELINE: Over on every game: {sum(1 for x in allg if x[3]>x[1])}/{len(allg)} = {sum(1 for x in allg if x[3]>x[1])/len(allg):.1%}")
json.dump(out,open('backtests/last5_receiving_results.json','w'),indent=1)

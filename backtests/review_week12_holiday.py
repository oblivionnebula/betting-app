"""Look-back test: grade Wed/Thu Week 12 receiving props AS OF BEFORE KICKOFF (only earlier games used),
then compare with what happened. Lines = consensus opening line (median of 7 books, EndzoneAPI prop history);
odds = consensus closing price (opening price not available). Actual yards from EndzoneAPI/nflverse. 0 credits."""
import sys; sys.path.insert(0,'scripts')
from grade_props import grade
P=[ # name, game, open, close, over_odds, under_odds, actual
 ("Matthew Golden","2026_12_GB_LA",74.5,73.5,-115,-115,39),("Christian Watson","2026_12_GB_LA",74.5,72.5,-115,-115,65),
 ("Amon-Ra St. Brown","2026_12_CHI_DET",86.5,82.5,-115,-115,146),("Jameson Williams","2026_12_CHI_DET",57.5,57.5,-114,-114,68),
 ("Rome Odunze","2026_12_CHI_DET",47.5,49.5,-115,-115,87),("Luther Burden III","2026_12_CHI_DET",60.5,62.5,-113,-113,44),
 ("DeVonta Smith","2026_12_PHI_DAL",63.5,68.5,-115,-112,200),("CeeDee Lamb","2026_12_PHI_DAL",89.5,90.5,-105,-115,134),
 ("Travis Kelce","2026_12_KC_BUF",46.5,44.5,-115,-113,71),("Josh Downs","2026_12_KC_BUF",40.5,35.5,-114,-122,13),
 ("Khalil Shakir","2026_12_KC_BUF",39.5,36.5,-113,-111,33)]
WIN={}; tot=0; rec=[0,0]
for n,g,o,c,oo,uo,a in P:
    r=grade(n,o,oo,uo,g,'Consensus (7 books)')
    if r['side']:
        won=(a>o) if r['side']=='OVER' else (a<o); odds=r['odds']; pnl=(100*100/-odds if odds<0 else odds) if won else -100
        bet = r['grade'] in ('A','B','C')
        if bet: tot+=pnl; rec[0 if won else 1]+=1
        verdict=('WON' if won else 'LOST') + ('' if bet else ' (D grade — would not bet)')
        clv=(c-o) if r['side']=='OVER' else (o-c)
        print(f"[{r['grade']} {r['score']}] {n}: {r['side']} {o} ({odds:+d}) → actual {a:g} → {verdict}{'  ' + f'${pnl:+.0f}' if bet else ''} | line moved {'our way' if clv>0 else 'against us' if clv<0 else 'flat'} ({o}→{c})")
    else:
        over=a>o
        print(f"[PASS] {n}: line {o} → actual {a:g} ({'Over' if over else 'Under'} would have won) — {r['why'][0]}")
    for w in r['why'][:3]: print('     +',w)
    for w in r['watch'][:2]: print('     !',w)
print(f"\nBETS (grade C or better): {rec[0]}-{rec[1]}  P&L at $100 each: ${tot:+.0f}")

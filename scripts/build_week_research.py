"""Build per-team facts for one NFL week from free nflverse files (no API keys, no credits).
Usage: python3 scripts/build_week_research.py <season> <week> <injuries_csv> [first_gameday]
Reads data/nflverse/games.csv. Writes data/research/week<week>-teams.base.json (numbers only, a temporary file;
web-checked QB/injury news is added by hand into data/research/week<week>-teams.json)."""
import csv, json, sys, collections

season, week, inj_path = sys.argv[1], int(sys.argv[2]), sys.argv[3]
first_day = sys.argv[4] if len(sys.argv) > 4 else "0000-00-00"

NAMES = {"ARI":"Arizona Cardinals","ATL":"Atlanta Falcons","BAL":"Baltimore Ravens","BUF":"Buffalo Bills",
"CAR":"Carolina Panthers","CHI":"Chicago Bears","CIN":"Cincinnati Bengals","CLE":"Cleveland Browns",
"DAL":"Dallas Cowboys","DEN":"Denver Broncos","DET":"Detroit Lions","GB":"Green Bay Packers",
"HOU":"Houston Texans","IND":"Indianapolis Colts","JAX":"Jacksonville Jaguars","KC":"Kansas City Chiefs",
"LA":"Los Angeles Rams","LAC":"Los Angeles Chargers","LV":"Las Vegas Raiders","MIA":"Miami Dolphins",
"MIN":"Minnesota Vikings","NE":"New England Patriots","NO":"New Orleans Saints","NYG":"New York Giants",
"NYJ":"New York Jets","PHI":"Philadelphia Eagles","PIT":"Pittsburgh Steelers","SEA":"Seattle Seahawks",
"SF":"San Francisco 49ers","TB":"Tampa Bay Buccaneers","TEN":"Tennessee Titans","WAS":"Washington Commanders"}
# Home time zone: hours relative to US Eastern (ARI = Mountain Standard in winter, same as MT now).
TZ = {t:0 for t in NAMES}
TZ.update({k:-1 for k in ["CHI","DAL","GB","HOU","KC","MIN","NO","TEN"]})
TZ.update({k:-2 for k in ["DEN","ARI"]})
TZ.update({k:-3 for k in ["LA","LAC","LV","SEA","SF"]})
ROOF = {"dome":"Indoors (dome)","closed":"Indoors (roof closed)","outdoors":"Outdoors",
        "open":"Outdoors (roof open)","":"Retractable roof — open or closed is decided on game day"}

def be(odds):
    o = float(odds)
    return round(100*abs(o)/(abs(o)+100),1) if o < 0 else round(100*100/(o+100),1)
def fmt(o):
    o = int(float(o)); return f"+{o}" if o > 0 else str(o)

games = [g for g in csv.DictReader(open("data/nflverse/games.csv"))
         if g["season"] == season and g["game_type"] == "REG"]
played = [g for g in games if g["home_score"] != "" and g["away_score"] != ""]
upcoming = sorted([g for g in games if int(g["week"]) == week and g["gameday"] >= first_day and g["home_score"] == ""],
                  key=lambda g:(g["gameday"], g["gametime"]))

def team_games(t):
    out = []
    for g in sorted(played, key=lambda g:(g["gameday"], g["gametime"])):
        if t not in (g["home_team"], g["away_team"]): continue
        home = g["home_team"] == t
        pf, pa = (int(g["home_score"]), int(g["away_score"])) if home else (int(g["away_score"]), int(g["home_score"]))
        sp = float(g["spread_line"]) if g["spread_line"] else None  # + = home favored by that many
        ats = None
        if sp is not None:
            cover_margin = (pf - pa) - (sp if home else -sp)  # team margin minus what it "needed"
            ats = "W" if cover_margin > 0 else ("L" if cover_margin < 0 else "P")
        out.append(dict(week=int(g["week"]), date=g["gameday"], opp=g["away_team"] if home else g["home_team"],
            home=home, pf=pf, pa=pa, ats=ats,
            qb=g["home_qb_name"] if home else g["away_qb_name"]))
    return out

def rec(lst, key):
    w = sum(1 for x in lst if key(x) == "W"); l = sum(1 for x in lst if key(x) == "L"); t = sum(1 for x in lst if key(x) in ("T","P"))
    return f"{w}-{l}" + (f"-{t}" if t else "")

inj = [r for r in csv.DictReader(open(inj_path)) if r["season"] == season and r["game_type"] == "REG" and int(r["week"]) == week]

def injuries(t):
    rows = []
    for r in inj:
        if r["team"] != t: continue
        st = r["report_status"]
        if st in ("Out","Doubtful","Questionable") or r["practice_status"].startswith("Did Not"):
            rows.append(dict(name=r["full_name"], position=r["position"], game_status=st or "not set yet",
                             injury=r["report_primary_injury"] or r["practice_primary_injury"],
                             practice=r["practice_status"]))
    order = {"Out":0,"Doubtful":1,"Questionable":2,"not set yet":3}
    return sorted(rows, key=lambda x:(order.get(x["game_status"],4), x["position"]))

def side(g, t, home):
    tg = team_games(t)
    l5 = tg[-5:]
    ppg = lambda L,k: round(sum(x[k] for x in L)/len(L),1) if L else None
    qbs = collections.Counter(x["qb"] for x in tg if x["qb"])
    usual = qbs.most_common(1)[0][0] if qbs else None
    this_qb = g["home_qb_name"] if home else g["away_qb_name"]
    rest = int(g["home_rest"] if home else g["away_rest"])
    opp = g["away_team"] if home else g["home_team"]
    tz_shift = 0 if home else TZ[g["home_team"]] - TZ[t]
    return dict(team=t, team_name=NAMES[t], home=home,
        record=rec(tg, lambda x:"W" if x["pf"]>x["pa"] else ("L" if x["pf"]<x["pa"] else "T")),
        ats_record=rec(tg, lambda x:x["ats"]),
        last5=[dict(week=x["week"], opponent=NAMES[x["opp"]], home=x["home"],
                    result="W" if x["pf"]>x["pa"] else ("L" if x["pf"]<x["pa"] else "T"),
                    score=f'{x["pf"]}-{x["pa"]}', margin=x["pf"]-x["pa"], ats=x["ats"]) for x in l5],
        points_for_pg=dict(season=ppg(tg,"pf"), last5=ppg(l5,"pf")),
        points_against_pg=dict(season=ppg(tg,"pa"), last5=ppg(l5,"pa")),
        qb=dict(expected_starter_nflverse=this_qb, usual_starter=usual,
                starts_this_season=qbs.get(this_qb,0), is_usual=this_qb==usual,
                all_starters={k:v for k,v in qbs.items()}),
        rest_days=rest, time_zones_crossed=abs(tz_shift),
        travel_note=("Home game — no travel" if home else
                     ("Same time zone" if tz_shift==0 else f"Travels {abs(tz_shift)} time zone{'s' if abs(tz_shift)>1 else ''} {'west' if tz_shift<0 else 'east'}")),
        injuries_nflverse=injuries(t))

out = []
for g in upcoming:
    sp = float(g["spread_line"]); h, a = g["home_team"], g["away_team"]
    fav = h if sp > 0 else a
    lines = dict(source="Consensus closing-style line from nflverse games.csv — NOT BetMGM; prices can differ by sportsbook",
        favorite=NAMES[fav], spread_points=abs(sp),
        spread_text=f"{NAMES[fav]} -{abs(sp):g} (must win by more than {abs(sp):g})",
        away_spread_price=fmt(g["away_spread_odds"]), away_spread_breakeven_pct=be(g["away_spread_odds"]),
        home_spread_price=fmt(g["home_spread_odds"]), home_spread_breakeven_pct=be(g["home_spread_odds"]),
        total=float(g["total_line"]), over_price=fmt(g["over_odds"]), over_breakeven_pct=be(g["over_odds"]),
        under_price=fmt(g["under_odds"]), under_breakeven_pct=be(g["under_odds"]),
        away_moneyline=fmt(g["away_moneyline"]), away_ml_breakeven_pct=be(g["away_moneyline"]),
        home_moneyline=fmt(g["home_moneyline"]), home_ml_breakeven_pct=be(g["home_moneyline"]))
    out.append(dict(game_id=g["game_id"], day=g["weekday"], date=g["gameday"], kickoff_et=g["gametime"],
        away=side(g, a, False), home=side(g, h, True),
        stadium=g["stadium"], roof=ROOF.get(g["roof"], g["roof"]),
        divisional_game=g["div_game"] == "1", lines=lines))
json.dump(dict(season=int(season), week=week, games=out), open(f"data/research/week{week}-teams.base.json","w"), indent=1)
print(len(out), "games")

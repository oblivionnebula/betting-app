"""Builds app/samples/app-data.json for the Games, Results and Backtest screens.
Free sources only: nflverse games.csv, data/stadiums.json, saved graded picks and backtest results.
Usage: python3 scripts/build_app_data.py [YYYY-MM-DD as-of date, default today]"""
import csv, json, sys, datetime
asof = sys.argv[1] if len(sys.argv) > 1 else datetime.date.today().isoformat()
TEAMS = {"ARI":"Arizona Cardinals","ATL":"Atlanta Falcons","BAL":"Baltimore Ravens","BUF":"Buffalo Bills","CAR":"Carolina Panthers","CHI":"Chicago Bears","CIN":"Cincinnati Bengals","CLE":"Cleveland Browns","DAL":"Dallas Cowboys","DEN":"Denver Broncos","DET":"Detroit Lions","GB":"Green Bay Packers","HOU":"Houston Texans","IND":"Indianapolis Colts","JAX":"Jacksonville Jaguars","KC":"Kansas City Chiefs","LV":"Las Vegas Raiders","LAC":"Los Angeles Chargers","LA":"Los Angeles Rams","MIA":"Miami Dolphins","MIN":"Minnesota Vikings","NE":"New England Patriots","NO":"New Orleans Saints","NYG":"New York Giants","NYJ":"New York Jets","PHI":"Philadelphia Eagles","PIT":"Pittsburgh Steelers","SF":"San Francisco 49ers","SEA":"Seattle Seahawks","TB":"Tampa Bay Buccaneers","TEN":"Tennessee Titans","WAS":"Washington Commanders"}
stad = json.load(open('data/stadiums.json'))

def num(x):
    try: return float(x)
    except (TypeError, ValueError): return None

def intnum(x):
    v = num(x); return int(v) if v is not None else None

rows = [r for r in csv.DictReader(open('data/nflverse/games.csv')) if r['season'] == '2026']

def kickoff_utc(r):
    # nflverse gametime is US Eastern local time
    d = datetime.datetime.strptime(r['gameday'] + ' ' + (r['gametime'] or '13:00'), '%Y-%m-%d %H:%M')
    off = -4 if datetime.date(2026, 3, 8) <= d.date() < datetime.date(2026, 11, 1) else -5
    return (d - datetime.timedelta(hours=off)).strftime('%Y-%m-%dT%H:%M:00Z')

def game(r):
    h, a = r['home_team'], r['away_team']; s = stad.get(h, {})
    g = dict(id=r['game_id'], week=int(r['week']), date=r['gameday'], kickoff=kickoff_utc(r),
             away=a, home=h, awayName=TEAMS.get(a, a), homeName=TEAMS.get(h, h),
             stadium=r['stadium'] or s.get('name'), lat=s.get('lat'), lon=s.get('lon'),
             roof=r['roof'] or 'unknown', neutral=r['location'] == 'Neutral', divisional=r['div_game'] == '1',
             awayQB=r['away_qb_name'] or None, homeQB=r['home_qb_name'] or None,
             spread=num(r['spread_line']), awaySpreadOdds=intnum(r['away_spread_odds']), homeSpreadOdds=intnum(r['home_spread_odds']),
             total=num(r['total_line']), overOdds=intnum(r['over_odds']), underOdds=intnum(r['under_odds']),
             awayML=intnum(r['away_moneyline']), homeML=intnum(r['home_moneyline']))
    if r['result'] != '':
        g['final'] = dict(away=intnum(r['away_score']), home=intnum(r['home_score']))
    return g

end = (datetime.date.fromisoformat(asof) + datetime.timedelta(days=14)).isoformat()
upcoming = [game(r) for r in rows if asof <= r['gameday'] <= end and r['result'] == '']
lastweek = sorted([game(r) for r in rows if r['result'] != ''], key=lambda g: g['kickoff'])[-17:]

graded = json.load(open('data/snapshots/2026_12_DEN_PIT-graded-receiving.json'))
forward = [dict(player=p['player'], team=p['team'], side=p['side'], line=p['line'], odds=p.get('odds'), grade=p['grade'], score=p.get('score'),
                why=p['why'], watch=p['watch'], game='Denver Broncos @ Pittsburgh Steelers', market='Receiving yards', status='waiting')
           for p in graded['picks'] if p['grade'] != 'PASS']
lookback = [
    dict(player='Matthew Golden', team='Green Bay Packers', game='Packers @ Rams (Wed)', side='OVER', line=74.5, odds=-115, grade='B', score=79, actual=39, result='Lost', note='Targets were up, but he caught only 39 yards.'),
    dict(player='Amon-Ra St. Brown', team='Detroit Lions', game='Bears @ Lions (Thu)', side='UNDER', line=86.5, odds=-115, grade='C', score=68, actual=146, result='Lost', note='The game became a 39–35 shootout. The line did move our way (86.5 → 82.5).'),
    dict(player='Josh Downs', team='Kansas City Chiefs', game='Chiefs @ Bills (Thu)', side='UNDER', line=40.5, odds=-122, grade='C', score=66, actual=13, result='Won', note='His targets were dropping, and the line moved our way too (40.5 → 35.5).'),
    dict(player='Khalil Shakir', team='Buffalo Bills', game='Chiefs @ Bills (Thu)', side='OVER', line=39.5, odds=-113, grade='B', score=80, actual=33, result='Lost', note='Rain and wind in Buffalo. Our weather data was missing, which is why weather is now automatic.')]
backtests = [
    dict(name='Last-5 hot streak (receiving yards)', what="Bet the Over when a receiver beat today's line in 3 of his last 5 games.", bets=18, won=9, lost=9, needed=53.5, verdict='No edge', detail='A coin flip. The sportsbook already raises the line after a hot streak.'),
    dict(name='Median Gap v2 (32 top receivers)', what='Bet when his typical game (median of last 8) is 15%+ away from the opening line.', bets=99, won=50, lost=49, needed=53.5, verdict='No edge', detail='50.5%. But the line moved our way 46 times vs 27, a real signal, just not enough yet.'),
    dict(name='Median Gap v3 (+ targets, game situation, weather)', what='v2 plus: targets not falling, team not a big favorite, no bad weather.', bets=40, won=21, lost=19, needed=53.5, verdict='Promising, not proven', detail='52.5% and the line moved our way 2 to 1. Needs 100+ more bets.'),
    dict(name='Game-line model v1: spread', what='Our own team-strength number vs the spread, 2023–2026.', bets=354, won=169, lost=185, needed=52.4, verdict='No edge', detail='When our simple model disagreed with the line, the line was usually right.'),
    dict(name='Game-line model v1: total', what='Projected points vs the over/under, 2023–2026.', bets=241, won=103, lost=138, needed=52.4, verdict='No edge', detail='The worst result: sportsbooks price scoring very well.'),
    dict(name='Game-line model v1: moneyline', what="Our win chance vs the sportsbook's win chance, 2023–2026.", bets=508, won=239, lost=269, needed=None, verdict='No edge', detail='Lost money overall (−4.7%).'),
    dict(name='League baseline: every WR receiving Over', what='All receiving-yard Overs for wide receivers since 2023 (6,232 bets).', bets=6232, won=3056, lost=3176, needed=53.4, verdict='Loses', detail='Blindly betting Overs wins 49.0%, below what the price needs.')]
out = dict(asof=asof, source='nflverse (free, open data). Consensus lines, not BetMGM.', upcoming=upcoming, lastweek=lastweek,
           results=dict(forward=forward, lookback=lookback, gamelines_lastweek=dict(spread='3–5', total='3–4', moneyline='4–5', pnl=-498)),
           backtests=backtests)
json.dump(out, open('app/samples/app-data.json', 'w'), indent=1)
print('upcoming', len(upcoming), '| last week', len(lastweek), '| forward picks', len(forward))

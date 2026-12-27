"""Builds app/samples/app-data.json for the Games, Props (real), Results and Backtest screens.
Free sources only: nflverse games.csv, data/stadiums.json, saved graded picks, saved prop snapshot and backtest results.
Usage: python3 scripts/build_app_data.py [YYYY-MM-DD as-of date, default today]
A date before today rebuilds that day as it stood at its start (scores from that day on ignored; scripts/asof_data.py)."""
import csv, json, sys, datetime
asof = sys.argv[1] if len(sys.argv) > 1 else datetime.date.today().isoformat()
TEAMS = {"ARI":"Arizona Cardinals","ATL":"Atlanta Falcons","BAL":"Baltimore Ravens","BUF":"Buffalo Bills","CAR":"Carolina Panthers","CHI":"Chicago Bears","CIN":"Cincinnati Bengals","CLE":"Cleveland Browns","DAL":"Dallas Cowboys","DEN":"Denver Broncos","DET":"Detroit Lions","GB":"Green Bay Packers","HOU":"Houston Texans","IND":"Indianapolis Colts","JAX":"Jacksonville Jaguars","KC":"Kansas City Chiefs","LV":"Las Vegas Raiders","LAC":"Los Angeles Chargers","LA":"Los Angeles Rams","MIA":"Miami Dolphins","MIN":"Minnesota Vikings","NE":"New England Patriots","NO":"New Orleans Saints","NYG":"New York Giants","NYJ":"New York Jets","PHI":"Philadelphia Eagles","PIT":"Pittsburgh Steelers","SF":"San Francisco 49ers","SEA":"Seattle Seahawks","TB":"Tampa Bay Buccaneers","TEN":"Tennessee Titans","WAS":"Washington Commanders"}
stad = json.load(open('data/stadiums.json'))

def num(x):
    try: return float(x)
    except (TypeError, ValueError): return None

def intnum(x):
    v = num(x); return int(v) if v is not None else None

# A past as-of date (S3c) is rebuilt from the data as it stood at the start of that day: scores from that day on are
# cut and model v1 is rerun on that copy (scripts/asof_data.py). Today or later = the normal refresh, unchanged.
# S3d: games on/after that day also get the lines, prices, listed QBs, roof and weather saved that day, where the
# repo has a saved copy (asof_data.known_rows); otherwise those stay the latest ones and a note is printed.
from asof_data import is_past
GAMES, GL_ROWS, past, tmpdir = 'data/nflverse/games.csv', None, is_past(asof), None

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
# Practice picks from the pre-registered game-line model v1 (backtests/game_lines_v1.py, run first). Unproven: shown with its test record.
SAVED_GL = {r['game']: r for r in json.load(open('backtests/game_lines_v1_rows.json'))}
def add_leans(g):
    r = GL.get(g['id'])
    if r:
        g['leans'] = dict(projMargin=r['proj_margin'], projTotal=r.get('proj_total'), modelHomeWin=r.get('model_home_win'), marketHomeWin=r.get('market_home_win'),
                          qbChange=r['qb_change'], fewGames=r['few_games'],
                          spread=dict(side=r.get('spread_pick'), score=r.get('spread_score'), edge=r.get('spread_edge')),
                          total=dict(side=r.get('total_pick'), score=r.get('total_score'), edge=r.get('total_edge')),
                          ml=dict(side=r.get('ml_pick'), score=r.get('ml_score')))
    return g
try:   # the past-date temp folder is removed even if a step below fails
    if past:
        import tempfile
        from asof_data import rebuild_inputs, known_rows
        tmpdir = tempfile.TemporaryDirectory()
        known = known_rows(asof)
        if known is None: print('note: no saved games.csv known on', asof, '- lines, QBs, roof and weather are the latest ones')
        GAMES, GL_ROWS = rebuild_inputs(asof, tmpdir.name, known=known)
    rows = [r for r in csv.DictReader(open(GAMES)) if r['season'] == '2026']
    GL = {r['game']: r for r in GL_ROWS} if past else SAVED_GL
    # In kickoff order: games.csv keeps its old row order when a game is moved to another day. Same kickoff = file order.
    upcoming = sorted([add_leans(game(r)) for r in rows if asof <= r['gameday'] <= end and r['result'] == ''], key=lambda g: g['kickoff'])
    # "Why this pick" bullets in football words (Nebula, 2026-11-29), from this season's scores and model v1's own inputs.
    from pick_reasons import add_reasons, records_through, load as load_games
    add_reasons(upcoming, TEAMS, path=GAMES, gl_rows=GL, as_of=asof)
    # G1: the "How they're doing" panel's date line: the last day with a final 2026 regular-season game, up to asof.
    records_thru = records_through(load_games(GAMES), asof)
    # T3a: player cards (last 5, season, saved BetMGM lines) for teams playing in the next 14 days (scripts/player_cards.py).
    import player_cards
    players, players_thru = player_cards.build('data/nflverse/stats_player_week_2026.csv.gz', GAMES, 'data/snapshots/2026-11-27-DEN_PIT-props.json',
                                               asof, {t for g in upcoming for t in (g['away'], g['home'])})
finally:
    if tmpdir: tmpdir.cleanup()
# The last 17 finals, or more when needed so the last full week is never cut short (T33).
from recent_finals import last_full_week, recent_finals
lastweek = recent_finals(sorted([game(r) for r in rows if r['result'] != ''], key=lambda g: g['kickoff']), rows)

graded = json.load(open('data/snapshots/2026_12_DEN_PIT-graded-receiving.json'))
forward = [dict(player=p['player'], team=p['team'], side=p['side'], line=p['line'], odds=p.get('odds'), grade=p['grade'], score=p.get('score'),
                why=p['why'], watch=p['watch'], game='Denver Broncos @ Pittsburgh Steelers', market='Receiving yards')
           for p in graded['picks'] if p['grade'] != 'PASS']
# T14: results from scripts/grade_forward_props.py; a pick without one is 'waiting'. Only a waiting pick's weather line points to the live forecast.
from forward_results import load_grades, merge, record_line, summary, weather_line
props_game_over = any(r['game_id'] == graded['game'] and r['result'] != '' for r in rows)
grades = load_grades('data/results/2026_12_DEN_PIT-receiving-grades.json', asof)
forward = merge(forward, grades)
for p in forward:
    if p['status'] == 'waiting':
        p['watch'] = [weather_line(w, props_game_over) for w in p['watch']]
# Learn > Props: a few easy real props from the saved snapshot (BetMGM rows only). Grade/why/watch only where
# the grader scored that exact prop (it only grades receiving yards); everything else is a learning example.
REAL_PROPS = [('Bo Nix', 'player_pass_yds'), ('Jonah Coleman', 'player_rush_yds'), ('Jaylen Waddle', 'player_reception_yds'),
              ('Darnell Washington', 'player_reception_yds'), ('Courtland Sutton', 'player_receptions'), ('DK Metcalf', 'player_anytime_td')]
snap = json.load(open('data/snapshots/2026-11-27-DEN_PIT-props.json'))
# Each player's team (latest week he played), from the free nflverse weekly stats, for his team-color avatar.
import gzip
player_team = {}
for r in sorted(csv.DictReader(gzip.open('data/nflverse/stats_player_week_2026.csv.gz', 'rt')), key=lambda r: int(r['week'] or 0)):
    player_team[r['player_id']] = r['team']
def real_prop(name, market):
    r = next(p for p in snap['props'] if p['player_name'] == name and p['market'] == market and p['bookmaker'] == 'betmgm')
    g = next((p for p in graded['picks'] if market == 'player_reception_yds' and p['player'] == name and p['line'] == r['line'] and p['grade'] != 'PASS'), None)
    out = dict(player=name, team=player_team.get(r['gsis_id'], ''), market=market, line=r['line'], over=r['over_odds'], under=r['under_odds'], book='BetMGM', captured=r['captured_at'])
    if g:
        out['graded'] = dict(side=g['side'], grade=g['grade'], score=g.get('score'), why=g['why'], tested=record_line(g.get('tested_record')),
                             watch=[weather_line(w, props_game_over) for w in g['watch']])
    return out
props_cards = [real_prop(n, m) for n, m in REAL_PROPS]
real_props = dict(game='Broncos @ Steelers', day='Fri Nov 27', kickoff=snap['props'][0]['scheduled_start'],
                  captured=max(p['captured'] for p in props_cards), props=props_cards)
lookback = [
    dict(player='Matthew Golden', team='Green Bay Packers', game='Packers @ Rams (Wed)', side='OVER', line=74.5, odds=-115, grade='B', score=79, actual=39, result='Lost', note='Targets were up, but he caught only 39 yards.'),
    dict(player='Amon-Ra St. Brown', team='Detroit Lions', game='Bears @ Lions (Thu)', side='UNDER', line=86.5, odds=-115, grade='C', score=68, actual=146, result='Lost', note='The game became a 39–35 shootout. The line did move our way (86.5 → 82.5).'),
    dict(player='Josh Downs', team='Kansas City Chiefs', game='Chiefs @ Bills (Thu)', side='UNDER', line=40.5, odds=-122, grade='C', score=66, actual=13, result='Won', note='His targets were dropping, and the line moved our way too (40.5 → 35.5).'),
    dict(player='Khalil Shakir', team='Buffalo Bills', game='Chiefs @ Bills (Thu)', side='OVER', line=39.5, odds=-113, grade='B', score=80, actual=33, result='Lost', note='Rain and wind in Buffalo. Our weather data was missing, which is why weather is now automatic.')]
backtests = [
    dict(name='Last-5 hot streak (receiving yards)', what="Bet the Over when a receiver beat today's line in 3 of his last 5 games.", bets=18, won=9, lost=9, needed=53.5, verdict='No edge', detail='A coin flip. The sportsbook already raises the line after a hot streak.'),
    dict(name='Median Gap v2 (32 top receivers)', what='Bet when his typical game (median of last 8) is 15%+ away from the opening line.', bets=99, won=50, lost=49, needed=53.5, verdict='No edge', detail="50.5%. The line moved our way 46 times vs 27. That's a good sign for the price, not proof, and the bets still lost money."),
    dict(name='Median Gap v3 (+ targets, game situation, weather)', what='v2 plus: targets not falling, team not a big favorite, no known bad weather (we had no weather data for these 40 bets).', bets=40, won=21, lost=19, needed=53.5, verdict='Promising, not proven', detail="52.5%, and the line moved our way 19 times vs 9. But all 40 bets were also in v2's test, so none are new. Needs 200 new bets."),
    dict(name='Game-line model v1: spread', what='Our own team-strength number vs the spread, 2023–2026.', bets=354, won=169, lost=185, needed=52.4, verdict='No edge', detail='When our simple model disagreed with the line, the line was usually right.'),
    dict(name='Game-line model v1: total', what='Projected points vs the over/under, 2023–2026.', bets=241, won=103, lost=138, needed=52.4, verdict='No edge', detail='The worst result: sportsbooks price scoring very well.'),
    dict(name='Game-line model v1: moneyline', what="Our win chance vs the sportsbook's win chance, 2023–2026.", bets=508, won=239, lost=269, needed=None, verdict='No edge', detail='Lost money overall (−4.7%).'),
    dict(name='League baseline: every WR receiving Over', what='All receiving-yard Overs for wide receivers since 2023 (6,232 bets).', bets=6232, won=3056, lost=3176, needed=53.4, verdict='Loses', detail='Blindly betting Overs wins 49.0%, below what the price needs.')]
# Owner-only Lab tab: the game-line model by season (same counting as backtests/game_lines_v1.py: grade 60+, before 2026 week 11).
# Always the saved v1 rows: the pre-registered backtest result, also on a past-date rebuild.
def season_rows(kind):
    outrows = []
    hist = [x for x in SAVED_GL.values() if not (x['season'] == 2026 and x['week'] >= 11)]
    for season in (2023, 2024, 2025, 2026, 'All'):
        b = [x for x in hist if (season == 'All' or x['season'] == season) and x.get(kind + '_result') and x.get(kind + '_score', 0) >= 60]
        w = sum(x[kind + '_result'] == 'WON' for x in b); l = sum(x[kind + '_result'] == 'LOST' for x in b)
        pnl = sum(x[kind + '_pnl'] for x in b)
        outrows.append(dict(season=season, won=w, lost=l, pushes=len(b) - w - l, pnl=round(pnl), roi=round(pnl / (100 * len(b)) * 100, 1) if b else 0))
    return outrows
# Results tab "Game lines" card (W2k): computed, never hand-typed. The most recent 2026 week whose games are all
# final and that has graded model picks, counted like the Lab (model v1 rows, grade 60+). Carries its week so the
# app never calls a stale week "last week" (scripts/gamelines_week.py).
from gamelines_week import gamelines_week
lab = dict(goal=dict(pct=55, bets=200, text='55%+ over 200+ bets the rule has never seen'),
           # unseen (T35): bets on games the rule had never seen. 0: all 40 v3 bets are also v2 bets, with results known before v3 was written.
           best=dict(name='Median Gap v3 (receiving yards)', pct=52.5, bets=40, won=21, lost=19, unseen=0),
           gamelines=dict(spread=season_rows('spread'), total=season_rows('total'), ml=season_rows('ml')),
           next=['Full-season team-strength model using play-by-play efficiency (EPA), tested on seasons it never saw (board task T17).',
                 'Add injuries and starting-QB news before the line moves (free nflverse injury data).',
                 "Track line movement: do we beat the closing line? In v3's old games the line moved our way 19 times and against us 9, but those bets were already in v2's test. A hint to check on new bets, not proof.",
                 'Save v3 picks before kickoff until there are 200 new bets. Needs new player-prop prices.'])
out = dict(asof=asof, recordsThrough=records_thru, source='nflverse (free, open data). Consensus lines, not BetMGM.', upcoming=upcoming, lastweek=lastweek, lastFullWeek=last_full_week(rows),
           results=dict(forward=forward, forwardSummary=summary(forward, grades['stake'] if grades else 100), lookback=lookback, gamelines_lastweek=gamelines_week(rows, list(GL.values()))),
           backtests=backtests, lab=lab, realProps=real_props)
# "Most likely" picks (Nebula, 2026-11-29): how often the moneyline favorite won, by its price (scripts/most_likely.py).
from most_likely import buckets as most_likely_buckets
out['mostLikely'] = most_likely_buckets()
out['players'], out['playersThrough'] = players, players_thru
json.dump(out, open('app/samples/app-data.json', 'w'), indent=1)
print('upcoming', len(upcoming), '| last week', len(lastweek), '| forward picks', len(forward), '(%d waiting)' % sum(p['status'] == 'waiting' for p in forward), '| real props', len(props_cards), '| players', len(players))

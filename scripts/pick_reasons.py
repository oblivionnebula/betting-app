"""Why this pick" in football words (Nebula, 2026-11-29). Free nflverse games.csv only, 0 credits.
Every bullet is computed from this season's final scores (2026 regular season to date) or from the
game-line model v1's own inputs (backtests/game_lines_v1.py). Nothing is invented: no injuries, no news.
Each bullet is 14 words or fewer. A bullet that points against the pick starts with "Watch out:".
Used by scripts/build_app_data.py: why(game, ...) -> {likely, spread, total, ml, last5} on each upcoming game,
and form(game, ...) -> the "How they're doing" panel (G1: record, division place, points, last 5, last meetings)."""
import csv, statistics as st
from decimal import Decimal, ROUND_HALF_UP
from fractions import Fraction

SEASON = 2026
WATCH = 'Watch out: '


def num(x):
    try: return float(x)
    except (TypeError, ValueError): return None


def nick(name):
    return str(name or '').split()[-1] if name else ''


def rnd(x, places=0):
    """Rounds halves up (31.25 -> 31.3, 12.5 -> 13), like the app's JavaScript and like people read numbers.
    Python's round() and '%.1f' round halves to even (31.25 -> 31.2, 12.5 -> 12)."""
    return float(Decimal(x).quantize(Decimal(1).scaleb(-places), rounding=ROUND_HALF_UP))


def one(x):
    return '%.1f' % rnd(x, 1)


def signed(x):
    """+7.2 / −1.3 (true minus sign, like the app)."""
    return ('+' if rnd(x, 1) >= 0 else '−') + one(abs(x))


def load(path='data/nflverse/games.csv'):
    return list(csv.DictReader(open(path)))


# ---- This season's results, per team ----
def as_of_day(as_of):
    """'YYYY-MM-DD' for an as-of date given as a string, date or datetime ('2026-11-29T18:00' -> '2026-11-29'); None for None or ''."""
    if as_of is None or as_of == '': return None
    return (as_of.isoformat() if hasattr(as_of, 'isoformat') else str(as_of))[:10]


def team_games(rows, season=SEASON, as_of=None):
    """{team: [dict(opp, home, neutral, pf, pa, date, week)]} for completed regular-season games, oldest first.
    neutral = played at a neutral site (London etc.): then 'home' only says which side nflverse listed first.
    as_of = 'YYYY-MM-DD': only games played before that day (gameday < as_of). A game on the as-of day is one
    we're picking (build_app_data.py lists it as upcoming), so it can't count yet, even if games.csv has its score
    by the time the data is rebuilt. None or '' = every final game in the file (the old behaviour)."""
    as_of = as_of_day(as_of)
    out = {}
    played = [r for r in rows if r['season'] == str(season) and r['game_type'] == 'REG' and r['result'] != ''
              and (as_of is None or r['gameday'] < as_of)]
    for r in sorted(played, key=lambda r: (r['gameday'], r['game_id'])):
        hs, as_ = int(num(r['home_score'])), int(num(r['away_score']))
        nt, wk = r.get('location') == 'Neutral', int(num(r.get('week')) or 0)
        out.setdefault(r['home_team'], []).append(dict(opp=r['away_team'], home=True, neutral=nt, pf=hs, pa=as_, date=r['gameday'], week=wk))
        out.setdefault(r['away_team'], []).append(dict(opp=r['home_team'], home=False, neutral=nt, pf=as_, pa=hs, date=r['gameday'], week=wk))
    return out


def res(x):
    return 'W' if x['pf'] > x['pa'] else 'L' if x['pf'] < x['pa'] else 'T'


def record(gs):
    w = sum(res(x) == 'W' for x in gs); l = sum(res(x) == 'L' for x in gs); t = len(gs) - w - l
    return w, l, t


def rec_text(gs):
    w, l, t = record(gs)
    return '%d–%d' % (w, l) + ('–%d' % t if t else '')


def win_pct(gs):
    w, l, t = record(gs)
    return (w + 0.5 * t) / len(gs) if gs else 0.0


def stats(gs):
    """Season numbers for one team: record, last 5, points per game, streak.
    home / away leave out neutral-site games (those are in 'neutral'), so "1–4 at home" means real home games."""
    n = len(gs)
    last5 = gs[-5:]
    streak = 0
    for x in reversed(gs):
        if res(x) != res(gs[-1]): break
        streak += 1
    return dict(games=n, record=rec_text(gs), pct=win_pct(gs), last5wins=sum(res(x) == 'W' for x in last5), last5n=len(last5),
                pf=sum(x['pf'] for x in gs) / n if n else 0.0, pa=sum(x['pa'] for x in gs) / n if n else 0.0,
                streak=streak, streakRes=res(gs[-1]) if gs else None,
                home=[x for x in gs if x['home'] and not x.get('neutral')], away=[x for x in gs if not x['home'] and not x.get('neutral')],
                neutral=[x for x in gs if x.get('neutral')])


def last5_text(gs, names):
    """Newest first: 'W 27–20 vs Bengals', 'W 35–10 vs Patriots (neutral site)'."""
    return ['%s %d–%d %s %s%s' % (res(x), x['pf'], x['pa'], 'vs' if x['home'] or x.get('neutral') else 'at', nick(names.get(x['opp'], x['opp'])),
                                  ' (neutral site)' if x.get('neutral') else '') for x in reversed(gs[-5:])]


# ---- "How they're doing" panel (G1, Nebula 2026-12-06) ----
# League structure (not stats): 8 divisions of 4 teams, current team codes.
DIVISIONS = {
    'AFC East': ['BUF', 'MIA', 'NE', 'NYJ'], 'AFC North': ['BAL', 'CIN', 'CLE', 'PIT'],
    'AFC South': ['HOU', 'IND', 'JAX', 'TEN'], 'AFC West': ['DEN', 'KC', 'LAC', 'LV'],
    'NFC East': ['DAL', 'NYG', 'PHI', 'WAS'], 'NFC North': ['CHI', 'DET', 'GB', 'MIN'],
    'NFC South': ['ATL', 'CAR', 'NO', 'TB'], 'NFC West': ['ARI', 'LA', 'SEA', 'SF']}
# Old codes in games.csv for teams that moved: same team, today's code.
ALIASES = {'OAK': 'LV', 'SD': 'LAC', 'STL': 'LA'}
# The place in each team's name, by the code used that day ("in Oakland" for a 2015 Raiders home game).
CITY = {'ARI': 'Arizona', 'ATL': 'Atlanta', 'BAL': 'Baltimore', 'BUF': 'Buffalo', 'CAR': 'Carolina', 'CHI': 'Chicago',
        'CIN': 'Cincinnati', 'CLE': 'Cleveland', 'DAL': 'Dallas', 'DEN': 'Denver', 'DET': 'Detroit', 'GB': 'Green Bay',
        'HOU': 'Houston', 'IND': 'Indianapolis', 'JAX': 'Jacksonville', 'KC': 'Kansas City', 'LV': 'Las Vegas',
        'LAC': 'Los Angeles', 'LA': 'Los Angeles', 'MIA': 'Miami', 'MIN': 'Minnesota', 'NE': 'New England',
        'NO': 'New Orleans', 'NYG': 'New York', 'NYJ': 'New York', 'PHI': 'Philadelphia', 'PIT': 'Pittsburgh',
        'SF': 'San Francisco', 'SEA': 'Seattle', 'TB': 'Tampa Bay', 'TEN': 'Tennessee', 'WAS': 'Washington',
        'OAK': 'Oakland', 'SD': 'San Diego', 'STL': 'St. Louis'}


def code(c):
    return ALIASES.get(c, c)


def exact_pct(gs):
    """Win % as an exact fraction (wins + ½ ties) ÷ games, so equal records compare equal."""
    w, l, t = record(gs)
    return Fraction(2 * w + t, 2 * len(gs)) if gs else Fraction(0)


def division_place(team, TG):
    """{name, place, tied, of}: place by win % only; equal win % = same place, marked tied (1, 2, 2, 4)."""
    name = next((d for d, ts in DIVISIONS.items() if team in ts), None)
    if not name: return None
    pct = {t: exact_pct(TG.get(t, [])) for t in DIVISIONS[name]}
    mine = pct[team]
    return dict(name=name, place=1 + sum(p > mine for p in pct.values()), tied=sum(p == mine for p in pct.values()) > 1, of=len(pct))


def team_form(team, TG, S, names):
    """One team's column (T), or None with no final games yet this season."""
    gs = TG.get(team) or []
    if not gs: return None
    w, l, t = record(gs)
    s = S.get(team) or stats(gs)
    return dict(record=rec_text(gs), w=w, l=l, t=t, games=len(gs),
                homeRec=rec_text(s['home']), awayRec=rec_text(s['away']), neutralRec=rec_text(s['neutral']) if s['neutral'] else None,
                div=division_place(team, TG), pf=rnd(s['pf'], 1), pa=rnd(s['pa'], 1),
                last5=[dict(res=res(x), pf=x['pf'], pa=x['pa'], opp=x['opp'], oppName=nick(names.get(x['opp'], x['opp'])),
                            where='neutral' if x.get('neutral') else 'vs' if x['home'] else 'at', date=x['date']) for x in reversed(gs[-5:])])


def meetings(a, h, rows, n=3, as_of=None):
    """The last n final games between the two teams (any season in games.csv, regular season and playoffs), newest first.
    Old codes (OAK, SD, STL) count as today's team; 'city' is the home team's place that day.
    as_of: only games before that day (same rule as team_games). None or '' = every final game in the file."""
    as_of = as_of_day(as_of)
    pair = {code(a), code(h)}
    done = [r for r in rows if r['result'] != '' and {code(r['home_team']), code(r['away_team'])} == pair and len(pair) == 2
            and (as_of is None or r['gameday'] < as_of)]
    done.sort(key=lambda r: (r['gameday'], r['game_id']), reverse=True)
    return [dict(date=r['gameday'], season=int(r['season']), week=int(num(r['week']) or 0), playoff=r['game_type'] != 'REG',
                 away=code(r['away_team']), home=code(r['home_team']), awayScore=int(num(r['away_score'])), homeScore=int(num(r['home_score'])),
                 neutral=r.get('location') == 'Neutral', stadium=r.get('stadium') or None, city=CITY.get(r['home_team'], r['home_team']))
            for r in done[:n]]


def form(g, TG, S, rows, names, as_of=None):
    """The "How they're doing" panel for one upcoming game: both teams' season numbers and their last meetings."""
    return dict(away=team_form(g['away'], TG, S, names), home=team_form(g['home'], TG, S, names),
                meetings=meetings(g['away'], g['home'], rows, as_of=as_of))


def records_through(rows, asof, season=SEASON):
    """The "Records through …" date: the newest gameday team_games(rows, as_of=asof) counts, i.e. the latest final
    regular-season game played before asof (same < rule, so the date describes exactly the games counted). None if none."""
    asof = as_of_day(asof)
    days = [r['gameday'] for r in rows if r['season'] == str(season) and r['game_type'] == 'REG' and r['result'] != ''
            and (asof is None or r['gameday'] < asof)]
    return max(days) if days else None


# ---- Game-line model v1 inputs (same formulas as backtests/game_lines_v1.py; checked against its proj_margin) ----
def game_key(r):
    """The order model v1 replays games in (backtests/game_lines_v1.py): by day, then game id."""
    return (r['gameday'], r['game_id'])


def model_inputs(rows, as_of=None, before=None):
    """Team strength ratings for SEASON right now, and the QB-starter lists, replaying v1 exactly.
    as_of: only games before that day count (same rule as team_games). None or '' = every final game in the file.
    before: a game_key(row); only final games v1 replays before that game count. That is v1's own cutoff for
    the game, so the margin matches that game's model v1 row (add_reasons uses this). Anything else (a bare date
    string, a pair with None) raises TypeError instead of giving a wrong cutoff."""
    if before is not None and not (isinstance(before, (tuple, list)) and len(before) == 2 and all(isinstance(x, str) for x in before)):
        raise TypeError('model_inputs: before must be game_key(row), a (gameday, game_id) pair of strings, not %r' % (before,))
    as_of = as_of_day(as_of)
    G = [r for r in rows if r['game_type'] == 'REG' and int(r['season']) >= 2022 and (as_of is None or r['gameday'] < as_of)
         and (before is None or game_key(r) < tuple(before))]
    G.sort(key=game_key)
    final_rating, hist, qbs = {}, {}, {}
    for r in G:
        if r['result'] == '': continue
        s = int(r['season']); h, a = r['home_team'], r['away_team']; d = num(r['result'])
        hist.setdefault((s, h), []).append(d - 1.5)
        hist.setdefault((s, a), []).append(-d + 1.5)
        for t, key in ((h, 'home_qb_id'), (a, 'away_qb_id')):
            if r[key]: qbs.setdefault((s, t), []).append(r[key])
        for t in (h, a):
            L = hist[(s, t)]; final_rating[(s, t)] = (sum(L) + 3 * 0.5 * final_rating.get((s - 1, t), 0)) / (len(L) + 3)

    def rating(t, s=SEASON):
        L = hist.get((s, t), []); return (sum(L) + 3 * 0.5 * final_rating.get((s - 1, t), 0.0)) / (len(L) + 3)
    return rating, qbs


def margin_parts(r, rating, qbs):
    """The pieces of v1's projected home margin for one games.csv row."""
    h, a = r['home_team'], r['away_team']
    rest = ((num(r['home_rest']) or 7) - (num(r['away_rest']) or 7)) * 0.25
    rest = max(-1.5, min(1.5, rest))
    qb = {}
    for t, key, name in ((h, 'home_qb_id', 'home_qb_name'), (a, 'away_qb_id', 'away_qb_name')):
        L = qbs.get((SEASON, t), [])
        if L and r[key] and r[key] != st.mode(L): qb[t] = dict(name=r[name] or '', starts=L.count(r[key]), games=len(L))
    qbadj = (-3 if h in qb else 0) + (3 if a in qb else 0)
    return dict(home=rating(h), away=rating(a), field=1.5, rest=rest, qb=qb, total=rating(h) - rating(a) + 1.5 + rest + qbadj)


# ---- Football comparisons (side = the picked team, other = its opponent) ----
def football(me, op, S, home_side):
    """[(text, supports_pick)] comparing the picked team (me) with the other team (op)."""
    a, b = S[me['code']], S[op['code']]
    out = []
    if a['pct'] == b['pct']: out.append(('Both teams are %s this season.' % a['record'] if a['record'] == b['record'] else
                                         '%s are %s this season; %s are %s.' % (me['n'], a['record'], op['n'], b['record']), True))
    elif a['pct'] > b['pct']: out.append(('%s are %s this season; %s are %s.' % (me['n'], a['record'], op['n'], b['record']), True))
    else: out.append((WATCH + '%s have the better record, %s to %s.' % (op['n'], b['record'], a['record']), False))
    if min(a['last5n'], b['last5n']) < 3: pass  # too few games for a "last 5" line
    elif a['last5wins'] >= b['last5wins']:
        out.append(('%s won %d of their last %d; %s won %d of %d.' % (me['n'], a['last5wins'], a['last5n'], op['n'], b['last5wins'], b['last5n']), True))
    else:
        out.append((WATCH + '%s won %d of their last %d; %s won %d.' % (op['n'], b['last5wins'], b['last5n'], me['n'], a['last5wins']), False))
    if a['pf'] - a['pa'] >= b['pf'] - b['pa']:
        out.append(('%s score %s and allow %s a game; %s score %s, allow %s.' % (me['n'], one(a['pf']), one(a['pa']), op['n'], one(b['pf']), one(b['pa'])), True))
    else:
        out.append((WATCH + '%s score %s, allow %s a game; %s score %s, allow %s.' % (op['n'], one(b['pf']), one(b['pa']), me['n'], one(a['pf']), one(a['pa'])), False))
    venue = a['home'] if home_side else a['away']
    if venue:
        where = 'at home' if home_side else 'on the road'
        if win_pct(venue) >= 0.5: out.append(('%s are %s %s this season.' % (me['n'], rec_text(venue), where), True))
        else: out.append((WATCH + '%s are only %s %s this season.' % (me['n'], rec_text(venue), where), False))
    for t, s, mine in ((me, a, True), (op, b, False)):
        if s['streak'] >= 3 and s['streakRes'] in ('W', 'L'):
            good = (s['streakRes'] == 'W') == mine
            text = '%s have %s %d games in a row.' % (t['n'], 'won' if s['streakRes'] == 'W' else 'lost', s['streak'])
            out.append((text if good else WATCH + text, good))
    return out


def qb_line(qb, team_n, good, n=14):
    """Model v1 takes 3 points off a team whose listed starter isn't its most common starter this season.
    Says who loses the points and the real start count, e.g. 'Our model subtracts 3 points: Darnold started
    just 4 of 10 Seahawks games.' Full name if it fits in n words (with any Watch out), else last name, else without "just"."""
    words = [w for w in qb['name'].split() if w.rstrip('.') not in ('Jr', 'Sr', 'II', 'III', 'IV')]
    names = ([qb['name'], words[-1]] if words else ['their listed starter'])
    lead = ('Our' if good else 'our') + ' model subtracts 3 points: '
    tries = []
    for who in names:
        if qb['starts']: tries += [lead + '%s started just %d of %d %s games.' % (who, qb['starts'], qb['games'], team_n),
                                   lead + '%s started %d of %d %s games.' % (who, qb['starts'], qb['games'], team_n)]
        # Season-limited: the model counts only this season's starts (he may have started for them in earlier years).
        else: tries += [lead + "%s hasn't started a %s game in %d." % (who, team_n, SEASON), lead + '%s has no %s starts in %d.' % (who, team_n, SEASON)]
    pre = 0 if good else len(WATCH.split())
    return next((t for t in tries if len(t.split()) + pre <= n), tries[-1])


def choose_model(first, factors, items, n=5):
    """Spread/moneyline picks. Always: the model's expectation and team strength. Then the best football line
    (a supporting one if there is one), at least one Watch out if any line cuts against the pick, then the model's
    own adjustments (quarterback change, rest) that explain its number, then more football lines. 3-5 bullets."""
    fsup = [t for t, ok in items if ok]; fwat = [t for t, ok in items if not ok]; fac = [t for t, _ in factors]
    picked = list(first)
    def add(t):
        if t and t not in picked and len(picked) < n: picked.append(t)
    add((fsup + fwat or [None])[0])
    if not any(t.startswith(WATCH) for t in picked): add((fwat + [t for t, ok in factors if not ok] or [None])[0])
    for t in fac + fsup + fwat: add(t)
    rank = {t: i for i, t in enumerate(first + fsup + fac + fwat)}
    return sorted(picked, key=lambda t: (t.startswith(WATCH) and t not in first, rank[t]))


def choose(first, items, n=5):
    """first bullets always, then: best support, first watch-out, then the rest in order. 3-5 bullets."""
    sup = [t for t, ok in items if ok]; wat = [t for t, ok in items if not ok]
    order = sup[:1] + wat[:1] + sup[1:] + wat[1:]
    return (first + order)[:n]


def no_vig(o, other):
    be = lambda x: -x / (-x + 100) if x < 0 else 100 / (x + 100)
    return be(o) / (be(o) + be(other))


def why(r, g, S, TG, rating, qbs, names, gl=None):
    """Bullets for one upcoming game. r = games.csv row, g = the app's game dict, gl = model v1 row (or None)."""
    h, a = g['home'], g['away']
    if h not in S or a not in S: return None
    team = {'HOME': dict(code=h, n=nick(g['homeName'])), 'AWAY': dict(code=a, n=nick(g['awayName']))}
    other = {'HOME': 'AWAY', 'AWAY': 'HOME'}
    out = dict(last5={'away': last5_text(TG[a], names), 'home': last5_text(TG[h], names)})
    # Most likely: the market's favorite (shorter moneyline), same rule as picks.js mostLikely.
    if isinstance(g.get('awayML'), int) and isinstance(g.get('homeML'), int) and g['awayML'] != g['homeML']:
        side = 'HOME' if g['homeML'] < g['awayML'] else 'AWAY'
        mine, theirs = (g['homeML'], g['awayML']) if side == 'HOME' else (g['awayML'], g['homeML'])
        p = int(rnd(no_vig(mine, theirs) * 100))
        first = ["The betting market favors the %s: about %d%% after removing the sportsbook's cut." % (team[side]['n'], p)]
        out['likely'] = dict(side=side, bullets=choose(first, football(team[side], team[other[side]], S, side == 'HOME')))
    L = g.get('leans')
    if L and gl:
        parts = margin_parts(r, rating, qbs)
        if abs(parts['total'] - gl['proj_margin']) > 0.06:
            raise ValueError('model v1 margin mismatch for %s: %.2f vs %s' % (g['id'], parts['total'], gl['proj_margin']))
        pm = gl['proj_margin']
        def labeled(text, good): return (text if good else WATCH + text, good)
        for m in ('spread', 'ml'):
            side = (L.get(m) or {}).get('side')
            if not side: continue
            me, op = team[side], team[other[side]]
            r_me, r_op = (parts['home'], parts['away']) if side == 'HOME' else (parts['away'], parts['home'])
            if rnd(r_me, 1) >= rnd(r_op, 1):
                strength = 'Team strength, points better than average: %s %s, %s %s.' % (me['n'], signed(r_me), op['n'], signed(r_op))
            else:
                strength = WATCH + 'team strength favors the %s: %s %s, %s %s.' % (op['n'], op['n'], signed(r_op), me['n'], signed(r_me))
            # The model's fixed adjustments, labeled "Watch out:" when they help the other team.
            factors = []
            for code, qb in parts['qb'].items():
                n = team['HOME' if code == h else 'AWAY']['n']
                factors.append(labeled(qb_line(qb, n, n != me['n']), n != me['n']))
            if parts['rest']:
                more = 'HOME' if parts['rest'] > 0 else 'AWAY'
                days = abs((num(r['home_rest']) or 7) - (num(r['away_rest']) or 7))
                factors.append(labeled('%s had %d more days of rest: our model adds %s points.' % (team[more]['n'], days, one(abs(parts['rest']))), more == side))
            win = 'HOME' if pm > 0 else 'AWAY'
            if m == 'spread':
                sp = g['spread']; fav = 'HOME' if sp > 0 else 'AWAY'
                line = 'the line says %s by %s.' % (team[fav]['n'], ('%g' % abs(sp))) if sp else 'the line calls it even.'
                exp = 'Our model expects the %s by about %d; %s' % (team[win]['n'], int(rnd(abs(pm))), line) if rnd(abs(pm)) else 'Our model expects a very close game; ' + line
            else:
                mh = gl['model_home_win']; fh = gl['market_home_win']
                mc, fc = (mh, fh) if side == 'HOME' else (1 - mh, 1 - fh)
                exp = 'Our model: %s win about %d in 100 games like this; market says %d.' % (me['n'], int(rnd(mc * 100)), int(rnd(fc * 100)))
            out[m] = dict(side=side, bullets=choose_model([exp, strength], factors, football(me, op, S, side == 'HOME')))
        tside = (L.get('total') or {}).get('side')
        if tside and gl.get('proj_total') is not None:
            sa, sh = S[a], S[h]
            na, nh = team['AWAY']['n'], team['HOME']['n']
            b = ['Our model expects about %d points; the over/under line is %g.' % (int(rnd(gl['proj_total'])), g['total']),
                 '%s games average %s total points; %s games average %s.' % (na, one(sa['pf'] + sa['pa']), nh, one(sh['pf'] + sh['pa']))]
            items = [('%s score %s a game; %s allow %s.' % (na, one(sa['pf']), nh, one(sh['pa'])), True),
                     ('%s score %s a game; %s allow %s.' % (nh, one(sh['pf']), na, one(sa['pa'])), True)]
            if r['roof'] in ('dome', 'closed'): items.append(("Indoor game: our model adds 1 point, since weather can't slow scoring.", True))
            for n, s in ((na, sa), (nh, sh)):
                avg = s['pf'] + s['pa']
                if tside == 'OVER' and avg < g['total']: items.append((WATCH + '%s games average only %s points.' % (n, one(avg)), False))
                if tside == 'UNDER' and avg > g['total']: items.append((WATCH + '%s games average %s points.' % (n, one(avg)), False))
            out['total'] = dict(side=tside, bullets=choose(b, items))
    return out


def add_reasons(upcoming, names, path='data/nflverse/games.csv', gl_rows=None, as_of=None):
    """Adds g['why'] to every upcoming game that has enough data, and g['form'] to every upcoming game. Returns the list.
    as_of: season numbers and last meetings count only games before that day (see team_games).
    The model's inputs (team strength, QB lists) use model v1's own cutoff for each game instead: every final game
    replayed before it. The bullets explain the model v1 row's number and v1 builds that row from exactly those
    games, so on a game-day refresh (some of the as-of day's games already final) later games still match their
    rows. For a game on the as-of day itself this equals the as_of cap (a team plays once a day)."""
    rows = load(path)
    TG = team_games(rows, as_of=as_of)
    S = {t: stats(gs) for t, gs in TG.items()}
    byid = {r['game_id']: r for r in rows}
    for g in upcoming:
        r = byid[g['id']]
        rating, qbs = model_inputs(rows, before=game_key(r))
        w = why(r, g, S, TG, rating, qbs, names, (gl_rows or {}).get(g['id']))
        if w and set(w) - {'last5'}: g['why'] = w
        g['form'] = form(g, TG, S, rows, names, as_of=as_of)
    return upcoming

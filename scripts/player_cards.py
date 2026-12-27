"""T3a: player cards for the player screen (app-data.json `players` + `playersThrough`).
Free local data only: data/nflverse/stats_player_week_2026.csv.gz, data/nflverse/games.csv and the saved BetMGM
prop lines in data/snapshots/2026-11-27-DEN_PIT-props.json. No network, no EndzoneAPI. Pure functions; build_app_data.py calls build().

Counting rules (the sheet's small print says the same):
- 2026 regular season only (season_type REG), final games only (games.csv result not empty), and only games whose
  gameday is BEFORE the as-of date, so a past-date rebuild never sees later games.
- "Last 5" = his 5 most recent games WITH A STATS ROW. nflverse has no row when a player recorded no stat, so we
  can't tell "inactive" from "played, no stats". A bye or a missed game is simply not a row; never filled with 0.
- An empty stat cell = missing (None), not 0. A real 0 stays 0.
- A game's line is only ever a saved BetMGM line for that player, game and market (line: None = "No line saved").
  The script never fills in a line. Over/Under/Push compares his real stat to that line; it is not a pick's result.
- Season: games = games with a value for the stat; total; avg (half-up, 1 place); median (the middle game);
  usage = per-game average of each usage column (half-up, 1 place); target_share = average of game values (fraction).
"""
import csv, gzip, json, statistics
from decimal import Decimal, ROUND_HALF_UP

# Every stats column T3 reads (the header test checks they all exist; no substitutes are guessed).
STATS_COLUMNS = ['player_id', 'player_display_name', 'team', 'week', 'season_type', 'game_id', 'passing_yards', 'receiving_yards',
                 'receptions', 'targets', 'position', 'opponent_team', 'attempts', 'completions', 'carries', 'rushing_yards', 'target_share']
KINDS = ('QB', 'RB', 'WR', 'TE')
# market key -> (snapshot market, the stat column, usage columns per kind)
MARKETS = {
    'pass_yds': ('player_pass_yds', 'passing_yards', {'QB': ['attempts', 'completions']}),
    'rush_yds': ('player_rush_yds', 'rushing_yards', {'QB': ['carries'], 'RB': ['carries', 'targets']}),
    'rec_yds': ('player_reception_yds', 'receiving_yards', {k: ['targets', 'receptions', 'target_share'] for k in ('RB', 'WR', 'TE')}),
    'receptions': ('player_receptions', 'receptions', {k: ['targets', 'target_share'] for k in ('RB', 'WR', 'TE')}),
}
SNAP_TO_MARKET = {v[0]: k for k, v in MARKETS.items()}
BOOK = 'betmgm'


def value(x):
    """A CSV cell as a number: '' (or unreadable) = None (missing), '0' = 0. Whole numbers come back as int."""
    try: v = float(x)
    except (TypeError, ValueError): return None
    return int(v) if v.is_integer() else v


def half_up(x, places=1):
    if x is None: return None
    q = Decimal(1).scaleb(-places)
    v = float(Decimal(repr(x)).quantize(q, rounding=ROUND_HALF_UP))
    return int(v) if places == 0 else v


def load_games(path):
    return {r['game_id']: r for r in csv.DictReader(open(path)) if r['season'] == '2026'}


def load_stats(stats_path, games, asof):
    """Eligible stats rows (REG, final, gameday < asof), each with date/where added, newest first."""
    out = []
    with gzip.open(stats_path, 'rt') as f:
        for r in csv.DictReader(f):
            g = games.get(r['game_id'])
            if r['season_type'] != 'REG' or not g or g['result'] == '' or g['gameday'] >= asof:
                continue
            r = dict(r)
            r['_date'] = g['gameday']
            r['_where'] = 'neutral' if g['location'] == 'Neutral' else ('home' if r['team'] == g['home_team'] else 'away')
            out.append(r)
    out.sort(key=lambda r: (r['_date'], r['game_id']), reverse=True)
    return out


def saved_lines(snapshot_path):
    """{(player_id, game_id, market key): line dict} from the saved snapshot, BetMGM rows with a number line only."""
    snap = json.load(open(snapshot_path))
    out = {}
    for p in snap['props']:
        m = SNAP_TO_MARKET.get(p['market'])
        if m and p['bookmaker'] == BOOK and p['line'] is not None:
            out[(p['gsis_id'], p['game_id'], m)] = dict(value=p['line'], odds=dict(over=p['over_odds'], under=p['under_odds']))
    return out


def side(stat, line):
    if stat is None: return None   # no stat in the file: can't say Over/Under
    return 'Over' if stat > line else 'Under' if stat < line else 'Push'


def usage_value(col, x):
    v = value(x)
    return round(v, 3) if col == 'target_share' and v is not None else v


def last5(rows, market, kind, lines):
    """His 5 most recent games with a stats row (rows newest first) for one market."""
    _, col, usage = MARKETS[market]
    out = []
    for r in rows[:5]:
        stat = value(r[col])
        ln = lines.get((r['player_id'], r['game_id'], market))
        line = None
        if ln:
            line = dict(value=ln['value'], book='BetMGM', side=side(stat, ln['value']), odds=dict(ln['odds']))
        out.append(dict(date=r['_date'], gameId=r['game_id'], opp=r['opponent_team'], where=r['_where'], stat=stat,
                        usage={c: usage_value(c, r[c]) for c in usage[kind]}, line=line))
    return out


def season(rows, market, kind):
    _, col, usage = MARKETS[market]
    vals = [v for v in (value(r[col]) for r in rows) if v is not None]
    u = {}
    for c in usage[kind]:
        us = [v for v in (value(r[c]) for r in rows) if v is not None]
        u[c] = (half_up(sum(us) / len(us), 3) if c == 'target_share' else half_up(sum(us) / len(us))) if us else None
    total = sum(vals)
    return dict(games=len(vals), total=half_up(total) if isinstance(total, float) else total,
                avg=half_up(total / len(vals)) if vals else None,
                median=value(statistics.median(vals)) if vals else None, usage=u)


def player_card(rows, lines):
    """One player's card from his eligible rows (newest first). None if his position isn't QB/RB/WR/TE."""
    latest = rows[0]
    kind = latest['position']
    if kind not in KINDS: return None
    markets = {m: dict(last5=last5(rows, m, kind, lines), season=season(rows, m, kind)) for m, (_, _, u) in MARKETS.items() if kind in u}
    return dict(id=latest['player_id'], name=latest['player_display_name'], team=latest['team'], kind=kind, markets=markets)


def pick_players(rows, teams, lines):
    """Q2 default: for each team in `teams`, the QB with the most attempts in the team's latest game, the 2 RBs with the
    most carries and the 3 WR/TEs with the most targets over the team's last 3 games; plus anyone with a saved line.
    Ties go to the lower player_id so the list never changes between runs."""
    ids = set()
    for t in sorted(teams):
        trows = [r for r in rows if r['team'] == t]
        gids = []
        for r in trows:   # newest first
            if r['game_id'] not in gids: gids.append(r['game_id'])
        if not gids: continue

        def top(rs, col, n, pos):
            tot = {}
            for r in rs:
                if r['position'] in pos: tot[r['player_id']] = tot.get(r['player_id'], 0) + (value(r[col]) or 0)
            return [p for p, _ in sorted(tot.items(), key=lambda kv: (-kv[1], kv[0]))[:n]]
        last3 = [r for r in trows if r['game_id'] in gids[:3]]
        ids.update(top([r for r in trows if r['game_id'] == gids[0]], 'attempts', 1, ('QB',)))
        ids.update(top(last3, 'carries', 2, ('RB',)))
        ids.update(top(last3, 'targets', 3, ('WR', 'TE')))
    ids.update(pid for pid, _, _ in lines)
    return ids


def build(stats_path, games_path, snapshot_path, asof, teams):
    """(players, playersThrough). playersThrough = the latest game date counted (None if no games)."""
    games = load_games(games_path)
    rows = load_stats(stats_path, games, asof)
    lines = saved_lines(snapshot_path)
    by_player = {}
    for r in rows: by_player.setdefault(r['player_id'], []).append(r)
    players = [c for c in (player_card(by_player[p], lines) for p in sorted(pick_players(rows, teams, lines)) if p in by_player) if c]
    players.sort(key=lambda c: (c['team'], KINDS.index(c['kind']), c['name'], c['id']))
    return players, (rows[0]['_date'] if rows else None)

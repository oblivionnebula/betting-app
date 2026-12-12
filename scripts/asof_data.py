"""Past-date rebuilds of app-data.json (S3c): games.csv and model v1 rows as they stood at the START of the as-of day.
Used by scripts/build_app_data.py when its as-of date is before today. Free saved data only, no downloads, 0 credits.

How: copy games.csv with every score on or after the as-of day blanked (those games were not played yet), then run
the frozen, pre-registered backtests/game_lines_v1.py UNCHANGED on that copy in a temp folder. v1 only counts final
games, so its rows for later games then use exactly the games before the as-of day. The committed
backtests/game_lines_v1_rows.json and games.csv are never written.
S3d: for games on/after the as-of day, the lines, prices, listed QBs, roof and weather (LINE_FIELDS) are taken from the
games.csv saved in the repo's git history that was known that day (known_rows). Where no such saved copy exists
(dates before the first saved copy, Nov 27 2026, or no git), those fields stay the file's latest ones, as before.
Still latest on every past rebuild (no as-of record kept): the schedule itself (game day, kickoff time, stadium) and
games added to the file after the saved copy; and everything not from games.csv (props, stadiums, injuries)."""
import csv, datetime, io, json, os, shutil, subprocess, sys
from zoneinfo import ZoneInfo

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
V1 = os.path.join(ROOT, 'backtests', 'game_lines_v1.py')
SCORES = ('away_score', 'home_score', 'result', 'total', 'overtime')


def is_past(asof, today=None):
    """True when the as-of day is before today: a past-date rebuild. Today or later = the normal refresh, which keeps
    games already final today out of the upcoming list and lets v1 count them (game-day refresh)."""
    return asof < (today or datetime.date.today()).isoformat()


def cut_scores(rows, as_of):
    """Copies of the games.csv rows with the scores of every game on or after as_of blanked."""
    out = []
    for r in rows:
        r = dict(r)
        if r['gameday'] >= as_of:
            for k in SCORES:
                if k in r: r[k] = ''
        out.append(r)
    return out


# Pre-game fields of games.csv that change before kickoff (nflverse fills roof/weather after kickoff).
LINE_FIELDS = ('spread_line', 'away_spread_odds', 'home_spread_odds', 'total_line', 'over_odds', 'under_odds',
               'away_moneyline', 'home_moneyline', 'away_qb_id', 'home_qb_id', 'away_qb_name', 'home_qb_name',
               'roof', 'temp', 'wind')
SAVED = 'data/nflverse/games.csv'   # its git history = the saved copies of each refresh


def known_rows(as_of, root=ROOT):
    """The rows of the newest games.csv saved in git (path SAVED) that was known on the as-of day: committed before
    that day ended (US Eastern, like nflverse gameday) and with no final score for any game on/after it (so it was
    fetched before that day's games finished; fetch times were only logged from Dec 1 2026, commit times are later
    than the fetch). Matches the frozen Nov 29 app data (app/test/fixtures/reasons-2026-11-29). None if no copy fits
    or git is not available: then the latest values stay (the gap is printed by build_app_data.py)."""
    end = datetime.datetime.combine(datetime.date.fromisoformat(as_of) + datetime.timedelta(days=1), datetime.time(),
                                    ZoneInfo('America/New_York'))
    try:
        log = subprocess.run(['git', '-C', root, 'log', '--format=%H %cI', '--', SAVED],
                             check=True, capture_output=True, text=True).stdout.split('\n')
        for line in filter(None, log):
            sha, when = line.split(' ')
            if datetime.datetime.fromisoformat(when) >= end: continue
            text = subprocess.run(['git', '-C', root, 'show', '%s:%s' % (sha, SAVED)],
                                  check=True, capture_output=True, text=True).stdout
            rows = list(csv.DictReader(io.StringIO(text, newline='')))
            if not any(r['gameday'] >= as_of and r['result'] != '' for r in rows):
                return rows
    except (OSError, subprocess.CalledProcessError):
        pass
    return None


def as_of_lines(rows, as_of, known):
    """Copies of the rows with LINE_FIELDS of every game on/after as_of set from the known rows (games missing
    there keep their latest values). Earlier games keep the latest file's values (their closing lines)."""
    by = {r['game_id']: r for r in known}
    out = []
    for r in rows:
        r = dict(r); k = by.get(r['game_id'])
        if k and r['gameday'] >= as_of:
            for f in LINE_FIELDS: r[f] = k.get(f, '')
        out.append(r)
    return out


def rebuild_inputs(as_of, tmp, games='data/nflverse/games.csv', known=None):
    """Writes tmp/data/nflverse/games.csv (scores cut at as_of; lines, QBs, roof and weather from the known rows when
    given) and runs model v1 on it in tmp/backtests. Returns (path of that games.csv, model v1 rows as of that day)."""
    with open(games, newline='') as f:
        rd = csv.DictReader(f); fields = rd.fieldnames; rows = list(rd)
    if known is not None: rows = as_of_lines(rows, as_of, known)
    os.makedirs(os.path.join(tmp, 'data', 'nflverse'), exist_ok=True)
    os.makedirs(os.path.join(tmp, 'backtests'), exist_ok=True)
    path = os.path.join(tmp, 'data', 'nflverse', 'games.csv')
    with open(path, 'w', newline='') as f:
        w = csv.DictWriter(f, fieldnames=fields); w.writeheader(); w.writerows(cut_scores(rows, as_of))
    shutil.copy(V1, os.path.join(tmp, 'backtests'))
    subprocess.run([sys.executable, 'game_lines_v1.py'], cwd=os.path.join(tmp, 'backtests'), check=True, capture_output=True)
    with open(os.path.join(tmp, 'backtests', 'game_lines_v1_rows.json')) as f:
        return path, json.load(f)

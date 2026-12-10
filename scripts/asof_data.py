"""Past-date rebuilds of app-data.json (S3c): games.csv and model v1 rows as they stood at the START of the as-of day.
Used by scripts/build_app_data.py when its as-of date is before today. Free saved data only, no downloads, 0 credits.

How: copy games.csv with every score on or after the as-of day blanked (those games were not played yet), then run
the frozen, pre-registered backtests/game_lines_v1.py UNCHANGED on that copy in a temp folder. v1 only counts final
games, so its rows for later games then use exactly the games before the as-of day. The committed
backtests/game_lines_v1_rows.json and games.csv are never written.
Not rebuilt (not in the saved data): the lines, prices, listed QBs, roof and weather of games on/after the as-of day
are the file's latest ones (nflverse fills roof/weather after kickoff, so a projected total can differ by a point)."""
import csv, datetime, json, os, shutil, subprocess, sys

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


def rebuild_inputs(as_of, tmp, games='data/nflverse/games.csv'):
    """Writes tmp/data/nflverse/games.csv (scores cut at as_of) and runs model v1 on it in tmp/backtests.
    Returns (path of that games.csv, model v1 rows as of that day)."""
    with open(games, newline='') as f:
        rd = csv.DictReader(f); fields = rd.fieldnames; rows = list(rd)
    os.makedirs(os.path.join(tmp, 'data', 'nflverse'), exist_ok=True)
    os.makedirs(os.path.join(tmp, 'backtests'), exist_ok=True)
    path = os.path.join(tmp, 'data', 'nflverse', 'games.csv')
    with open(path, 'w', newline='') as f:
        w = csv.DictWriter(f, fieldnames=fields); w.writeheader(); w.writerows(cut_scores(rows, as_of))
    shutil.copy(V1, os.path.join(tmp, 'backtests'))
    subprocess.run([sys.executable, 'game_lines_v1.py'], cwd=os.path.join(tmp, 'backtests'), check=True, capture_output=True)
    with open(os.path.join(tmp, 'backtests', 'game_lines_v1_rows.json')) as f:
        return path, json.load(f)

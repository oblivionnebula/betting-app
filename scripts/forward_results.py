"""Adds the final results to the practice picks saved before kickoff (T14). Used by scripts/build_app_data.py; tested in
test_forward_results.py. Reads what scripts/grade_forward_props.py wrote and never changes it or the saved picks."""
import json, os

KEY = ('player', 'side', 'line', 'odds')   # a result only counts for exactly the pick we saved
RESULTS = ('Won', 'Lost', 'Push', 'Void')
SAVED_WEATHER = 'Outdoor game — check wind/rain before kickoff.'   # the saved picks' wording
SAVED_TESTED = 'Rule-tested picks: 21-19 (52.5%) in 40 bets — promising, not proven'


def weather_line(text, game_over):
    """The app's wording for the saved outdoor-game line (T36); any other line is returned unchanged."""
    return text.replace(SAVED_WEATHER, "This was an outdoor game. It's over, so there's no live forecast to show." if game_over else
                        'Outdoor game: the live forecast is on the Games tab and updates automatically.')


def record_line(text):
    """The app's wording for the saved v3 test record (T35): says its bets weren't new; any other text is returned unchanged."""
    return text + ' (all 40 were reused from an earlier test, so none are new)' if text == SAVED_TESTED else text


def load_grades(path, asof):
    """The grades file, or None when there is none yet or when rebuilding a day before the game was over."""
    if not os.path.exists(path):
        return None
    with open(path, encoding='utf-8') as f:
        grades = json.load(f)
    return grades if asof > grades['saved']['kickoff_utc'][:10] else None


def key(p):
    return tuple(p.get(k) for k in KEY)


def by_key(picks, where):
    out = {}
    for p in picks:
        if key(p) in out:
            raise ValueError('%s lists this pick twice: %s' % (where, key(p)))
        out[key(p)] = p
    return out


def merge(forward, grades):
    """New list: each saved pick plus status 'graded', result, actual, profit and note; 'waiting' when it has no result."""
    saved = by_key(forward, 'The saved picks file')
    graded = by_key(grades['picks'] if grades else [], 'The grades file')
    for k, g in graded.items():
        if k not in saved:
            raise ValueError('The grades file has a result for %s, but no saved pick has that same player, side, line and odds' % (k,))
        if g['result'] not in RESULTS:
            raise ValueError('Unknown result %r for %s' % (g['result'], k))
    out = []
    for k, p in saved.items():
        g = graded.get(k)
        out.append(dict(p, status='graded', result=g['result'], actual=g['actual'], profit=g['profit'],
                        # plainer words for a player with no stats row: the grader checked that no yards are missing
                        note=g['note'].replace("isn't in the stats file: 0 receiving yards", 'had no catches')) if g else dict(p, status='waiting'))
    return out


def summary(forward, stake=100):
    n = lambda r: sum(p.get('result') == r for p in forward)
    return dict(picks=len(forward), won=n('Won'), lost=n('Lost'), pushes=n('Push'), voids=n('Void'),
                waiting=sum(p['status'] == 'waiting' for p in forward), stake=stake,
                profit=round(sum(p.get('profit', 0) for p in forward), 2))

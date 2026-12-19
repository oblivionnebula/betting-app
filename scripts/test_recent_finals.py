"""Tests for scripts/recent_finals.py (T33): the saved finals always hold the last full week whole, and never fewer than
the last 17. Real 2026 games.csv schedule plus tiny made-up rows. Run: python3 -m pytest scripts/test_recent_finals.py -q"""
import csv, os, sys, unittest

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from recent_finals import recent_finals  # noqa: E402

SEASON = [r for r in csv.DictReader(open(os.path.join(HERE, '..', 'data', 'nflverse', 'games.csv'))) if r['season'] == '2026' and r['game_type'] == 'REG']
SEASON.sort(key=lambda r: (r['gameday'], r['gametime']))


def as_of_game(n):
    """The season with its first n games final (kickoff order) -> (finals, all rows)."""
    rows = [dict(r, result='3' if i < n else '') for i, r in enumerate(SEASON)]
    return [dict(id=r['game_id'], week=int(r['week'])) for r in rows if r['result']], rows


class RecentFinals(unittest.TestCase):
    def test_after_every_game_of_the_season(self):
        for n in range(len(SEASON) + 1):
            finals, rows = as_of_game(n)
            out, old = recent_finals(finals, rows), finals[-17:]
            self.assertEqual(out[len(out) - len(old):], old, 'the old list is still in there, only longer')
            full = [w for w in range(1, 19) if all(r['result'] for r in rows if int(r['week']) == w)]
            if full:
                want = {r['game_id'] for r in rows if int(r['week']) == full[-1]}
                self.assertLessEqual(want, {g['id'] for g in out}, 'week %d whole after %d games' % (full[-1], n))

    def test_monday_before_the_last_game_keeps_the_week_before_whole(self):
        n = max(i for i, r in enumerate(SEASON) if r['week'] == '14')  # all of week 14 but its last game
        finals, rows = as_of_game(n)
        self.assertEqual(sum(g['week'] == 13 for g in finals[-17:]), 3, 'the old cut kept 3 of 14')
        self.assertEqual(sum(g['week'] == 13 for g in recent_finals(finals, rows)), 14)

    def test_none_yet_and_no_full_week(self):
        self.assertEqual(recent_finals([], []), [])
        self.assertEqual(recent_finals([], [dict(week='1', result='')]), [])
        finals = [dict(week=1)] * 20
        self.assertEqual(recent_finals(finals, [dict(week='1', result='3')] * 20 + [dict(week='1', result='')]), finals)


if __name__ == '__main__':
    unittest.main()

"""Tests for scripts/gamelines_week.py (W2k Results "Game lines" card). Run: python3 -m pytest scripts/test_gamelines_week.py -q

Real saved files (nflverse games.csv, backtests/game_lines_v1_rows.json) plus tiny made-up rows. No network, zero EndzoneAPI calls.
Checks: week-12 record on real data; a newer all-final week with no graded picks is skipped; an unfinished week is skipped;
no qualifying week -> None (the app hides the card).
"""
import csv, json, os, sys, unittest

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
sys.path.insert(0, HERE)
from gamelines_week import gamelines_week  # noqa: E402

GAMES = [r for r in csv.DictReader(open(os.path.join(ROOT, 'data', 'nflverse', 'games.csv'))) if r['season'] == '2026']
GL = list({r['game']: r for r in json.load(open(os.path.join(ROOT, 'backtests', 'game_lines_v1_rows.json')))}.values())
GL_BEFORE_WK13 = json.load(open(os.path.join(HERE, 'fixtures', 'game_lines_v1_rows_2026_wk12-13_before_wk13_grading.json')))
WEEK12 = dict(season=2026, week=12, bets=25, pnl=74, spread='4–2', total='4–5', moneyline='6–4')


def upto(week, rows=GAMES):
    return [r for r in rows if int(r['week']) <= week]


def game(week, final=True):
    return dict(week=str(week), result='3' if final else '')


def pick(week, result='WON', pnl=100, score=70):
    return dict(season=2026, week=week, spread_result=result, spread_score=score, spread_pnl=pnl)


class RealData(unittest.TestCase):
    def test_week12_record(self):
        self.assertEqual(gamelines_week(upto(12), GL), WEEK12)

    def test_unfinished_week13_skipped(self):
        w13 = [r for r in GAMES if r['week'] == '13']
        self.assertTrue(w13)
        mixed = upto(12) + [dict(r, result='3') for r in w13[:-1]] + [dict(w13[-1], result='')]
        self.assertEqual(gamelines_week(mixed, GL), WEEK12)

    def test_all_final_week13_without_graded_picks_skipped(self):
        # games.csv says week 13 is all final, but model v1 rows for week 13 are not graded yet -> fall back to week 12.
        # Uses a frozen copy of the 2026 week 12-13 rows from before week 13 was graded (commit 130d69e, Dec 1),
        # because the real file has week 13 graded since Dec 7 (T28).
        self.assertFalse(any(x.get(k + '_result') for x in GL_BEFORE_WK13 if x['season'] == 2026 and x['week'] == 13 for k in ('spread', 'total', 'ml')))
        self.assertTrue(any(x['week'] == 13 for x in GL_BEFORE_WK13), 'the frozen rows include week 13 (ungraded)')
        final13 = upto(12) + [dict(r, result='3') for r in GAMES if r['week'] == '13']
        self.assertEqual(gamelines_week(final13, GL_BEFORE_WK13), WEEK12)


class MadeUp(unittest.TestCase):
    def test_newest_graded_final_week_wins(self):
        out = gamelines_week([game(1), game(2), game(3, final=False)], [pick(1), pick(2, 'LOST', -100), pick(3)])
        self.assertEqual((out['week'], out['spread'], out['pnl'], out['bets']), (2, '0–1', -100, 1))

    def test_low_grade_picks_do_not_count_as_graded(self):
        out = gamelines_week([game(1), game(2)], [pick(1), pick(2, score=59)])
        self.assertEqual(out['week'], 1)

    def test_no_graded_week_returns_none(self):
        self.assertIsNone(gamelines_week([game(1), game(2)], [pick(1, result=None), pick(2, result='')]))
        self.assertIsNone(gamelines_week([game(1, final=False)], [pick(1)]))
        self.assertIsNone(gamelines_week([], []))


if __name__ == '__main__':
    unittest.main()

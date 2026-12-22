"""R3 (Tess): model v1 grading of ties/pushes, and the finished 2026 week 15 record (BAL 13 @ PIT 13 tie).
Reads only the saved rows (backtests/game_lines_v1_rows.json); week 15 is final, so these rows should not move."""
import json, os, sys, unittest

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '..', 'scripts'))
from gamelines_week import gamelines_week  # noqa: E402

ROWS = json.load(open(os.path.join(HERE, 'game_lines_v1_rows.json')))


class TieAndPushGrading(unittest.TestCase):
    def test_tied_game_moneyline_is_push_stake_back(self):
        ties = [r for r in ROWS if r.get('actual_margin') == 0 and r.get('ml_result')]
        self.assertTrue(ties, 'expected at least one graded tie (2026_15_BAL_PIT)')
        for r in ties:
            self.assertEqual((r['ml_result'], r['ml_pnl']), ('PUSH', 0), r['game'])

    def test_line_hit_exactly_is_push_everywhere(self):
        for r in ROWS:
            if r.get('spread_result'):
                m = r['actual_margin'] - r['spread_line']
                if m == 0:
                    self.assertEqual((r['spread_result'], r['spread_pnl']), ('PUSH', 0), r['game'])
            if r.get('total_result'):
                if r['actual_total'] == r['total_line']:
                    self.assertEqual((r['total_result'], r['total_pnl']), ('PUSH', 0), r['game'])

    def test_bal_pit_tie_graded_per_market(self):
        r = next(x for x in ROWS if x['game'] == '2026_15_BAL_PIT')
        self.assertEqual(r['final'], 'BAL 13 @ PIT 13')
        # PIT -2.5 needed a 3-point win: a tie loses. 26 points under 39.5: the Over loses. Moneyline: push.
        self.assertEqual((r['spread_pick'], r['spread_result'], r['spread_pnl']), ('HOME', 'LOST', -100))
        self.assertEqual((r['total_pick'], r['total_result'], r['total_pnl']), ('OVER', 'LOST', -100))
        self.assertEqual((r['ml_pick'], r['ml_result'], r['ml_pnl']), ('HOME', 'PUSH', 0))

    def test_week15_record(self):
        games = [dict(week=str(x['week']), result=str(x['actual_margin'])) for x in ROWS if x['season'] == 2026 and x['week'] == 15]
        out = gamelines_week(games, ROWS)
        self.assertEqual(out, dict(season=2026, week=15, bets=20, pnl=296, spread='3–4', total='2–5', moneyline='4–1–1'))
        w15 = [x for x in ROWS if x['season'] == 2026 and x['week'] == 15]
        pnl = sum(x[k + '_pnl'] for x in w15 for k in ('spread', 'total', 'ml') if x.get(k + '_result') and x.get(k + '_score', 0) >= 60)
        self.assertAlmostEqual(pnl, 296.12, places=2)


if __name__ == '__main__':
    unittest.main()

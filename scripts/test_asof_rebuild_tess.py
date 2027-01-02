"""S3c (Tess): past-date rebuilds checked against an independent oracle computed from the FULL games.csv
(only games before the as-of day may count). Dates: a Thursday, a Sunday, a week with 6 byes.
Temp folders only; committed files are never written. Run: python3 -m pytest scripts/test_asof_rebuild_tess.py -q"""
import datetime, json, os, re, shutil, subprocess, sys, tempfile, unittest

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, 'scripts'))
import pick_reasons as P
import asof_data as A

FULL = P.load(os.path.join(ROOT, 'data', 'nflverse', 'games.csv'))
DATES = ('2026-12-03', '2026-12-06', '2026-11-22')


def build(asof):
    tmp = tempfile.mkdtemp()
    try:
        os.symlink(os.path.join(ROOT, 'data'), os.path.join(tmp, 'data'))
        os.symlink(os.path.join(ROOT, 'backtests'), os.path.join(tmp, 'backtests'))
        os.makedirs(os.path.join(tmp, 'app', 'samples'))
        subprocess.run([sys.executable, os.path.join(ROOT, 'scripts', 'build_app_data.py'), asof], cwd=tmp, check=True, capture_output=True)
        return json.load(open(os.path.join(tmp, 'app', 'samples', 'app-data.json')))
    finally:
        shutil.rmtree(tmp)


def record_before(team, asof):
    w = l = t = 0
    for r in FULL:
        if r['season'] != '2026' or r['game_type'] != 'REG' or r['gameday'] >= asof or r['result'] == '': continue
        if team not in (r['home_team'], r['away_team']): continue
        m = int(r['result']) * (1 if r['home_team'] == team else -1)
        w, l, t = w + (m > 0), l + (m < 0), t + (m == 0)
    return w, l, t


def dates_in(o):
    if isinstance(o, dict):
        for v in o.values(): yield from dates_in(v)
    elif isinstance(o, list):
        for v in o: yield from dates_in(v)
    elif isinstance(o, str) and re.fullmatch(r'\d{4}-\d\d-\d\d', o): yield o


class PastDatesAgainstOracle(unittest.TestCase):
    def test_no_leaks_and_model_numbers_match(self):
        if not any(r['season'] == '2026' and r['gameday'] >= max(DATES) and r['result'] != '' for r in FULL):
            self.skipTest('no scores on/after the test dates: nothing could leak')
        for asof in DATES:
            with self.subTest(asof=asof):
                d = build(asof)
                # S3d: games from the as-of day on carry the QBs listed that day (the saved copy), as the rebuild does.
                known = A.known_rows(asof)
                byid = {r['game_id']: r for r in (A.as_of_lines(FULL, asof, known) if known else FULL)}
                end = (datetime.date.fromisoformat(asof) + datetime.timedelta(days=14)).isoformat()
                want = {r['game_id'] for r in FULL if r['season'] == '2026' and asof <= r['gameday'] <= end}
                self.assertEqual({g['id'] for g in d['upcoming']}, want)
                leans = 0
                for g in d['upcoming']:
                    self.assertFalse([x for x in dates_in(g.get('form', {})) if x >= asof], g['id'])
                    self.assertFalse([x for x in dates_in(g.get('why', {})) if x >= asof], g['id'])
                    for side in ('away', 'home'):
                        f = g['form'][side]
                        self.assertEqual((f['w'], f['l'], f['t']), record_before(g[side], asof), (g['id'], side))
                    if 'leans' in g:
                        leans += 1
                        r = byid[g['id']]
                        oracle = P.margin_parts(r, *P.model_inputs(FULL, as_of=asof, before=P.game_key(r)))['total']
                        self.assertAlmostEqual(g['leans']['projMargin'], oracle, delta=0.06, msg=g['id'])
                self.assertGreater(leans, 10)
                self.assertTrue(d['lastweek'] and all(g['date'] < asof for g in d['lastweek']))
                self.assertLess(d['recordsThrough'], asof)
                card = d['results']['gamelines_lastweek']
                days = [r['gameday'] for r in FULL if r['season'] == '2026' and r['game_type'] == 'REG' and int(r['week']) == card['week']]
                self.assertLess(max(days), asof, card)


if __name__ == '__main__':
    unittest.main()

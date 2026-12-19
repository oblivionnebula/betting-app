"""Results tab "Game lines" card (W2k): game-line model v1's record for one finished 2026 week. Computed, never hand-typed.
Week = the most recent week whose games are all final AND that has at least one graded model pick (grade 60+,
counted like the Lab). A newer final week with no graded picks yet is skipped; no such week -> None (card hidden).
Used by scripts/build_app_data.py; tested in scripts/test_gamelines_week.py."""

KINDS = (('spread', 'spread'), ('total', 'total'), ('ml', 'moneyline'))


def graded(gl_rows, season, week, kind):
    return [x for x in gl_rows if x['season'] == season and x['week'] == week and x.get(kind + '_result') and x.get(kind + '_score', 0) >= 60]


def gamelines_week(game_rows, gl_rows, season=2026):
    """game_rows: nflverse games.csv rows (dicts) for the season; gl_rows: backtests/game_lines_v1_rows.json rows."""
    weeks = {}
    for r in game_rows:
        weeks.setdefault(int(r['week']), []).append(r['result'] != '')
    done = sorted((w for w, finals in weeks.items() if all(finals)), reverse=True)
    week = next((w for w in done if any(graded(gl_rows, season, w, k) for k, _ in KINDS)), None)
    if week is None:
        return None
    out = dict(season=season, week=week, bets=0, pnl=0)
    for kind, label in KINDS:
        b = graded(gl_rows, season, week, kind)
        w = sum(x[kind + '_result'] == 'WON' for x in b); l = sum(x[kind + '_result'] == 'LOST' for x in b)
        out[label] = '%d–%d' % (w, l) + ('–%d' % (len(b) - w - l) if len(b) > w + l else '')
        out['bets'] += len(b); out['pnl'] += sum(x[kind + '_pnl'] for x in b)
    out['pnl'] = round(out['pnl'])
    return out

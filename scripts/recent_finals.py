"""Which finals go in app-data.json's `lastweek` list (T33). Used by scripts/build_app_data.py; tested in test_recent_finals.py.
The Games tab shows the last full week from this list, and slip-ui.js grades saved practice tickets from it, so it is
only ever made longer: always the last 17 finals, plus every game back to the start of the last full week."""


def recent_finals(finals, game_rows, keep=17):
    """finals: the season's final games in kickoff order (each with `week`); game_rows: all the season's games.csv rows."""
    weeks = {}
    for r in game_rows:
        weeks.setdefault(int(r['week']), []).append(r['result'] != '')
    full = max((w for w, done in weeks.items() if all(done)), default=0)  # no full week yet: keep everything
    first = next((i for i, g in enumerate(finals) if g['week'] >= full), len(finals))
    return finals[min(first, max(0, len(finals) - keep)):]

"""Grade the Broncos-Steelers receiving-yards picks saved before kickoff on Nov 27, 2026 (board task T14).

GRADING RULES (Quinn, 2026-12-16). Plain settlement only: every non-PASS pick counts, at the saved line and odds.
The game was already over when this was written, so nothing here may change which picks count.
  1. Over wins above the line, Under wins below it, exactly on the line = Push ($0).
  2. $100 risked per pick: Won = the profit at the saved odds, Lost = -$100, Push and Void = $0.
  3. Player has a stats row: use its receiving yards.
  4. No stats row, but he played an offense snap: he had 0 receiving yards and the bet stands. This also requires
     the team's passing yards to equal its listed receiving yards, so no yards are missing from the file.
  5. No stats row and no snaps at all: he didn't play, so Void.
  6. Anything else (no snap record, special-teams snaps only, two matching rows): stop with an error. Never guess.
The C-or-better vs D split is only a breakdown of the same 8 picks, not a test and not a filter.

Reads local files only and never writes to the saved picks. Same inputs give the same output.
Usage: python3 scripts/grade_forward_props.py"""
import csv, gzip, hashlib, json, math, re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
GAME = "2026_12_DEN_PIT"
SNAPSHOT = "data/snapshots/2026_12_DEN_PIT-graded-receiving.json"
SNAPS = "data/results/2026_12_DEN_PIT-offense-snaps.json"
STATS = "data/nflverse/stats_player_week_2026.csv.gz"
GAMES = "data/nflverse/games.csv"
FETCH_LOG = "data/nflverse/fetch_log.json"
OUT = "data/results/2026_12_DEN_PIT-receiving-grades.json"
# The picks exactly as committed before kickoff. Any edit to the file stops the grading.
SNAPSHOT_SHA256 = "1cc6c1f0a4dc25ce4b3e3e7bda6475953a38e6c303eafaae58a501710481dbed"
SAVED = dict(commit="82f98e3138b81c88e76dd9bd34389f841126ecf5", committed_utc="2026-11-27T10:45:01Z",
             pushed_to_github_utc="2026-11-27T10:45:03Z", kickoff_utc="2026-11-27T20:00:00Z")
STATS_URL = "https://github.com/nflverse/nflverse-data/releases/download/stats_player/stats_player_week_2026.csv.gz"
GAMES_URL = "https://github.com/nflverse/nflverse-data/releases/download/schedules/games.csv"


class GradeError(Exception):
    """The sources don't settle this pick."""


def sha256(path):
    return hashlib.sha256(Path(path).read_bytes()).hexdigest()


def norm(name):
    """'D.K. Metcalf' = 'DK Metcalf'; 'Michael Pittman Jr.' = 'Michael Pittman'."""
    s = re.sub(r"[^a-z ]", "", name.lower().replace("-", " "))
    return " ".join(re.sub(r"\s(jr|sr|ii|iii|iv)$", "", s.strip()).split())


def settle(side, line, actual):
    if side not in ("OVER", "UNDER"):
        raise GradeError(f"Unknown side {side!r}")
    if actual == line:
        return "Push"
    return "Won" if (actual > line) == (side == "OVER") else "Lost"


def profit(result, odds):
    """Dollars won or lost with $100 risked."""
    if result == "Won":
        return round(odds if odds > 0 else 10000 / -odds, 2)
    return -100.0 if result == "Lost" else 0.0


def find(rows, player, team, key):
    hits = [r for r in rows if r["team"] == team and norm(r[key]) == norm(player)]
    if len(hits) > 1:
        raise GradeError(f"{player} ({team}): {len(hits)} matching rows, can't tell which is his")
    return hits[0] if hits else None


def num(row, col):
    """Blank or missing is an error, not a zero."""
    try:
        return int(float(row[col]))
    except (KeyError, TypeError, ValueError):
        raise GradeError(f"{row.get('player_display_name')}: no usable {col} in the stats file")


def plural(n, word):
    return f"{n} {word}" if n == 1 else f"{n} {word}s"


def actual_yards(player, team, stats, snaps):
    """(yards, offense snaps, note); yards None = he didn't play. stats = this game's rows only."""
    if not any(r["team"] == team for r in stats):
        raise GradeError(f"{player}: the stats file has no {team} rows for this game")
    row, snap = find(stats, player, team, "player_display_name"), find(snaps, player, team, "player")
    played = snap["offense_snaps"] if snap else None
    if row:
        yards = num(row, "receiving_yards")
        if snap and not played and not yards and not num(row, "targets"):
            raise GradeError(f"{player}: has a stats row but no offense snaps and no receiving stats, so it's unclear if the bet stands")
        return yards, played, f"{plural(num(row, 'receptions'), 'catch').replace('catchs', 'catches')} on {plural(num(row, 'targets'), 'target')}."
    if snap is None:
        raise GradeError(f"{player}: no stats row and no snap record, so we can't tell 0 yards from didn't play")
    if played:
        mine = [r for r in stats if r["team"] == team]
        thrown, caught = (sum(num(r, c) for r in mine) for c in ("passing_yards", "receiving_yards"))
        if thrown != caught:
            raise GradeError(f"{player}: no stats row, and {team} threw for {thrown} yards but the file lists {caught} receiving yards, so his may be missing")
        return 0, played, f"He played {plural(played, 'offense snap')} but isn't in the stats file: 0 receiving yards, so the pick counts."
    if snap["in_snap_file"] and snap["st_snaps"]:
        raise GradeError(f"{player}: special-teams snaps only, so it's unclear if the bet stands")
    return None, 0, "He didn't play, so the pick is void."


def grade_pick(p, stats, snaps):
    yards, played, note = actual_yards(p["player"], p["team"], stats, snaps)
    result = "Void" if yards is None else settle(p["side"], p["line"], yards)
    return dict(player=p["player"], team=p["team"], side=p["side"], line=p["line"], odds=p["odds"], grade=p["grade"],
                actual=yards, result=result, profit=profit(result, p["odds"]), offense_snaps=played, note=note)


def tally(rows):
    n = lambda r: sum(x["result"] == r for x in rows)
    return dict(picks=len(rows), won=n("Won"), lost=n("Lost"), pushes=n("Push"), voids=n("Void"),
                profit=round(sum(x["profit"] for x in rows), 2))


def likely_range(won, decided):
    """95% Wilson range for the true win rate, in percent."""
    if not decided:
        return None
    z, p = 1.96, won / decided
    mid, half = p + z * z / (2 * decided), z * math.sqrt(p * (1 - p) / decided + z * z / (4 * decided ** 2))
    return [round(100 * (mid + s * half) / (1 + z * z / decided), 1) for s in (-1, 1)]


def summarize(graded):
    s = tally(graded)
    decided = [g for g in graded if g["result"] in ("Won", "Lost")]
    need = [(-g["odds"] / (100 - g["odds"]) if g["odds"] < 0 else 100 / (100 + g["odds"])) for g in decided]
    s.update(win_pct=round(100 * s["won"] / len(decided), 1) if decided else None,
             break_even_pct=round(100 * sum(need) / len(need), 1) if need else None,
             likely_range_pct=likely_range(s["won"], len(decided)),
             closing_line_value=None, closing_line_note="Not measured: closing prop lines were not saved.",
             breakdown=dict(note="Just a breakdown of the same picks, not a test. Far too few to say the letter grades work.",
                            c_or_better=tally([g for g in graded if g["grade"] in "ABC"]),
                            d=tally([g for g in graded if g["grade"] == "D"])),
             note=f"{len(graded)} picks from one game prove nothing either way. Practice only, no real money.")
    return s


def source(root, path, url, log):
    """fetched_utc comes from fetch_log.json, and only while the file still matches it."""
    digest = sha256(root / path)
    when = next((e["fetched_utc"] for e in log["files"] if e["file"] == Path(path).name and e["sha256"] == digest), None)
    return dict(file=path, url=url, fetched_utc=when, sha256=digest)


def build(root=ROOT):
    root = Path(root)
    if sha256(root / SNAPSHOT) != SNAPSHOT_SHA256:
        raise GradeError(f"{SNAPSHOT} is not the file saved before kickoff. Saved picks must never change.")
    picks = [p for p in json.loads((root / SNAPSHOT).read_text())["picks"] if p["grade"] != "PASS"]
    snapfile, log = json.loads((root / SNAPS).read_text()), json.loads((root / FETCH_LOG).read_text())
    with gzip.open(root / STATS, "rt", encoding="utf-8", newline="") as f:
        stats = [r for r in csv.DictReader(f) if r["game_id"] == GAME]
    with open(root / GAMES, encoding="utf-8", newline="") as f:
        game = next((r for r in csv.DictReader(f) if r["game_id"] == GAME), None)
    if not game or not game["home_score"]:
        raise GradeError(f"{GAME}: no final score yet")
    graded = [grade_pick(p, stats, snapfile["players"]) for p in picks]
    return dict(game=GAME, market="Receiving yards", book="BetMGM",
                final={game["away_team"]: int(game["away_score"]), game["home_team"]: int(game["home_score"])},
                graded_by="scripts/grade_forward_props.py", stake=100, saved=SAVED,
                picks=graded, summary=summarize(graded),
                sources=dict(picks=dict(file=SNAPSHOT, sha256=SNAPSHOT_SHA256),
                             stats=source(root, STATS, STATS_URL, log), final_score=source(root, GAMES, GAMES_URL, log),
                             snaps=dict(file=SNAPS, **snapfile["source"])))


if __name__ == "__main__":
    out = build()
    (ROOT / OUT).write_text(json.dumps(out, indent=1, ensure_ascii=False) + "\n", encoding="utf-8")
    for g in out["picks"]:
        print(f"[{g['grade']}] {g['player']} {g['side']} {g['line']} ({g['odds']:+d}): {g['actual']} yds, {g['result']}, {g['profit']:+.2f}")
    print(out["summary"])

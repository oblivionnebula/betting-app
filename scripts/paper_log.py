"""W2c paper log for the football read (Practice only, no real bets). Rules: backtests/w2_preregistration.md.

Three commands (python3 scripts/paper_log.py ...):
  log --week N [--season S]  Reads data/football_read/<season>-week<NN>.json and APPENDS one entry per game and
                             market (who_wins, spread, total) to data/paper/football-picks.json: Strong + Lean picks
                             at the listed line and price, plus "No pick" entries. A pick whose kickoff is at or
                             before the logging time is refused. Append-only: existing entries are never edited;
                             a re-run for the same game + market is a no-op and says so. Each run that adds
                             entries also appends one record to the file's "runs" list saying where the lines came
                             from (read file + games.csv with sha256, and when games.csv was fetched if
                             data/nflverse/fetch_log.json lists this exact file; otherwise null, "not recorded").
  grade                      For logged picks with a final score in data/nflverse/games.csv, appends a separate grade
                             record (won / lost / push, profit per $100, closing-line value) to
                             data/paper/football-grades.json. The logged entries are never touched.
  record                     Writes data/paper/football-record.json: W-L-Push, win %, profit per $100 (total, per
                             market, Strong separately) and a CLV summary. Everything labelled "Practice".

Paper bets are graded at the LOGGED line and price (what we would have had when we picked), with the frozen
payout math imported from backtests/w2_football_read.py. Sample data only: zero EndzoneAPI / connector calls.

Times: every time written or compared is UTC. A clock or kickoff without a time zone is refused with a clear
error instead of being guessed (a naive time would be read as this computer's local time).

Line convention in the log: who_wins line = null (moneyline only); spread line = the picked team's handicap as a
sportsbook shows it (-1.5 = picked team favored by 1.5, +3.5 = picked team gets 3.5); total line = the total.
"""
import argparse, csv, datetime, hashlib, json, os, sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
sys.path.insert(0, os.path.join(ROOT, "backtests"))
from w2_football_read import payout  # noqa: E402  frozen payout math (risk $100; win pays 100*100/|odds| or odds)

VERSION = "w2-v1"
LABEL = "Practice"
MARKETS = ("who_wins", "spread", "total")
GRADED = ("Strong", "Lean")
DEFAULT_PRICE = -110.0  # pre-registration: spread/total price missing -> -110 (who-wins needs a real moneyline)
PICKS = os.path.join(ROOT, "data", "paper", "football-picks.json")
GRADES = os.path.join(ROOT, "data", "paper", "football-grades.json")
RECORD = os.path.join(ROOT, "data", "paper", "football-record.json")
GAMES = os.path.join(ROOT, "data", "nflverse", "games.csv")
READS = os.path.join(ROOT, "data", "football_read")


def now_utc():
    return datetime.datetime.now(datetime.timezone.utc)


def require_tz(t, what="time"):
    """Refuse a clock without a time zone: Python would silently treat it as local time and shift every stamp."""
    if t.tzinfo is None or t.utcoffset() is None:
        raise ValueError(f"{what} {t.isoformat()} has no time zone; pass a UTC time "
                         f"(e.g. datetime.datetime.now(datetime.timezone.utc)). Nothing written.")
    return t


def iso(t):
    return require_tz(t).astimezone(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def parse(s):
    """Parse a UTC stamp like 2026-12-04T01:15:00Z. Anything else (no Z, an offset, a date only) is refused."""
    try:
        return datetime.datetime.strptime(s, "%Y-%m-%dT%H:%M:%SZ").replace(tzinfo=datetime.timezone.utc)
    except (TypeError, ValueError):
        raise ValueError(f"time {s!r} is not UTC in the form 2026-12-04T01:15:00Z (no time zone = refused, "
                         f"not guessed). Nothing written.") from None


def load(path, key):
    if not os.path.exists(path):
        return {key: []}
    with open(path) as f:
        return json.load(f)


def save(path, obj):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    tmp = path + ".tmp"
    with open(tmp, "w") as f:
        json.dump(obj, f, indent=1)
        f.write("\n")
    os.replace(tmp, path)


def implied(odds):
    return -odds / (-odds + 100) if odds < 0 else 100 / (odds + 100)


def num(x):
    try:
        v = float(x)
    except (TypeError, ValueError):
        return None
    return None if v != v else v


def rel(path):
    p = os.path.abspath(path)
    return os.path.relpath(p, ROOT).replace(os.sep, "/") if p.startswith(ROOT + os.sep) else p


def file_ids(path):
    """sha256 and git blob hash (same as `git hash-object`) of a file, or None if it is missing."""
    if not os.path.exists(path):
        return None
    with open(path, "rb") as f:
        data = f.read()
    return dict(sha256=hashlib.sha256(data).hexdigest(),
                git_blob=hashlib.sha1(b"blob %d\0" % len(data) + data).hexdigest())


def logged_fetch_entry(games_path, sha):
    """(fetched_utc, note) from fetch_log.json (next to games.csv), but only if the log's sha256 for games.csv is
    this exact file's. Missing log, no entry, a different file or an unreadable time -> (None, None) (not
    recorded). note is the entry's own caveat (e.g. "Seeded by hand"); fetch_nflverse.py never writes one."""
    try:
        with open(os.path.join(os.path.dirname(games_path), "fetch_log.json")) as f:
            files = json.load(f).get("files", [])
        hit = [e for e in files if e.get("file") == os.path.basename(games_path) and e.get("sha256") == sha]
        if not (sha and hit):
            return None, None
        note = hit[-1].get("note")
        return iso(parse(hit[-1]["fetched_utc"])), (note.strip() or None) if isinstance(note, str) else None
    except (OSError, ValueError, AttributeError, TypeError, KeyError):
        return None, None


def logged_fetch_time(games_path, sha):
    """Just the fetched_utc of logged_fetch_entry (None = not recorded)."""
    return logged_fetch_entry(games_path, sha)[0]


def line_source(read_path, games_path, logged_at):
    """Where one logging run's lines came from. Goes in the picks file's "runs" list, never inside an entry."""
    gid = file_ids(games_path)
    fetched, fetch_note = logged_fetch_entry(games_path, gid and gid["sha256"])
    when = ("games_csv_fetched_utc = when fetch_nflverse.py downloaded this exact games.csv (from "
            "data/nflverse/fetch_log.json, matched by sha256), in UTC." if fetched else
            "games_csv_fetched_utc: not recorded (fetch_log.json has no download time for this exact games.csv).")
    if fetched and fetch_note:  # e.g. a time entered by hand: the run must say so, not look like a real download
        when += " Caveat copied from fetch_log.json for this entry: " + fetch_note
    return dict(logged_at=logged_at, line_source="nflverse games.csv (via the football read file)",
                read_file=rel(read_path), read_sha256=file_ids(read_path)["sha256"],
                games_csv=rel(games_path), games_csv_sha256=gid and gid["sha256"],
                games_csv_git_blob=gid and gid["git_blob"], games_csv_fetched_utc=fetched,
                note="Lines and prices were copied from read_file, which football_read.py built from games.csv. " + when)


# ================================================================ log
def entries_for_game(g, logged_at):
    """The three entries (who_wins, spread, total) for one game of the football read. Returns (entries, skipped)."""
    m, p = g.get("market") or {}, g["picks"]
    out, skipped = [], []
    for mk in MARKETS:
        pk = p[mk]
        strength = pk["strength"]
        e = dict(logged_at=logged_at, game_id=g["id"], season=g["season"], week=g["week"], kickoff=g["kickoff_utc"],
                 home=g["home"], away=g["away"], market=mk, side=None, line=None, price=None, strength=strength,
                 net=pk["net"], version=VERSION, label=LABEL, qb_warning=g.get("qb_warning"))
        if strength in GRADED and pk.get("note"):  # untested game (neutral site / playoff): the read gives no pick
            strength = e["strength"] = "No pick"
        if strength in GRADED:
            side = pk["pick"]
            if mk == "who_wins":
                price = num((m.get("moneyline") or {}).get(side))
                if price is None or price == 0:
                    skipped.append((g["id"], mk, "no moneyline listed, so no who-wins bet (pre-registration)"))
                    continue
                line = None
            elif mk == "spread":
                sp = num((m.get("spread") or {}).get("home_line"))  # nflverse spread_line: > 0 = home favored
                if sp is None:
                    skipped.append((g["id"], mk, "no spread line listed"))
                    continue
                line = -sp if side == g["home"] else sp
                price = num(((m.get("spread") or {}).get("odds") or {}).get(side))
            else:
                side = side.capitalize()
                line = num((m.get("total") or {}).get("line"))
                if line is None:
                    skipped.append((g["id"], mk, "no total line listed"))
                    continue
                price = num((m.get("total") or {}).get(f"{side.lower()}_odds"))
            if price is None or price == 0:
                price, e["price_note"] = DEFAULT_PRICE, "no price listed; -110 used (pre-registration)"
            e.update(side=side, line=line, price=price)
        out.append(e)
    return out, skipped


def log_week(season, week, read_path=None, picks_path=PICKS, now=None, games_path=GAMES):
    read_path = read_path or os.path.join(READS, f"{season}-week{week:02d}.json")
    with open(read_path) as f:
        read = json.load(f)
    if read.get("version") != VERSION:
        raise SystemExit(f"Read version is {read.get('version')!r}, expected {VERSION!r}. Nothing logged.")
    t = require_tz(now or now_utc(), "logging time")
    logged_at = iso(t)
    for g in read["games"]:
        parse(g["kickoff_utc"])  # refuse the whole run (before writing) if any kickoff has no time zone
    book = load(picks_path, "entries")
    book.setdefault("label", LABEL)
    book.setdefault("about", "Practice paper log of the W2 football read: saved before kickoff, never edited. "
                             "Not real bets.")
    have = {(e["game_id"], e["market"]) for e in book["entries"]}
    added, noop, refused, skipped = [], [], [], []
    for g in read["games"]:
        if parse(g["kickoff_utc"]) <= t:
            refused.append(g["id"])
            continue
        es, sk = entries_for_game(g, logged_at)
        skipped += sk
        for e in es:
            if (e["game_id"], e["market"]) in have:
                noop.append((e["game_id"], e["market"]))
            else:
                added.append(e)
    book["entries"] += added
    if added:
        run = line_source(read_path, games_path, logged_at)
        run.update(season=season, week=week, version=VERSION, entries_added=len(added))
        book.setdefault("runs", []).append(run)  # after "entries": earlier entries stay byte-for-byte the same
        save(picks_path, book)
    for gid in refused:
        print(f"REFUSED {gid}: kickoff is not after {logged_at}; picks are only saved before kickoff.")
    for gid, mk in noop:
        print(f"already logged {gid} {mk}: no change (entries are never edited).")
    for gid, mk, why in skipped:
        print(f"skipped {gid} {mk}: {why}.")
    print(f"logged {len(added)} new entries at {logged_at} ({len(noop)} already there, {len(refused)} games refused).")
    return dict(added=added, noop=noop, refused=refused, skipped=skipped)


# ================================================================ grade
def load_games(path=GAMES):
    with open(path, newline="") as f:
        return {r["game_id"]: r for r in csv.DictReader(f)}


def grade_entry(e, row):
    """Grade one logged pick against its final score, at the logged line and price. None if not final yet."""
    hs, aw = num(row.get("home_score")), num(row.get("away_score"))
    if hs is None or aw is None:
        return None
    side, line, price = e["side"], e["line"], e["price"]
    if e["market"] == "total":
        diff = (hs + aw - line) if side == "Over" else (line - hs - aw)
    else:
        margin = (hs - aw) if side == e["home"] else (aw - hs)
        diff = margin if e["market"] == "who_wins" else margin + line
    result = "won" if diff > 0 else ("lost" if diff < 0 else "push")
    profit = round(payout(price), 2) if result == "won" else (-100.0 if result == "lost" else 0.0)
    return dict(game_id=e["game_id"], market=e["market"], logged_at=e["logged_at"], side=side, strength=e["strength"],
                home_score=int(hs), away_score=int(aw), result=result, profit=profit, stake=100,
                clv=clv(e, row), label=LABEL, version=VERSION)


def clv(e, row):
    """Closing-line value: logged line/price vs the closing consensus line in games.csv (nflverse) after the game.
    Method: spread and total -> points better than the close for our side (spread: our handicap minus the closing
    handicap; Over: closing total minus ours; Under: ours minus closing). Who-wins (and spread/total when the
    line is unchanged) -> closing implied chance of our side's price minus the implied chance of our logged price,
    in percentage points (positive = we got a better price than the close). Not measurable -> "n/a"."""
    side, mk = e["side"], e["market"]
    out = dict(method=None, points=None, price_pp=None, closing_line=None, closing_price=None)
    if mk == "who_wins":
        cp = num(row.get("home_moneyline" if side == e["home"] else "away_moneyline"))
    elif mk == "spread":
        sp = num(row.get("spread_line"))
        if sp is not None:
            out["closing_line"] = -sp if side == e["home"] else sp
            out["points"] = round(e["line"] - out["closing_line"], 2)
        cp = num(row.get("home_spread_odds" if side == e["home"] else "away_spread_odds"))
    else:
        tl = num(row.get("total_line"))
        if tl is not None:
            out["closing_line"] = tl
            out["points"] = round((tl - e["line"]) if side == "Over" else (e["line"] - tl), 2)
        cp = num(row.get("over_odds" if side == "Over" else "under_odds"))
    out["closing_price"] = cp if cp else None
    same_line = mk == "who_wins" or out["points"] == 0
    if out["closing_price"] is not None and same_line:
        out["price_pp"] = round(100 * (implied(out["closing_price"]) - implied(e["price"])), 2)
    if out["points"] is None and out["price_pp"] is None:
        return "n/a"
    # unchanged line + closing price -> compared on price; unchanged line, no closing price -> 0 points (still counted)
    out["method"] = "price vs closing price" if out["price_pp"] is not None else "points vs closing line"
    return out


def grade_all(picks_path=PICKS, grades_path=GRADES, games_path=GAMES, now=None):
    book = load(picks_path, "entries")
    gb = load(grades_path, "grades")
    gb.setdefault("label", LABEL)
    gb.setdefault("about", "Grades for data/paper/football-picks.json, added after each final. Practice only.")
    done = {(g["game_id"], g["market"]) for g in gb["grades"]}
    graded_at = iso(require_tz(now or now_utc(), "grading time"))  # checked even when nothing is ready to grade
    games = load_games(games_path)
    new, pending = [], 0
    for e in book["entries"]:
        if e["strength"] not in GRADED or (e["game_id"], e["market"]) in done:
            continue
        row = games.get(e["game_id"])
        g = grade_entry(e, row) if row else None
        if g is None:
            pending += 1
            continue
        g["graded_at"] = graded_at
        new.append(g)
    gb["grades"] += new
    if new or not os.path.exists(grades_path):
        save(grades_path, gb)
    print(f"graded {len(new)} new picks ({len(done)} graded before, {pending} waiting for a final score).")
    return new


# ================================================================ record
def tally(gs):
    w = sum(g["result"] == "won" for g in gs)
    l = sum(g["result"] == "lost" for g in gs)
    p = sum(g["result"] == "push" for g in gs)
    prof = round(sum(g["profit"] for g in gs), 2)
    return dict(record=f"{w}-{l}-{p}", wins=w, losses=l, pushes=p,
                win_pct=(round(100 * w / (w + l), 1) if w + l else None),
                profit_per_100=prof, bets=len(gs))


def clv_summary(gs):
    """Closing-line value summary, in plain words:
    - avg_points: points better (+) or worse (-) than the closing line, averaged over EVERY graded spread/total bet
      with a closing line. A bet whose line did not move counts as 0 (we got the same line as the close), so it is
      in the average, not left out.
    - line_moved / line_unchanged: how many of those bets had a closing line different from / equal to ours.
      beat_close_points + worse_than_close_points = line_moved.
    - avg_price_pp: price better (+) or worse (-) than the closing price, in percentage points of implied chance,
      for bets compared on price: who-wins bets and spread/total bets whose line did not move (price_measured)."""
    ms = [g["clv"] for g in gs if isinstance(g["clv"], dict)]
    pts = [c["points"] for c in ms if c["points"] is not None]
    pp = [c["price_pp"] for c in ms if c["price_pp"] is not None]
    moved = [x for x in pts if x != 0]
    return dict(measured=len(ms), not_measurable=len(gs) - len(ms),
                points_measured=len(pts), line_moved=len(moved), line_unchanged=len(pts) - len(moved),
                avg_points=(round(sum(pts) / len(pts), 2) if pts else None),
                beat_close_points=sum(x > 0 for x in moved), worse_than_close_points=sum(x < 0 for x in moved),
                price_measured=len(pp), avg_price_pp=(round(sum(pp) / len(pp), 2) if pp else None),
                note="Positive = our logged line/price was better than the closing line. avg_points averages every "
                     "graded spread/total bet with a closing line; a line that did not move counts as 0. "
                     "line_moved = how many of those lines moved. n/a until picks are graded.")


def build_record(picks_path=PICKS, grades_path=GRADES, record_path=RECORD, now=None):
    entries = load(picks_path, "entries")["entries"]
    gs = load(grades_path, "grades")["grades"]
    bets = [e for e in entries if e["strength"] in GRADED]
    by_mk = {}
    for mk in MARKETS:
        mg = [g for g in gs if g["market"] == mk]
        by_mk[mk] = dict(tally(mg), strong=tally([g for g in mg if g["strength"] == "Strong"]), clv=clv_summary(mg),
                         logged=sum(e["market"] == mk for e in bets),
                         no_pick=sum(e["market"] == mk and e["strength"] not in GRADED for e in entries))
    rec = dict(label=LABEL, top_line="Practice picks. Not proven yet.", version=VERSION,
               updated=iso(require_tz(now or now_utc(), "record time")),
               about="Running paper record of the football read: saved before kickoff, graded after the final at the "
                     "saved line and price, $100 per pick. Practice only, no real bets.",
               since=(min(e["logged_at"] for e in entries) if entries else None),
               logged=len(bets), graded=len(gs), waiting=len(bets) - len(gs),
               no_pick=len(entries) - len(bets),
               total=tally(gs), strong=tally([g for g in gs if g["strength"] == "Strong"]),
               by_market=by_mk, clv=clv_summary(gs))
    save(record_path, rec)
    t = rec["total"]
    print(f"Practice record {t['record']} (win % {t['win_pct']}), profit per $100 {t['profit_per_100']:+.2f}; "
          f"{rec['logged']} picks logged, {rec['graded']} graded, {rec['waiting']} waiting.")
    return rec


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    sub = ap.add_subparsers(dest="cmd", required=True)
    lg = sub.add_parser("log")
    lg.add_argument("--week", type=int, required=True)
    lg.add_argument("--season", type=int, default=2026)
    sub.add_parser("grade")
    sub.add_parser("record")
    a = ap.parse_args(argv)
    if a.cmd == "log":
        log_week(a.season, a.week)
    elif a.cmd == "grade":
        grade_all()
    else:
        build_record()


if __name__ == "__main__":
    main()

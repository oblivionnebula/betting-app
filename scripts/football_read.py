"""W2b: the football read for UPCOMING games (Builder, 2026-11-30). Practice picks. Not proven yet.

Rules are frozen in backtests/w2_preregistration.md. Every factor, vote and strength comes from the shared
module scripts/football_factors.py (the same code the backtest uses), so the app shows exactly what was
tested. This file only picks the games, turns the numbers into plain football sentences, adds the market
check and the injury notes, and writes the JSON. It never changes a lean.

Free data only, zero EndzoneAPI / connector calls, no keys:
  data/nflverse/games.csv                          schedule, listed QBs, rest, roof, closing/consensus lines
  data/nflverse/cache/play_by_play_<year>.csv.gz   nflverse play-by-play 2009..season (downloaded if missing)
  data/nflverse/injuries_<season>.csv              nflverse injury report (scripts/fetch_nflverse.py). Notes only:
                                                   injuries never count (pre-registration, factor 8).
  data/stadiums.json                               travel distance
Wind: games.csv wind only. If it isn't known yet the wind factor gives no lean and the JSON says
"wind not known yet" (the app's Open-Meteo forecast can fill it later). This script never calls Open-Meteo.

  data/nflverse/cache/play_by_play_<season>.csv.gz is downloaded again when older than 12 hours (--refresh-hours,
                                                   --no-refresh); past seasons stay cached.
  research/<season>-week<NN>-notes.json            optional Researcher notes (QB/injury/news, each with a source).
                                                   Text only, never counted; notes without source_url are dropped.

Usage: python3 scripts/football_read.py [--season 2026] [--week 13] [--today YYYY-MM-DD] [--no-refresh]
                                        [--version w2-v1|w2-v1.1|w2-v1.2]
       (default week = the earliest week that still has an unplayed game on or after today)
Writes: data/football_read/<season>-week<NN>.json            (w2-v1, the default)
        data/football_read/<season>-week<NN>-v1.1.json       (w2-v1.1: starting QB from qualifying sourced notes
                                                              when they disagree with nflverse; rule frozen in
                                                              backtests/w2_v1_1_preregistration.md, scripts/qb_sources.py)
        data/football_read/<season>-week<NN>-v1.2.json       (w2-v1.2: v1.1, plus history uses the QB who actually
                                                              played each completed game (most dropbacks in play-by-
                                                              play); rule frozen in backtests/w2_v1_2_preregistration.md,
                                                              scripts/actual_qb.py)
"""
import argparse, datetime, decimal, json, math, os, re, sys, time, urllib.request
from zoneinfo import ZoneInfo

import pandas as pd

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "scripts"))
import football_factors as ff  # noqa: E402
import qb_sources as qs  # noqa: E402  w2-v1.1 starting-QB source rule
import actual_qb as aq  # noqa: E402  w2-v1.2 actual-QB history rule

NV = os.path.join(ROOT, "data", "nflverse")
CACHE = os.path.join(NV, "cache")
BASE = "https://github.com/nflverse/nflverse-data/releases/download"
PBP_FIRST = 2009
REFRESH_HOURS = 12  # current-season play-by-play older than this is downloaded again
NOTES_TYPES = ("qb", "injury", "news")
QB_CAVEAT = "Listed starter from nflverse schedule; confirm in news."
QB_CAVEAT_V11 = "QB from the nflverse list, or from sourced news where it disagrees; confirm before kickoff."
VERSIONS = (ff.VERSION, qs.VERSION, aq.VERSION)
NOTE_VERSIONS = (qs.VERSION, aq.VERSION)  # versions that apply the v1.1 sourced-QB-note rule to the game being read
ET = ZoneInfo("America/New_York")
LABEL = "Practice"
TOP_LINE = "Practice picks. Not proven yet."
INJ_SOURCE = "Source: nflverse injury report"
BANNED = re.compile(r"\b(lock|locks|guaranteed|guarantee|free money)\b", re.I)

TEAMS = {"ARI": "Arizona Cardinals", "ATL": "Atlanta Falcons", "BAL": "Baltimore Ravens", "BUF": "Buffalo Bills",
         "CAR": "Carolina Panthers", "CHI": "Chicago Bears", "CIN": "Cincinnati Bengals", "CLE": "Cleveland Browns",
         "DAL": "Dallas Cowboys", "DEN": "Denver Broncos", "DET": "Detroit Lions", "GB": "Green Bay Packers",
         "HOU": "Houston Texans", "IND": "Indianapolis Colts", "JAX": "Jacksonville Jaguars",
         "KC": "Kansas City Chiefs", "LV": "Las Vegas Raiders", "LAC": "Los Angeles Chargers",
         "LA": "Los Angeles Rams", "MIA": "Miami Dolphins", "MIN": "Minnesota Vikings", "NE": "New England Patriots",
         "NO": "New Orleans Saints", "NYG": "New York Giants", "NYJ": "New York Jets",
         "PHI": "Philadelphia Eagles", "PIT": "Pittsburgh Steelers", "SF": "San Francisco 49ers",
         "SEA": "Seattle Seahawks", "TB": "Tampa Bay Buccaneers", "TEN": "Tennessee Titans",
         "WAS": "Washington Commanders"}


# ================================================================ small helpers
def nick(code):
    return TEAMS.get(code, code).split()[-1]


def ok(x):
    return x is not None and not (isinstance(x, float) and math.isnan(x))


def r4(x):
    return None if not ok(x) else round(float(x), 4)


def sg(x, d=2):
    """Signed number with a true minus sign: +0.12 / −0.05."""
    s = f"{abs(x):.{d}f}"
    return ("−" if round(x, d) < 0 else "+") + s


def sg_even(x, d=2):
    """Like sg, but a value that rounds to zero reads "even" (never "+0.00"). Halves round away from zero
    (per-game margins over 8 games are often exact halves like 0.125, which plain rounding turns into 0.12)."""
    q = float(decimal.Decimal(repr(float(x))).quantize(decimal.Decimal(1).scaleb(-d), decimal.ROUND_HALF_UP))
    return "even" if q == 0 else sg(q, d)


def cap(s):
    return s[:1].upper() + s[1:]


def pct(x):
    return f"{round(100 * x)}%"


def ordinal(n):
    return f"{n}{'th' if 10 <= n % 100 <= 20 else {1: 'st', 2: 'nd', 3: 'rd'}.get(n % 10, 'th')}"


def val(row, k):
    v = row.get(k)
    return v if ok(v) and v != "" else None


def implied(odds):
    return -odds / (-odds + 100) if odds < 0 else 100 / (odds + 100)


def no_vig(a, b):
    """No-vig chance of side a, from two American prices."""
    if not (ok(a) and ok(b)) or a == 0 or b == 0:
        return None
    return implied(a) / (implied(a) + implied(b))


def kickoff(row):
    t = row.get("gametime") or "13:00"
    et = datetime.datetime.strptime(f"{row['gameday']} {t}", "%Y-%m-%d %H:%M").replace(tzinfo=ET)
    return et.astimezone(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:00Z"), et.strftime("%a %b %-d, %-I:%M %p ET")


# ================================================================ data
def iso_day(x):
    """A gameday as a plain 'YYYY-MM-DD' string. football_factors compares dates as text, so this must hold."""
    s = x.strftime("%Y-%m-%d") if hasattr(x, "strftime") else str(x)
    assert re.fullmatch(r"\d{4}-\d{2}-\d{2}", s), f"gameday not YYYY-MM-DD: {x!r}"
    return s


def cached(name, url, max_age_hours=None, now=None):
    """Path to a cached download. Past seasons: download once, keep forever. With max_age_hours (the current
    season, which grows every week) the file is downloaded again when it is older than that. If a refresh
    fails, the old file is kept and a warning printed."""
    p = os.path.join(CACHE, name)
    if os.path.exists(p):
        if max_age_hours is None:
            return p
        age = (now if now is not None else time.time()) - os.path.getmtime(p)
        if age < max_age_hours * 3600:
            return p
    os.makedirs(CACHE, exist_ok=True)
    tmp = p + ".part"
    try:
        urllib.request.urlretrieve(url, tmp)
        os.replace(tmp, p)
    except Exception as e:  # noqa: BLE001
        if os.path.exists(tmp):
            os.remove(tmp)
        if not os.path.exists(p):
            raise
        print(f"WARNING: could not refresh {name} ({e}); using the cached copy.", file=sys.stderr)
    return p


def pbp_sources(season, refresh_hours=REFRESH_HOURS):
    """(file name, url, max age in hours) per play-by-play year: only the current season gets a max age."""
    return [(f"play_by_play_{y}.csv.gz", f"{BASE}/pbp/play_by_play_{y}.csv.gz",
             refresh_hours if y == season else None) for y in range(PBP_FIRST, season + 1)]


def load_inputs(season, refresh_hours=REFRESH_HOURS, with_v12=False):
    """Everything the shared factor code needs, built the way football_factors.py documents for live use.
    The current season's play-by-play is re-downloaded when the cached copy is older than refresh_hours
    (None = never); past seasons stay cached. with_v12=True also builds the w2-v1.2 history (actual QB of each
    completed game from play-by-play, scripts/actual_qb.py) as inputs['hist_v12'] and its table as
    inputs['actual_qb']."""
    games = ff.prepare_games(pd.read_csv(os.path.join(NV, "games.csv"), low_memory=False))
    pbp = pd.concat([ff.load_pbp_csv(cached(*src)) for src in pbp_sources(season, refresh_hours)],
                    ignore_index=True)
    hist = ff.build_history(ff.build_team_games(games, pbp), ff.build_qb_starts(games, pbp))
    extra = {}
    if with_v12:
        extra["hist_v12"], extra["actual_qb"] = aq.build_history(games, pbp)
    seasons = sorted(set(int(s) for s in games.season.unique() if PBP_FIRST < s <= season))
    baselines = {S: ff.league_baselines(games, pbp, S) for S in seasons}
    del pbp
    stadiums = json.load(open(os.path.join(ROOT, "data", "stadiums.json")))
    qb_names = {}
    for side in ("home", "away"):
        for qid, name in zip(games[f"{side}_qb_id"], games[f"{side}_qb_name"]):
            if isinstance(qid, str) and isinstance(name, str):
                qb_names[qid] = name  # games are sorted oldest first, so the latest spelling wins
    return dict(games=games, hist=hist, baselines=baselines, stadiums=stadiums, qb_names=qb_names, ranks={},
                **extra)


def load_injuries(season):
    """{team: (report_week, DataFrame of that week's Out/Doubtful)} or None if the file isn't there."""
    p = os.path.join(NV, f"injuries_{season}.csv")
    if not os.path.exists(p):
        return None
    d = pd.read_csv(p, low_memory=False)
    d["team"] = d["team"].map(ff.fix_team)
    return d


def injury_notes(inj, team, week, season):
    if inj is None:
        return dict(available=False, note=f"nflverse injuries_{season}.csv not available; no injury notes.")
    t = inj[(inj.team == team) & (inj.week <= week)]
    if t.empty:
        return dict(available=False, note=f"No {nick(team)} rows in the nflverse injury report yet.")
    wk = int(t.week.max())
    t = t[(t.week == wk) & t.report_status.isin(["Out", "Doubtful"])]
    players = [dict(name=r.full_name, position=(r.position if isinstance(r.position, str) else None),
                    status=r.report_status,
                    injury=(r.report_primary_injury if isinstance(r.report_primary_injury, str) else None))
               for r in t.sort_values(["report_status", "position", "full_name"]).itertuples()]
    stale = "" if wk == week else f" That is last week's report; this week's isn't out yet."
    return dict(available=True, report_week=wk, players=players,
                note=f"Week {wk} report (latest in the file).{stale} Notes only: injuries never change the pick.",
                source=INJ_SOURCE)


def notes_path(season, week):
    return os.path.join(ROOT, "research", f"{season}-week{week:02d}-notes.json")


NOTES_NOTE_V11 = ("Sourced notes are text only, except a sourced starting-QB change: when a linked note names a "
                  "different starting QB than the schedule list, the read uses that QB.")


def load_notes(season, week, path=None, version=ff.VERSION, qb_names=()):
    """Researcher's sourced QB/injury/news notes: (status dict, {game_id: [note, ...]}).
    Text only in w2-v1: notes never count. In w2-v1.1 a qualifying sourced starting-QB note replaces the QB input
    (scripts/qb_sources.py); the status wording says so. A note without a source_url is dropped. The URL is kept only as
    `source_url` in the JSON (the app must not show raw URLs). qb_names: exact nflverse QB names that may contain a
    banned word (e.g. "Drew Lock"); see banned_in."""
    path = path or notes_path(season, week)
    rel = os.path.relpath(path, ROOT)
    if not os.path.exists(path):
        return dict(available=False, file=rel, note="No research notes file for this week."), {}
    with open(path) as f:
        d = json.load(f)
    if d.get("season") != season or d.get("week") != week:
        return dict(available=False, file=rel, note=f"Notes file is for season {d.get('season')} week "
                    f"{d.get('week')}, not this week; skipped."), {}
    out, dropped, banned = {}, 0, []
    for gid, notes in (d.get("games") or {}).items():
        for n in notes or []:
            url = n.get("source_url")
            if not (isinstance(url, str) and url.startswith(("http://", "https://")) and n.get("text")):
                dropped += 1
                continue
            if banned_in(f"{n.get('text')} {n.get('source_name') or ''} {url}", qb_names):
                banned.append(f"{gid} {n.get('team')} {n.get('type')}")  # reword in the notes file to keep it
                continue
            out.setdefault(gid, []).append(dict(
                team=ff.fix_team(n.get("team")) if n.get("team") else None,
                type=n.get("type") if n.get("type") in NOTES_TYPES else "news",
                text=str(n["text"]), source_name=n.get("source_name") or "source", source_url=url,
                conflicts_with_listed_qb=n.get("conflicts_with_listed_qb") is True,
                **({"starter_name": n["starter_name"].strip()} if isinstance(n.get("starter_name"), str)
                   and n["starter_name"].strip() else {})))
    if banned:
        print(f"WARNING: dropped {len(banned)} note(s) with a banned word (reword them): {', '.join(banned)}",
              file=sys.stderr)
    return dict(available=True, file=rel, checked=d.get("checked"), dropped_without_source=dropped,
                dropped_banned_words=banned,
                note=("Sourced notes from the Researcher. Text only: notes never change a pick." if version == ff.VERSION
                      else NOTES_NOTE_V11)), out


# ================================================================ sentences (real numbers only)
def usual_words(prev_qbs, usual, played=False):
    """How often the usual starter started recently, worded truthfully (ties included). played=True (w2-v1.2):
    history counts the QB who played most (most dropbacks), so the wording says "played QB", not "started"."""
    ids = [q for q in prev_qbs or [] if ok(q)]
    n, m = sum(q == usual for q in ids), len(ids)
    if not m:
        return "their usual starter"
    verb = "played most at QB in" if played else "started"
    if n * 2 > m:
        return f"who {verb} {n} of their last {m} games"
    return (f"who {verb} {n} of their last {m} games (a split; he {'played' if played else 'started'} more "
            f"recently, so he counts as usual)")


def with_sources(text, notes):
    """Name the sources of matching QB notes. Neutral wording: a note may disagree with the nflverse listed
    starter, so this never claims the source confirms the sentence."""
    names = list(dict.fromkeys(n["source_name"] for n in notes or []))
    return text + (f" QB news (see notes): {'; '.join(names)}." if names else "")


def factor_sentence(f, H, A, hq_name, aq_name, rd, qb_names, qb_notes=None, qb_src=None, played=False):
    """qb_src (w2-v1.1 and v1.2): {team: qb_sources record}; changes only the QB sentence's wording.
    played (w2-v1.2): the usual starter comes from who actually played, so say so."""
    k, x, lean = f["key"], f["inputs"], f["lean"]
    h, a = nick(H), nick(A)
    side_team = h if lean > 0 else a
    if k == "qb_change":
        hu, au = x["home_usual"], x["away_usual"]
        qn = qb_notes or {}
        src = qb_src or {}
        noted = any(r["used"] == "research_note" for r in src.values())
        cav = QB_CAVEAT_V11 if qb_src is not None else QB_CAVEAT
        if lean:
            t, qb, usual, side = (A, aq_name, au, "away") if lean > 0 else (H, hq_name, hu, "home")
            prev = (rd.get(side) or {}).get("prev_qbs")
            who = (f"Sourced news ({src[t]['source_name']}) names {qb} as the {nick(t)} starter"
                   if (src.get(t) or {}).get("used") == "research_note" else
                   f"{nick(t)} list {qb or 'a different QB'} as their starter")
            return with_sources(
                f"{who}, not {qb_names.get(usual, 'their usual starter')}, "
                f"{usual_words(prev, usual, played)}. {cav}", qn.get(t))
        both = (qn.get(H) or []) + (qn.get(A) or [])
        if not ok(x["home_qb"]) or not ok(x["away_qb"]) or not ok(hu) or not ok(au):
            return with_sources("Starting QB not listed yet for one or both teams.", both)
        hc, ac = x["home_qb"] != hu, x["away_qb"] != au
        verb = "have" if noted else "list"
        if hc and ac:
            return with_sources(f"Both teams {verb} a different QB from their usual starter ({hq_name}, {aq_name}); "
                                f"no lean. {cav}", both)
        return with_sources(f"Both teams {verb} their usual QB: {hq_name} for the {h}, {aq_name} for the {a}. "
                            f"{cav}", both)
    if k == "epa_matchup":
        if f["value"] is None:
            return "Not enough play-by-play yet for EPA per play."
        return (f"Last 10 games, EPA per play: {h} offense {sg(x['home_off'])}, defense allows {sg(x['home_def'])}; "
                f"{a} offense {sg(x['away_off'])}, defense allows {sg(x['away_def'])}. "
                + (f"Edge {side_team} by {abs(f['value']):.2f} a play." if lean else
                   f"Gap {abs(f['value']):.2f} a play, under the 0.05 needed."))
    if k == "yards_per_play":
        if f["value"] is None:
            return "Not enough play-by-play yet for yards per play."
        return (f"Last 10 games: {h} gain {x['home_off']:.1f} yards a play and allow {x['home_def']:.1f}; "
                f"{a} gain {x['away_off']:.1f} and allow {x['away_def']:.1f}. "
                + (f"Edge {side_team} by {abs(f['value']):.1f} yards." if lean else
                   f"Gap {abs(f['value']):.1f} yards, under the 0.4 needed."))
    if k == "turnovers":
        if f["value"] is None:
            return "Not enough games yet for turnover margin."
        return (f"Turnover margin per game, last 8: {h} {sg_even(x['home_margin'])}, {a} {sg_even(x['away_margin'])}."
                + ("" if lean else " Too close to call (needs 0.5)."))
    if k == "red_zone_side":
        if f["value"] is None:
            return "Fewer than 10 red-zone trips for a team in its last 10 games; no lean."
        return (f"Red-zone TD rate, last 10 games: {h} score on {pct(x['home_off'])} and allow {pct(x['home_def'])}; "
                f"{a} score on {pct(x['away_off'])} and allow {pct(x['away_def'])}."
                + (f" Edge {side_team}." if lean else " Too close to call."))
    if k == "red_zone_total":
        if f["value"] is None:
            return "Fewer than 10 red-zone trips for a team in its last 10 games; no lean."
        avg = (x["home_off"] + x["home_def"] + x["away_off"] + x["away_def"]) / 4
        return (f"Red-zone TD rates in this matchup average {pct(avg)}, vs {pct(x['league'])} league-wide last season."
                + (" More touchdowns, fewer field goals." if lean > 0 else
                   " More field goals, fewer touchdowns." if lean < 0 else " Close to average."))
    if k == "recent_form":
        if f["value"] is None:
            return "Not enough games yet for recent form."
        return (f"Point differential per game, last 5: {h} {sg(x['home_pd5'], 1)}, {a} {sg(x['away_pd5'], 1)}."
                + (f" Edge {side_team}." if lean else " Too close to call (needs 5 points)."))
    if k == "qb_form_side":
        hq, aq = rd["home_qb"], rd["away_qb"]
        if f["value"] is None:
            miss = [n or "listed QB" for n, q in ((hq_name, hq), (aq_name, aq)) if q["db_epa"] is None]
            return f"{' and '.join(miss)}: fewer than 2 recent starts, so no QB form lean."
        return (f"EPA per dropback, own last 4 starts: {hq_name} {sg(x['home_db'])}, {aq_name} {sg(x['away_db'])}."
                + (f" Edge {hq_name if lean > 0 else aq_name}." if lean else " Too close to call (needs 0.10)."))
    if k == "qb_form_total":
        if not (ok(x["home_db"]) and ok(x["away_db"])):
            return "One QB has fewer than 2 recent starts, so no QB form lean on the total."
        return (f"League average last season: {sg(x['league'])} EPA a dropback. "
                + ("Both QBs are 0.10+ above it." if lean > 0 else "Both QBs are 0.10+ below it." if lean < 0 else
                   "The two QBs aren't both well above or both well below it."))
    if k == "rest_travel":
        bits = []
        if ok(x["miles"]):
            bits.append(f"{a} travel {x['miles']:,.0f} miles ({x['zones']} time zone{'s' if x['zones'] != 1 else ''})")
        if ok(x["home_rest"]) and ok(x["away_rest"]):
            bits.append(f"rest: {h} {int(x['home_rest'])} days, {a} {int(x['away_rest'])}")
        s = cap("; ".join(bits)) if bits else "Rest and travel not known"
        why = []
        if x["travel"]:
            why.append(f"long trip for the {a}")
        if x["rest"] > 0:
            why.append(f"short week for the {a}")
        elif x["rest"] < 0:
            why.append(f"short week for the {h}")
        return s + "." + (f" {cap(', '.join(why))}; edge {side_team}." if lean else
                          (f" {cap(', '.join(why))}, cancels out." if why else " No short week or long trip."))
    if k == "scoring_pace":
        if not ok(x["total_line"]):
            return "No total line yet, so no scoring-pace lean."
        if f["value"] is None:
            return "Not enough games yet for scoring pace."
        return (f"Last 10 games: {h} score {x['home_pf']:.1f} and allow {x['home_pa']:.1f}; {a} score "
                f"{x['away_pf']:.1f} and allow {x['away_pa']:.1f}. That points to {x['expected_points']:.1f}, "
                f"vs the line of {x['total_line']:g}." + ("" if lean else " Within 3 points of the line."))
    if k == "epa_total":
        if f["value"] is None:
            return "Not enough play-by-play yet for the EPA total."
        return (f"Both offenses vs both defenses average {sg(f['value'])} EPA a play compared with league average."
                + (" Offenses have the upper hand." if lean > 0 else " Defenses have the upper hand." if lean < 0
                   else " Close to average (needs 0.03)."))
    if k == "wind":
        roof = x["roof"]
        if isinstance(roof, str) and roof in ("dome", "closed"):
            return "Indoor game: wind doesn't matter."
        if f["value"] is None:
            return "Wind not known yet."
        return (f"Wind {f['value']:.0f} mph at kickoff: 15+ mph makes passing and kicking harder." if lean else
                f"Wind {f['value']:.0f} mph, under the 15 mph cut.")
    if k == "defense_strength":
        hr, ar = x["home_rank"], x["away_rank"]
        if not (ok(hr) and ok(ar)):
            return "Defense rank not available for one team."
        return (f"Defense rank by EPA allowed, last 10 games: {h} {ordinal(hr)}, {a} {ordinal(ar)} of 32."
                + (" Two top-10 defenses." if lean < 0 else " Two bottom-10 defenses." if lean > 0 else ""))
    return ""


# "Could this happen because..." templates. Each is tied to one factor and only re-uses that factor's numbers.
def win_line(f, team_code, H, A, hq_name, aq_name):
    """One 'how this pick wins' bullet for the side of `team_code` (also used, from the other side, as 'how it loses')."""
    k, x, v = f["key"], f["inputs"], f["value"]
    me, op = nick(team_code), nick(A if team_code == H else H)
    home = team_code == H
    if k == "qb_change":
        qb = aq_name if home else hq_name
        return f"If the {op}' change at QB ({qb or 'new starter'}) leads to stalled drives, the {me} control the game."
    if k == "epa_matchup":
        return f"If the {me} keep their {abs(v):.2f} EPA-a-play edge from the last 10 games, they move the ball better snap for snap."
    if k == "yards_per_play":
        return f"If the {me} keep out-gaining teams per play ({abs(v):.1f} yards better in this matchup), long drives add up."
    if k == "turnovers":
        m, o = (x["home_margin"], x["away_margin"]) if home else (x["away_margin"], x["home_margin"])
        mt = "even" if sg_even(m) == "even" else f"{sg_even(m)} a game"
        return (f"If the {me} keep their turnover edge ({mt} over their last 8, vs {sg_even(o)} for the {op}), "
                f"they get extra possessions.")
    if k == "red_zone_side":
        r, d = (x["home_off"], x["home_def"]) if home else (x["away_off"], x["away_def"])
        return (f"If the {me} keep their red-zone edge (TDs on {pct(r)} of trips, allowing {pct(d)}), "
                f"field goals won't keep the {op} close.")
    if k == "recent_form":
        p = x["home_pd5"] if home else x["away_pd5"]
        return f"If the {me} play like their last 5 games ({sg(p, 1)} points a game), they stay ahead."
    if k == "qb_form_side":
        qb, d = (hq_name, x["home_db"]) if home else (aq_name, x["away_db"])
        return f"If {qb} keeps up his {sg(d)} EPA a dropback from his last 4 starts, the {me}' passing game carries them."
    if k == "rest_travel":
        # who carries the burden: travel is always the away team's; rest is whichever side has the short week
        burden = (["long trip"] if x["travel"] and home else []) + (["short week"] if x["rest"] != 0 else [])
        return f"If the {op}' {' and '.join(burden) or 'schedule'} shows late in the game, the {me} have fresher legs."
    return None


def total_line_text(f, over, line):
    k, x, v = f["key"], f["inputs"], f["value"]
    L = f"{line:g}" if ok(line) else "the line"
    if k == "red_zone_total":
        return ("If both teams keep finishing red-zone trips with touchdowns, the points pile up past " + L + "."
                if over else "If red-zone trips keep ending in field goals, the score stays under " + L + ".")
    if k == "qb_form_total":
        return ("If both QBs keep playing well above league average per dropback, both offenses score."
                if over else "If both QBs keep struggling per dropback, drives stall on both sides.")
    if k == "scoring_pace":
        return (f"If both teams score and allow points like their last 10 games (about {x['expected_points']:.1f} total), "
                f"it lands {'over' if over else 'under'} {L}.")
    if k == "epa_total":
        return ("If these offenses keep beating these defenses per play like the last 10 games, scoring goes up."
                if over else "If these defenses keep winning per play like the last 10 games, scoring stays low.")
    if k == "wind":
        return f"If the {v:.0f} mph wind limits deep passes and long kicks, scoring drops."
    if k == "defense_strength":
        return ("If two bottom-10 defenses play to form, both offenses move the ball."
                if over else "If two top-10 defenses play to form, long scoring drives are rare.")
    return None


# ================================================================ market check
def market(row, H, A):
    hml, aml = val(row, "home_moneyline"), val(row, "away_moneyline")
    sp, tl = val(row, "spread_line"), val(row, "total_line")
    nv_h = no_vig(hml, aml)
    oo, uo = val(row, "over_odds"), val(row, "under_odds")
    nv_o = no_vig(oo, uo)
    fav = None
    if nv_h is not None and abs(nv_h - 0.5) > 1e-9:
        fav = H if nv_h > 0.5 else A
    elif nv_h is None and ok(sp) and sp != 0:
        fav = H if sp > 0 else A
    if ok(sp):
        sp_text = (f"{nick(H)} favored by {abs(sp):g}" if sp > 0 else f"{nick(A)} favored by {abs(sp):g}" if sp < 0
                   else "Pick'em (no points)")
    else:
        sp_text = None
    return dict(source="nflverse games.csv consensus line (sample data for practice)",
                moneyline={H: hml, A: aml},
                no_vig_win_chance=(None if nv_h is None else {H: round(nv_h, 3), A: round(1 - nv_h, 3)}),
                spread=dict(home_line=sp, text=sp_text, odds={H: val(row, "home_spread_odds"),
                                                              A: val(row, "away_spread_odds")}),
                total=dict(line=tl, over_odds=oo, under_odds=uo,
                           no_vig=(None if nv_o is None else dict(over=round(nv_o, 3), under=round(1 - nv_o, 3)))),
                favorite=fav, available=any(ok(z) for z in (hml, aml, sp, tl)))


def side_check(pick, m):
    if not m["available"]:
        return "No market line in games.csv yet."
    fav = m["favorite"]
    if fav is None:
        return "The market sees it as a coin flip."
    if pick is None:
        return f"No football pick. The market favors the {nick(fav)}."
    return "The market agrees." if pick == fav else f"The market disagrees: it favors the {nick(fav)}."


def total_check(pick, m):
    t = m["total"]
    if not ok(t["line"]):
        return "No total line in games.csv yet."
    nv = t["no_vig"]
    lean = None if nv is None or abs(nv["over"] - 0.5) < 0.005 else ("over" if nv["over"] > 0.5 else "under")
    if pick is None:
        return ("No football pick." + (f" The market leans {lean.capitalize()}." if lean else
                                       " The market prices Over and Under about even."))
    if lean is None:
        return f"The market prices Over and Under about even at {t['line']:g}."
    return "The market agrees." if lean == pick else f"The market disagrees: it favors the {lean.capitalize()}."


def spread_words(pick, H, sp):
    if not ok(sp):
        return "No spread line yet."
    line = sp if pick == H else -sp  # points the picked team is favored by
    me = nick(pick)
    if line > 0:
        return f"The {me} need to win by more than {line:g}."
    if line < 0:
        return f"The {me} cover if they win or lose by less than {abs(line):g}."
    return f"The {me} need to win (pick'em)."


# ================================================================ one game
def qb_warning(notes, H, A, hq_name, aq_name):
    """Plain warning when a sourced QB note conflicts with the listed QB. Text only: votes never change."""
    names = [(hq_name if t == H else aq_name) or f"the listed {nick(t)} QB"
             for t in (H, A) if any(n["type"] == "qb" and n["team"] == t and n.get("conflicts_with_listed_qb")
                                    for n in notes or [])]
    if not names:
        return None
    return (f"Sourced news says {' and '.join(names)} may not start; this read still uses the listed QB "
            f"(frozen rules), so treat it with extra caution.")


def read_row(row, inputs, inj=None, notes=None, version=ff.VERSION):
    """The full football read for one games.csv row (dict). Leans/nets come only from ff.read_game.
    `notes` = this game's sourced research notes. w2-v1: text only, never counted. w2-v1.1: a qualifying QB
    note (scripts/qb_sources.py) replaces nflverse's listed starting QB before ff.read_game; nothing else."""
    assert version in VERSIONS, f"unknown version {version!r}"
    row = dict(row)
    row["gameday"] = day = iso_day(row["gameday"])
    row["home_team"], row["away_team"] = ff.fix_team(row["home_team"]), ff.fix_team(row["away_team"])
    qb_src = None
    if version in NOTE_VERSIONS:
        if "qb_name_index" not in inputs:
            inputs["qb_name_index"] = qs.name_index(inputs["games"])
        row, qb_src = qs.apply(row, notes, inputs["qb_name_index"])
    season = int(row["season"])
    v12 = version == aq.VERSION
    if v12:
        assert "hist_v12" in inputs, "w2-v1.2 needs load_inputs(..., with_v12=True)"
    hist = inputs["hist_v12"] if v12 else inputs["hist"]
    rk = inputs.setdefault("ranks_v12", {}) if v12 else inputs["ranks"]
    ranks = rk.get(day)
    if ranks is None:
        ranks = rk[day] = ff.defense_ranks(hist, day)
    rd = ff.read_game(row, hist, inputs["baselines"].get(season), inputs["stadiums"], ranks=ranks)
    H, A = ff.fix_team(row["home_team"]), ff.fix_team(row["away_team"])
    qbn = inputs["qb_names"]
    hq_name = val(row, "home_qb_name") or qbn.get(val(row, "home_qb_id"))
    aq_name = val(row, "away_qb_name") or qbn.get(val(row, "away_qb_id"))
    tested = row.get("game_type") == "REG" and row.get("location") == "Home"
    notes = list(notes or [])
    qb_notes = {}
    for n in notes:
        if n["type"] == "qb" and n["team"] in (H, A):
            qb_notes.setdefault(n["team"], []).append(n)

    factors, even = [], {"side": 0, "total": 0}
    for f in rd["factors"]:
        lean = (None if f["lean"] == 0 else (H if f["lean"] > 0 else A) if f["market"] == "side"
                else ("Over" if f["lean"] > 0 else "Under"))
        if lean is None:
            even[f["market"]] += 1
        fd = dict(id=f["id"], key=f["key"], name=f["name"], market=f["market"], counts=True, lean=lean,
                  value=r4(f["value"]), numbers={k: (r4(v) if isinstance(v, (int, float)) else v)
                                                 for k, v in f["inputs"].items()},
                  sentence=factor_sentence(f, H, A, hq_name, aq_name, rd, qbn, qb_notes, qb_src, played=v12))
        if f["key"] == "qb_change" and qb_notes:
            fd["sources"] = [dict(team=n["team"], source_name=n["source_name"], source_url=n["source_url"])
                             for t in (H, A) for n in qb_notes.get(t, [])]
        factors.append(fd)
    wind_known = ok(val(row, "wind"))
    roof = val(row, "roof")
    context = [dict(kind="home_field", counts=False,
                    text=(f"{nick(H)} at home. Not counted: the line already prices home field." if tested
                          else "Neutral site: no home field."))]
    if not (isinstance(roof, str) and roof in ("dome", "closed")) and not wind_known:
        context.append(dict(kind="weather", counts=False,
                            text="Wind not known yet; the app's live forecast can fill it in. Rain/snow never count."))

    m = market(row, H, A)
    side_pick = {"home": H, "away": A}.get(rd["side_pick"]) if tested else None
    total_pick = rd["total_pick"] if tested else None
    side_s = rd["side_strength"] if tested else "No pick"
    total_s = rd["total_strength"] if tested else "No pick"

    wins, loses = [], []
    if side_pick:
        lv = 1 if side_pick == H else -1
        sup = [f for f in rd["factors"] if f["market"] == "side" and f["lean"] == lv]
        opp = [f for f in rd["factors"] if f["market"] == "side" and f["lean"] == -lv]
        wins = [t for t in (win_line(f, side_pick, H, A, hq_name, aq_name) for f in sup) if t][:2]
        other = A if side_pick == H else H
        lo = [t for t in (win_line(f, other, H, A, hq_name, aq_name) for f in opp) if t][:1]
        loses = lo or [f"Turnovers and big plays can swing any game, and the market's price may already include "
                       f"the {nick(side_pick)}' edges."]
    twins, tloses = [], []
    if total_pick:
        lv = 1 if total_pick == "over" else -1
        tl = val(row, "total_line")
        sup = [f for f in rd["factors"] if f["market"] == "total" and f["lean"] == lv]
        opp = [f for f in rd["factors"] if f["market"] == "total" and f["lean"] == -lv]
        twins = [t for t in (total_line_text(f, lv > 0, tl) for f in sup) if t][:2]
        lo = [t for t in (total_line_text(f, lv < 0, tl) for f in opp) if t][:1]
        L = f"{tl:g}" if ok(tl) else "the line"
        tloses = lo or [("A slow start or a few red-zone stalls can keep it under " + L + ".") if lv > 0 else
                        ("One or two quick touchdowns or a defensive score can push it over " + L + ".")]

    sc, tc = side_check(side_pick, m), total_check(total_pick, m)
    skip = None if tested else "Not part of the tested rules (neutral site or playoff game): no pick."
    picks = dict(
        who_wins=dict(label=LABEL, pick=side_pick, pick_name=(TEAMS.get(side_pick) if side_pick else None),
                      strength=side_s, net=rd["side_net"], how_it_wins=wins, how_it_loses=loses,
                      price=(m["moneyline"].get(side_pick) if side_pick else None),
                      no_vig=((m["no_vig_win_chance"] or {}).get(side_pick) if side_pick else None),
                      market_check=sc),
        spread=dict(label=LABEL, pick=side_pick, strength=side_s, net=rd["side_net"],
                    line_text=(spread_words(side_pick, H, val(row, "spread_line")) if side_pick else None),
                    price=(m["spread"]["odds"].get(side_pick) if side_pick else None),
                    how_it_wins=wins, how_it_loses=loses, market_check=sc),
        total=dict(label=LABEL, pick=(total_pick.capitalize() if total_pick else None), strength=total_s,
                   net=rd["total_net"], line=val(row, "total_line"),
                   line_text=(None if not total_pick or not ok(val(row, "total_line")) else
                              f"{total_pick.capitalize()} {val(row, 'total_line'):g}: the teams need to combine for "
                              f"{'more' if total_pick == 'over' else 'fewer'} than {val(row, 'total_line'):g} points."),
                   price=(val(row, f"{total_pick}_odds") if total_pick else None),
                   how_it_wins=twins, how_it_loses=tloses, market_check=tc))
    if skip:
        for p in picks.values():
            p["note"] = skip
    ko_utc, ko_et = kickoff(row)
    return dict(
        id=row["game_id"], season=season, week=int(row["week"]), kickoff_utc=ko_utc, kickoff_et=ko_et,
        home=H, away=A, home_name=TEAMS.get(H, H), away_name=TEAMS.get(A, A),
        home_qb=hq_name, away_qb=aq_name, roof=roof, wind_mph=val(row, "wind"),
        wind_note=(None if wind_known or (isinstance(roof, str) and roof in ("dome", "closed")) else "wind not known yet"),
        factors=factors, factors_even=even, context=context, picks=picks, market=m,
        injuries={H: injury_notes(inj, H, int(row["week"]), season), A: injury_notes(inj, A, int(row["week"]), season)},
        notes=notes, notes_note=(None if not notes else "Sourced notes, text only: they never change a pick."
                    if version == ff.VERSION else NOTES_NOTE_V11),
        qb_warning=(qb_warning(notes, H, A, hq_name, aq_name) if qb_src is None else qs.warning(qb_src, nick)),
        **({} if qb_src is None else dict(version=version, qb_source=qb_src)),
        **({} if not v12 else dict(qb_history=qb_history(rd, hist, H, A, day, qbn))),
        _read=dict(side_net=rd["side_net"], total_net=rd["total_net"], side_pick=rd["side_pick"],
                   total_pick=rd["total_pick"], leans={f["key"]: f["lean"] for f in rd["factors"]}))


def qb_history(rd, hist, H, A, day, qbn):
    """w2-v1.2: per team, the usual starter used and, for each of the previous 4 games, listed QB vs actual QB
    and which one history used (reason: play-by-play, tie, or missing -> listed)."""
    out = {}
    for t, side in ((H, "home"), (A, "away")):
        prev = aq.prev_games(hist, t, day)
        for p in prev:
            for k in ("listed", "actual", "used"):
                p[f"{k}_qb_name"] = qbn.get(p[f"{k}_qb_id"]) if p[f"{k}_qb_id"] else None
        u = ff.usual_starter(rd[side]["prev_qbs"])
        q = rd[f"{side}_qb"]
        out[t] = dict(usual_starter_id=u, usual_starter_name=qbn.get(u) if u else None,
                      this_game_qb_id=q["qb"], qb_form_starts=q["starts"], qb_form_dropbacks=q["dropbacks"],
                      qb_form_db_epa=r4(q["db_epa"]), previous_games=prev,
                      games_where_actual_differs_from_listed=sum(p["differs"] for p in prev))
    return out


# ================================================================ week
def next_week(games, season, today):
    """Earliest week that still has an unplayed game on or after today (so a week's Sun/Mon games still get a
    read after its Thursday game)."""
    today = iso_day(today)
    s = games[(games.season == season) & games.home_score.isna() & (games.gameday.astype(str) >= today)]
    return int(s.week.min()) if len(s) else None


def missing_for_game(games, row):
    """Games before this one's gameday that involve either team and have no final score yet (today's games and
    earlier weeks included). Their numbers are not in this read."""
    day = iso_day(row["gameday"])
    teams = {ff.fix_team(row["home_team"]), ff.fix_team(row["away_team"])}
    g = games[(games.season == int(row["season"])) & games.home_score.isna() & (games.gameday.astype(str) < day)
              & (games.home_team.map(ff.fix_team).isin(teams) | games.away_team.map(ff.fix_team).isin(teams))]
    return [dict(game_id=r.game_id, gameday=iso_day(r.gameday)) for r in g.itertuples()]


def missing_note(miss):
    if not miss:
        return None
    names = ", ".join(f"{m['game_id']} ({datetime.date.fromisoformat(m['gameday']).strftime('%a %b %-d')})"
                      for m in miss)
    return (f"This read doesn't include {names}: no final score in games.csv yet. "
            f"Refresh with scripts/fetch_nflverse.py and re-run after it's played.")


def read_week(season, week, today, inputs=None, notes_file=None, version=ff.VERSION):
    today = iso_day(today)
    inputs = inputs or load_inputs(season)
    games = inputs["games"]
    now = datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:00Z")
    rows = games[(games.season == season) & (games.week == week) & games.home_score.isna()]
    inj = load_injuries(season)
    notes_status, notes = load_notes(season, week, notes_file, version, inputs["qb_names"].values())
    out_games, miss = [], {}
    for row in rows.to_dict("records"):
        ko = kickoff(row)[0]
        if iso_day(row["gameday"]) < today or ko <= now:
            continue  # already kicked off: not an upcoming game
        g = read_row(row, inputs, inj, notes.get(row["game_id"]), version)
        g.pop("_read")
        m = missing_for_game(games, row)
        g["missing_results"] = [x["game_id"] for x in m]
        g["missing_results_note"] = missing_note(m)
        miss.update({x["game_id"]: x for x in m})
        out_games.append(g)
    miss = sorted(miss)
    return dict(
        version=version, label=LABEL, top_line=TOP_LINE, season=season, week=week, generated=today,
        rules=("backtests/w2_preregistration.md (frozen); factor code scripts/football_factors.py (same as the backtest)"
               + ("" if version == ff.VERSION else
                  f"; QB source rule {qs.PREREG} (frozen): only the starting-QB input differs from w2-v1")
               + ("" if version != aq.VERSION else
                  f"; actual-QB history rule {aq.PREREG} (frozen): past games use the QB who played most "
                  f"(play-by-play dropbacks) for the usual starter and QB form")),
        how_to_read=("Each factor gives one vote. Pick = side with more votes. Strong = 4+ more votes, Lean = 2-3, "
                     "No pick = 0-1. Who-wins and spread use the same read, so they always pick the same team."),
        honesty=("Every football-style model we tested so far lost to the market. These are practice picks, "
                 "not proven, and may lose too."),
        data=dict(games="data/nflverse/games.csv", play_by_play=f"nflverse play-by-play {PBP_FIRST}-{season}",
                  baselines=inputs["baselines"].get(season),
                  injuries=(f"nflverse injuries_{season}.csv: notes only, never counted" if inj is not None else
                            f"nflverse injuries_{season}.csv not available: injury notes skipped"),
                  wind="games.csv only; 'wind not known yet' until the app's forecast fills it",
                  notes=notes_status,
                  missing_results=miss,
                  missing_results_note=(f"{len(miss)} earlier game(s) have no final score in games.csv yet, so they are "
                                        f"not in these numbers (see each game's missing_results_note). "
                                        f"Refresh with scripts/fetch_nflverse.py and re-run."
                                        if miss else "")),
        games=out_games)


def banned_in(text, player_names=()):
    """The one banned-word rule (W2l): BANNED search that ignores exact nflverse QB names (e.g. "Drew Lock" is a
    player, not a promise). Only whole known names, matched exactly (same case, not inside a longer word such as
    "Drew Locks"), are removed before the search; the word on its own is still caught. Mirrored in app/src/plain.js
    (bannedIn)."""
    for n in sorted({n for n in player_names if isinstance(n, str) and BANNED.search(n)}, key=len, reverse=True):
        text = re.sub(r"(?<!\w)" + re.escape(n) + r"(?!\w)", " ", text)
    return BANNED.search(text)


def read_name(season, week, version=ff.VERSION):
    """File name of a read: v1 keeps its original name; any other version gets its own suffix."""
    return f"{season}-week{week:02d}" + ("" if version == ff.VERSION else f"-{version.split('-', 1)[1]}") + ".json"


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--season", type=int, default=2026)
    ap.add_argument("--week", type=int)
    ap.add_argument("--today", default=datetime.date.today().isoformat())
    ap.add_argument("--refresh-hours", type=float, default=REFRESH_HOURS,
                    help="re-download this season's play-by-play if the cache is older than this (default 12)")
    ap.add_argument("--no-refresh", action="store_true", help="never re-download; use the cached play-by-play")
    ap.add_argument("--version", choices=VERSIONS, default=ff.VERSION,
                    help="w2-v1 (default), w2-v1.1 (starting QB from qualifying sourced notes) or w2-v1.2 (v1.1 plus "
                         "history from the QB who actually played); v1.1/v1.2 write separate -v1.1/-v1.2 files and "
                         "never touch the v1 read")
    a = ap.parse_args()
    inputs = load_inputs(a.season, None if a.no_refresh else a.refresh_hours, with_v12=a.version == aq.VERSION)
    week = a.week or next_week(inputs["games"], a.season, a.today)
    if week is None:
        sys.exit("No upcoming week found.")
    out = read_week(a.season, week, a.today, inputs, version=a.version)
    text = json.dumps(out, indent=1, ensure_ascii=False, default=lambda o: o.item() if hasattr(o, "item") else str(o))
    if banned_in(text, inputs["qb_names"].values()):
        sys.exit("Banned word in output; not written.")
    os.makedirs(os.path.join(ROOT, "data", "football_read"), exist_ok=True)
    path = os.path.join(ROOT, "data", "football_read", read_name(a.season, week, a.version))
    with open(path, "w") as f:
        f.write(text + "\n")
    print("wrote", os.path.relpath(path, ROOT), len(out["games"]), "games")
    if out["data"]["missing_results"]:
        print("WARNING:", out["data"]["missing_results_note"])
    for g in out["games"]:
        p = g["picks"]
        print(f"{g['id']:16s} side {p['who_wins']['pick'] or '-':4s} {p['who_wins']['strength']:8s} "
              f"net {p['who_wins']['net']:+d} | total {p['total']['pick'] or '-':5s} {p['total']['strength']:8s} "
              f"net {p['total']['net']:+d} | {p['who_wins']['market_check']}")


if __name__ == "__main__":
    main()

"""W2 football read v1.1: starting-QB input from sourced Researcher notes (Quant, 2026-12-01).

RULE IS FROZEN in backtests/w2_v1_1_preregistration.md (commit 579ca30, made before this file existed).
The ONLY change from w2-v1: for the game being read, a team's starting-QB id comes from a qualifying
Researcher note instead of nflverse's listed QB when the two disagree. Factors, cut-offs, weights,
thresholds and all history are v1's (scripts/football_factors.py, untouched). With no notes, v1.1 == v1.

A note qualifies only if ALL hold (pre-registration section 2):
  type == "qb", team is in the game, http(s) source_url + text (already enforced by football_read.load_notes),
  conflicts_with_listed_qb is True, starter_name is non-empty, and starter_name resolves to exactly one
  nflverse GSIS id (case-insensitive exact name match, spaces collapsed, any home/away QB in games.csv).
Per team: no qualifying note -> nflverse; 2+ qualifying notes naming different ids -> nflverse (conflict);
one id equal to the listed id -> nflverse; different -> the note's QB.

Free data only; zero EndzoneAPI / connector calls.
"""
import math
import re

VERSION = "w2-v1.1"
PREREG = "backtests/w2_v1_1_preregistration.md"


def _ok(x):
    return x is not None and not (isinstance(x, float) and math.isnan(x)) and x != ""


def norm_name(s):
    return re.sub(r"\s+", " ", s).strip().casefold() if isinstance(s, str) else None


def name_index(games):
    """{normalised QB name: {gsis ids}} from every home/away listed QB in games.csv (any season, any team)."""
    idx = {}
    for side in ("home", "away"):
        for qid, name in zip(games[f"{side}_qb_id"], games[f"{side}_qb_name"]):
            if isinstance(qid, str) and isinstance(name, str) and qid and name.strip():
                idx.setdefault(norm_name(name), set()).add(qid)
    return idx


def resolve_team(team, listed_id, listed_name, notes, index):
    """Which QB v1.1 uses for `team`. Returns a record (always includes the nflverse listed QB)."""
    rec = dict(team=team, used="nflverse", qb_id=listed_id if _ok(listed_id) else None,
               qb_name=listed_name if _ok(listed_name) else None,
               nflverse_qb_id=listed_id if _ok(listed_id) else None,
               nflverse_qb_name=listed_name if _ok(listed_name) else None,
               note_qb_name=None, note_qb_id=None, source_name=None, source_url=None, reason="no sourced QB note")
    flagged = [n for n in notes or [] if n.get("type") == "qb" and n.get("team") == team
               and n.get("conflicts_with_listed_qb") is True and isinstance(n.get("source_url"), str)
               and n["source_url"].startswith(("http://", "https://")) and n.get("text")]
    if not flagged:
        return rec
    named = [n for n in flagged if isinstance(n.get("starter_name"), str) and n["starter_name"].strip()]
    if not named:
        rec["reason"] = "flagged QB note has no starter_name; nflverse used"
        return rec
    resolved, unresolved = [], []
    for n in named:
        ids = index.get(norm_name(n["starter_name"]), set())
        (resolved if len(ids) == 1 else unresolved).append((n, next(iter(ids)) if len(ids) == 1 else None, len(ids)))
    if not resolved:
        n, _, k = unresolved[0]
        rec.update(note_qb_name=n["starter_name"], source_name=n.get("source_name"), source_url=n["source_url"],
                   reason=(f"note's QB '{n['starter_name']}' is {'not in' if k == 0 else 'ambiguous in'} "
                           f"nflverse ({k} ids); nflverse used"))
        return rec
    ids = {qid for _, qid, _ in resolved}
    if len(ids) > 1:
        rec["reason"] = "sourced QB notes disagree with each other; nflverse used"
        return rec
    n, qid, _ = resolved[0]
    rec.update(note_qb_name=n["starter_name"], note_qb_id=qid, source_name=n.get("source_name"),
               source_url=n["source_url"])
    if qid == rec["nflverse_qb_id"]:
        rec["reason"] = "sourced note names the same QB nflverse lists; nflverse used"
        return rec
    rec.update(used="research_note", qb_id=qid, qb_name=n["starter_name"],
               reason="sourced note names a different starter than nflverse lists; note used")
    return rec


def apply(row, notes, index):
    """(row with v1.1 QB ids/names, {team: record}). `row` is a games.csv row as a dict; it is not modified."""
    out = dict(row)
    recs = {}
    for side in ("home", "away"):
        team = row[f"{side}_team"]
        rec = resolve_team(team, row.get(f"{side}_qb_id"), row.get(f"{side}_qb_name"), notes, index)
        recs[team] = rec
        if rec["used"] == "research_note":
            out[f"{side}_qb_id"], out[f"{side}_qb_name"] = rec["qb_id"], rec["qb_name"]
    return out, recs


def warning(recs, nick):
    """Plain warning when v1.1 replaced nflverse's listed QB with a sourced one (None if not)."""
    used = [r for r in recs.values() if r["used"] == "research_note"]
    if not used:
        return None
    parts = [f"{r['qb_name']} for the {nick(r['team'])} (nflverse lists {r['nflverse_qb_name'] or 'another QB'})"
             for r in used]
    return (f"This read uses sourced news for the starting QB: {'; '.join(parts)}. News can be wrong or change "
            f"before kickoff, so treat it with extra caution.")

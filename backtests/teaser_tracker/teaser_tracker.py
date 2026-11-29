"""Forward paper-tracker for H1 (Wong teaser legs). RULE FIXED 2026-11-28, copied from
backtests/preregistration-2026-11-28.md (H1) before any forward result was seen. Do not edit the rule.

RULE (H1, unchanged):
  * Regular season only. Leg = one side of one game, 6-point teaser.
  * Favorites at -7.5 / -8 / -8.5  -> teased to -1.5 / -2 / -2.5.
  * Underdogs at +1.5 / +2 / +2.5  -> teased to +7.5 / +8 / +8.5.
  * Game total <= 49 (missing total -> excluded). Neutral sites included. At most one leg per game.
  * Leg: cover if (team margin + teased line) > 0, push if = 0, miss if < 0.
  * Tickets: 2-team. Within a week, legs paired by kickoff order (1+2, 3+4, ...; tie-break game_id);
    an odd leftover leg is an UNPAIRED leg (graded as a leg, not as a ticket).
    Ticket: both cover = win; any leg misses = loss; one leg pushes and the other covers = push
    (stake back, no action); push + push = push.
  * Price: ticket P/L per $100 at -120 (+83.33 win) and -130 (+76.92 win).
  * Leg break-even = 1/sqrt(1 + 100/120) = 73.85% (-120); 1/sqrt(1 + 100/130) = 75.18% (-130).

Forward-test differences from the backtest (stated up front, not tuned):
  * Qualification uses the nflverse line at the time of `log`, not the closing line. A later `log` run before
    kickoff refreshes line_at_log/teased_line/total_at_log (first_seen_line is kept for closing-line value);
    if the refreshed line no longer qualifies, the leg is marked status=dropped (not graded) and its ticket rebuilt.
  * Once either leg of a ticket has kicked off, the ticket is frozen.

Data: free nflverse schedule (scripts/fetch_nflverse.py). Zero EndzoneAPI calls. Practice/education only:
nothing here is a recommendation to bet real money.

Usage (from repo root):
  python3 scripts/fetch_nflverse.py 2026
  python3 backtests/teaser_tracker/teaser_tracker.py log --week 13
  python3 backtests/teaser_tracker/teaser_tracker.py grade --week 12
  python3 backtests/teaser_tracker/teaser_tracker.py report
"""
import argparse, csv, math, os
from datetime import datetime, timezone
from zoneinfo import ZoneInfo

HERE = os.path.dirname(os.path.abspath(__file__))
GAMES = os.path.join(HERE, '..', '..', 'data', 'nflverse', 'games.csv')
LOG = os.path.join(HERE, 'log.csv')
TICKETS = os.path.join(HERE, 'tickets.csv')
REPORT = os.path.join(HERE, 'REPORT.md')
SEASON = 2026
START = '2026-11-28'

FAV = {7.5, 8.0, 8.5}
DOG = {1.5, 2.0, 2.5}
TEASE = 6.0
MAX_TOTAL = 49.0
BE120 = 1 / math.sqrt(1 + 100 / 120)
BE130 = 1 / math.sqrt(1 + 100 / 130)
WIN = {'120': 100 * 100 / 120, '130': 100 * 100 / 130}
ET = ZoneInfo('America/New_York')

LOG_COLS = ['logged_at', 'season', 'week', 'game_id', 'team', 'side', 'line_at_log', 'teased_line', 'total_at_log',
            'kickoff', 'first_seen_line', 'updated_at', 'status', 'close_line', 'team_score', 'opp_score',
            'leg_result', 'graded_at']
TICKET_COLS = ['ticket_id', 'season', 'week', 'leg1_game_id', 'leg1_team', 'leg2_game_id', 'leg2_team',
               'built_at', 'ticket_result', 'pl_120', 'pl_130']


# ---------- pure helpers (unit-tested) ----------
def fnum(x):
    return float(x) if x not in ('', None, 'NA') else None


def now_utc():
    return datetime.now(timezone.utc).replace(microsecond=0)


def kickoff_utc(gameday, gametime):
    t = gametime if gametime not in ('', None, 'NA') else '13:00'
    return datetime.strptime(f'{gameday} {t}', '%Y-%m-%d %H:%M').replace(tzinfo=ET).astimezone(timezone.utc)


def qualify(g):
    """Return leg dict (team, side, line, teased, total) if the game qualifies under H1, else None.
    nflverse spread_line > 0 means the home team is favored by that many points."""
    if g.get('game_type') != 'REG':
        return None
    sl, tot = fnum(g.get('spread_line')), fnum(g.get('total_line'))
    if sl is None or tot is None or tot > MAX_TOTAL:
        return None
    home_line, away_line = -sl, sl  # from each team's point of view (negative = favorite)
    for team, side_line in ((g['home_team'], home_line), (g['away_team'], away_line)):
        if -side_line in FAV:
            return dict(team=team, side='fav', line=side_line, teased=side_line + TEASE, total=tot)
    for team, side_line in ((g['home_team'], home_line), (g['away_team'], away_line)):
        if side_line in DOG:
            return dict(team=team, side='dog', line=side_line, teased=side_line + TEASE, total=tot)
    return None


def leg_result(team_score, opp_score, teased_line):
    m = team_score - opp_score + teased_line
    return 'cover' if m > 0 else 'miss' if m < 0 else 'push'


def ticket_result(r1, r2):
    if 'miss' in (r1, r2):
        return 'loss'
    if 'push' in (r1, r2):
        return 'push'
    return 'win'


def ticket_pl(res):
    if res == 'win':
        return round(WIN['120'], 2), round(WIN['130'], 2)
    if res == 'loss':
        return -100.0, -100.0
    return 0.0, 0.0


def pair_legs(legs):
    """legs: list of dicts with kickoff, game_id. Deterministic pairing by kickoff order.
    Returns list of (leg1, leg2_or_None)."""
    s = sorted(legs, key=lambda r: (r['kickoff'], r['game_id']))
    out = [(s[i], s[i + 1]) for i in range(0, len(s) - 1, 2)]
    if len(s) % 2:
        out.append((s[-1], None))
    return out


def wilson(w, n, z=1.96):
    if n == 0:
        return (None, None)
    p = w / n; d = 1 + z * z / n; c = p + z * z / (2 * n); h = z * math.sqrt(p * (1 - p) / n + z * z / (4 * n * n))
    return ((c - h) / d, (c + h) / d)


def binom_sf(w, n, p):
    """P(X >= w) for X ~ Binomial(n, p)."""
    return sum(math.comb(n, k) * p ** k * (1 - p) ** (n - k) for k in range(w, n + 1))


# ---------- io ----------
def read_csv(path):
    return list(csv.DictReader(open(path))) if os.path.exists(path) else []


def write_csv(path, cols, rows):
    with open(path, 'w', newline='') as fh:
        w = csv.DictWriter(fh, fieldnames=cols, extrasaction='ignore')
        w.writeheader()
        for r in rows:
            w.writerow({c: r.get(c, '') for c in cols})


def load_games(path=GAMES):
    return {r['game_id']: r for r in csv.DictReader(open(path))}


def fmt_line(x):
    x = float(x)
    return f'{x:+g}' if x else 'PK'


# ---------- commands ----------
def rebuild_tickets(tickets, log, season, week, now):
    """Keep frozen tickets (any leg kicked off); re-pair the remaining active, not-started legs."""
    active = {r['game_id']: r for r in log if int(r['season']) == season and int(r['week']) == week and r['status'] == 'active'}
    started = lambda gid: gid and gid in active and datetime.fromisoformat(active[gid]['kickoff']) <= now
    other = [t for t in tickets if not (int(t['season']) == season and int(t['week']) == week)]
    mine = [t for t in tickets if int(t['season']) == season and int(t['week']) == week]
    frozen = [t for t in mine if started(t['leg1_game_id']) or started(t['leg2_game_id'])]
    used = {t['leg1_game_id'] for t in frozen} | {t['leg2_game_id'] for t in frozen}
    free = [r for gid, r in active.items() if gid not in used and not started(gid)]
    n = len(frozen)
    new = []
    for a, b in pair_legs(free):
        n += 1
        new.append(dict(ticket_id=f'{season}_{week:02d}_T{n}', season=season, week=week, leg1_game_id=a['game_id'],
                        leg1_team=a['team'], leg2_game_id=b['game_id'] if b else '', leg2_team=b['team'] if b else '',
                        built_at=now.isoformat(), ticket_result='' if b else 'unpaired'))
    return other + frozen + new


def cmd_log(week, season=SEASON, games=None, now=None, log_path=LOG, tickets_path=TICKETS, quiet=False):
    games = games if games is not None else load_games()
    now = now or now_utc()
    log = read_csv(log_path)
    by_gid = {r['game_id']: r for r in log}
    msgs = []
    for gid, g in games.items():
        if int(g['season']) != season or int(g['week']) != week or g.get('game_type') != 'REG':
            continue
        ko = kickoff_utc(g['gameday'], g['gametime'])
        if ko <= now:
            continue  # only pre-kickoff information counts
        q = qualify(g)
        if gid in by_gid:
            r = by_gid[gid]
            if q and q['team'] == r['team']:
                if float(r['line_at_log']) != q['line'] or float(r['total_at_log']) != q['total'] or r['status'] != 'active':
                    msgs.append(f"updated {gid} {r['team']} {fmt_line(r['line_at_log'])} -> {fmt_line(q['line'])}")
                r.update(line_at_log=q['line'], teased_line=q['teased'], total_at_log=q['total'], status='active',
                         kickoff=ko.isoformat(), updated_at=now.isoformat())
            elif r['status'] == 'active':
                r.update(status='dropped', updated_at=now.isoformat(), kickoff=ko.isoformat())
                msgs.append(f"dropped {gid} {r['team']} (line/total moved out of the rule)")
            continue
        if q:
            row = dict(logged_at=now.isoformat(), season=season, week=week, game_id=gid, team=q['team'], side=q['side'],
                       line_at_log=q['line'], teased_line=q['teased'], total_at_log=q['total'], kickoff=ko.isoformat(),
                       first_seen_line=q['line'], updated_at=now.isoformat(), status='active')
            log.append(row); by_gid[gid] = row
            msgs.append(f"logged {gid} {q['team']} {q['side']} {fmt_line(q['line'])} -> {fmt_line(q['teased'])} (total {q['total']:g})")
    log.sort(key=lambda r: (int(r['season']), int(r['week']), r['kickoff'], r['game_id']))
    for r in log:  # normalise numeric strings
        for k in ('line_at_log', 'teased_line', 'total_at_log', 'first_seen_line'):
            if r.get(k) not in ('', None):
                r[k] = f'{float(r[k]):g}'
    write_csv(log_path, LOG_COLS, log)
    tickets = rebuild_tickets(read_csv(tickets_path), log, season, week, now)
    write_csv(tickets_path, TICKET_COLS, tickets)
    if not quiet:
        print(f'week {week}: ' + ('; '.join(msgs) if msgs else 'no new or changed qualifying legs'))
        for t in tickets:
            if int(t['season']) == season and int(t['week']) == week:
                print(f"  {t['ticket_id']}: {t['leg1_team']} + {t['leg2_team'] or '(unpaired)'} {t['ticket_result']}")
    return log, tickets


def cmd_grade(week, season=SEASON, games=None, now=None, log_path=LOG, tickets_path=TICKETS, quiet=False):
    games = games if games is not None else load_games()
    now = now or now_utc()
    log = read_csv(log_path); tickets = read_csv(tickets_path)
    res = {}
    for r in log:
        if int(r['season']) != season or int(r['week']) != week or r['status'] != 'active':
            continue
        g = games.get(r['game_id'])
        if not g or fnum(g.get('home_score')) is None or fnum(g.get('away_score')) is None:
            continue
        home = r['team'] == g['home_team']
        ts, os_ = (fnum(g['home_score']), fnum(g['away_score'])) if home else (fnum(g['away_score']), fnum(g['home_score']))
        sl = fnum(g.get('spread_line'))
        r.update(team_score=f'{ts:g}', opp_score=f'{os_:g}',
                 close_line='' if sl is None else f'{(-sl if home else sl):g}',
                 leg_result=leg_result(ts, os_, float(r['teased_line'])), graded_at=now.isoformat())
        res[r['game_id']] = r['leg_result']
    for t in tickets:
        if int(t['season']) != season or int(t['week']) != week or not t['leg2_game_id']:
            continue
        a, b = res.get(t['leg1_game_id']), res.get(t['leg2_game_id'])
        if a and b:
            tr = ticket_result(a, b); p120, p130 = ticket_pl(tr)
            t.update(ticket_result=tr, pl_120=f'{p120:.2f}', pl_130=f'{p130:.2f}')
        elif 'miss' in (a, b):  # one leg already lost -> ticket lost
            t.update(ticket_result='loss', pl_120='-100.00', pl_130='-100.00')
    write_csv(log_path, LOG_COLS, log); write_csv(tickets_path, TICKET_COLS, tickets)
    if not quiet:
        for r in log:
            if int(r['season']) == season and int(r['week']) == week and r['status'] == 'active':
                print(f"  {r['game_id']} {r['team']} {fmt_line(r['teased_line'])}: {r['leg_result'] or 'not final'}")
        for t in tickets:
            if int(t['season']) == season and int(t['week']) == week:
                print(f"  {t['ticket_id']}: {t['ticket_result'] or 'pending'} {t['pl_120']}")
    return log, tickets


def summarize(log, tickets):
    legs = [r for r in log if r['status'] == 'active' and r.get('leg_result')]
    W = sum(r['leg_result'] == 'cover' for r in legs); L = sum(r['leg_result'] == 'miss' for r in legs)
    P = sum(r['leg_result'] == 'push' for r in legs); n = W + L
    clv = [float(r['first_seen_line']) - float(r['close_line']) for r in legs if r.get('close_line') not in ('', None)]
    tk = [t for t in tickets if t['ticket_result'] in ('win', 'loss', 'push')]
    tw = sum(t['ticket_result'] == 'win' for t in tk); tl = sum(t['ticket_result'] == 'loss' for t in tk)
    tp = sum(t['ticket_result'] == 'push' for t in tk)
    return dict(W=W, L=L, P=P, n=n, win=W / n if n else None, ci=wilson(W, n),
                p120=binom_sf(W, n, BE120) if n else None, p130=binom_sf(W, n, BE130) if n else None,
                clv=sum(clv) / len(clv) if clv else None, n_clv=len(clv),
                tW=tw, tL=tl, tP=tp, u120=sum(float(t['pl_120']) for t in tk) / 100, u130=sum(float(t['pl_130']) for t in tk) / 100,
                logged=sum(r['status'] == 'active' for r in log), dropped=sum(r['status'] == 'dropped' for r in log),
                pending=sum(r['status'] == 'active' and not r.get('leg_result') for r in log),
                unpaired=sum(t['ticket_result'] == 'unpaired' for t in tickets))


def pct(x):
    return 'n/a' if x is None else f'{100 * x:.1f}%'


def num(x, spec):
    return 'n/a' if x is None else format(x, spec)


def cmd_report(log_path=LOG, tickets_path=TICKETS, report_path=REPORT, now=None, quiet=False):
    now = now or now_utc()
    s = summarize(read_csv(log_path), read_csv(tickets_path))
    lo, hi = s['ci']
    if s['n'] == 0:
        verdict = 'No graded legs yet, so there is nothing to judge.'
    elif lo is not None and lo > BE120:
        verdict = 'The whole 95% range is above the -120 break-even, but the sample is far below the ~670-leg minimum; still unproven.'
    elif hi is not None and hi < BE120:
        verdict = 'The whole 95% range is below the -120 break-even: so far the rule is losing.'
    else:
        verdict = 'The 95% range still includes the break-even, so this could easily be luck either way.'
    lines = [
        '# H1 Wong teaser tracker: running report',
        '',
        f'Updated {now.isoformat()} (UTC). Tracking since {START}. Practice mode only: paper bets, no real money.',
        '',
        '| | Result |', '|---|---|',
        f"| Legs graded (cover-miss-push) | {s['W']}-{s['L']}-{s['P']} |",
        f"| Leg cover % (pushes left out) | {pct(s['win'])} |",
        f"| 95% range | {pct(lo)} to {pct(hi)} |",
        f"| Break-even per leg at -120 / -130 | {100 * BE120:.2f}% / {100 * BE130:.2f}% |",
        f"| Chance of this many covers by luck (vs -120 / -130) | {num(s['p120'], '.2f')} / {num(s['p130'], '.2f')} |",
        f"| Closing-line value (first-seen line minus closing line, pts/leg, n={s['n_clv']}) | {num(s['clv'], '+.2f')} |",
        f"| Tickets (win-loss-push) | {s['tW']}-{s['tL']}-{s['tP']} |",
        f"| Units at -120 / -130 ($100 = 1 unit) | {s['u120']:+.2f} / {s['u130']:+.2f} |",
        f"| Legs waiting for a result / dropped (line moved out) / unpaired | {s['pending']} / {s['dropped']} / {s['unpaired']} |",
        f"| Legs graded vs ~670-leg minimum | {s['n'] + s['P']} of 670 |",
        '',
        '## In plain English',
        f"1. So far {s['W']} of {s['n']} decided legs covered ({pct(s['win'])}); a leg must cover about {100 * BE120:.2f}% of the time just to break even at -120.",
        f"2. {verdict}",
        '3. This is a slow, honest test: about 53 legs a season means years of tracking before any verdict. Not a betting tip.',
        '',
    ]
    open(report_path, 'w').write('\n'.join(lines))
    if not quiet:
        print('\n'.join(lines))
    return s


def main():
    ap = argparse.ArgumentParser(description=__doc__.split('\n')[0])
    sub = ap.add_subparsers(dest='cmd', required=True)
    for c in ('log', 'grade'):
        p = sub.add_parser(c); p.add_argument('--week', type=int, required=True); p.add_argument('--season', type=int, default=SEASON)
    sub.add_parser('report')
    a = ap.parse_args()
    if a.cmd == 'log': cmd_log(a.week, a.season)
    elif a.cmd == 'grade': cmd_grade(a.week, a.season)
    else: cmd_report()


if __name__ == '__main__':
    main()

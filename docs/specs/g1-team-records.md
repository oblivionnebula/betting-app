# G1 — Team records, standings and last meetings on every game card (spec)

Asked by Nebula live, 2026-12-06: "Let's also show the scores between the teams too, so we can see what their rankings are and how they've done with wins and losses."
One focused change: a "How they're doing" panel on the face of every game card (Games tab) and every pick card (Our Picks), built only from final scores in the free nflverse `data/nflverse/games.csv`. 0 EndzoneAPI credits, no new outside sites, no new storage.

## 1. What "ranking" means here (decision)

We show **division place by record**: e.g. "2nd of 4, tied · NFC North". It's what a standings page shows, it's easy to understand (4 teams), and we can compute it exactly from our free data.
- Order the 4 division teams by win % = (wins + ½ ties) ÷ games played (final regular-season 2026 games only).
- **Tie rule: equal win % = same place, marked "tied"** (places go 1, 2, 2, 4). We do NOT use the NFL's official tiebreakers (head-to-head, division record, common games…). They're long and need data we don't check, so a guessed order would be dishonest.
- Not used: a league-wide rank (lots of 3-way ties this deep in the season; adds noise) and any "power ranking" (we don't have one; never call this a power ranking).
- Division map (`DIVISIONS`, 8 × 4 teams) is hard-coded in the script (league structure, not stats). A test checks 32 unique codes, 8 divisions of 4.

## 2. Where it's computed

**Python, at build time** (`scripts/pick_reasons.py` + `scripts/build_app_data.py`). games.csv isn't shipped to the browser, and the season numbers are already computed there (`team_games`, `stats`, `record`, `rec_text`, `win_pct`, `last5_text`). Reuse them; don't recompute in JS.

Changes in `pick_reasons.py`:
- `team_games` also stores `neutral = (r['location'] == 'Neutral')` and `week`.
- `stats()` home/away **exclude neutral-site games** (London etc.); add `neutral` list. Today a neutral "home" game counts as home, so the Why bullet would say "Falcons are 1–5 at home" while the new panel says 1–4. Both must agree.
- `last5_text`: neutral games read "W 35–10 vs Patriots (neutral site)".
- New `form(g, TG, S, rows, names)` → the object below. `add_reasons` attaches it to **every** upcoming game (even with no `why`).

New BL_DATA fields:
- top level: `recordsThrough: "2026-11-30"` = latest `gameday` of a final 2026 REG game with gameday < asof (games on the as-of day are upcoming, so they aren't counted). Same rule as the season numbers (`team_games(rows, as_of=asof)`), so the date names exactly the newest game counted.
- per upcoming game `g.form`:
```
{ away: T, home: T, meetings: [M, ...] }   // meetings newest first, max 3
T = { record: "8–3", w: 8, l: 3, t: 0, games: 11,
      homeRec: "5–1", awayRec: "2–2", neutralRec: "1–0" | null,
      div: { name: "NFC North", place: 2, tied: true, of: 4 },
      pf: 29.4, pa: 23.5,          // per game, rnd() half-up to 1 place
      last5: [ { res: "L", pf: 35, pa: 39, opp: "CHI", oppName: "Bears", where: "vs" | "at" | "neutral", date: "2026-11-26" }, ... ] }  // newest first
M = { date: "2023-09-24", season: 2023, week: 3, playoff: false,
      away: "ATL", home: "DET", awayScore: 6, homeScore: 20,
      neutral: false, stadium: "Ford Field" }
```
- A team with 0 final games: `T = null`.
- Meetings: all seasons in games.csv (1999 on), REG + playoffs, final only, either team at home. **Old codes count as the same team:** OAK→LV, SD→LAC, STL→LA (461 such rows exist). Show the city of that day: CITY map includes Oakland, San Diego, St. Louis.

## 3. The panel (card face, no tap needed)

Placed **after the question row(s)**, before "Show me more", on: Games `gameCard`, Our Picks `cardHtml` and `likelyCardHtml`. One shared function `games.formHtml(g, data)`. Top to bottom, exact words:

1. `h3.eyebrow` "How they're doing"
2. `p.small.muted` "Records through Mon Nov 30 · from free NFL results (nflverse), regular season only."
3. Comparison table (`<table class="form-table">`, `<caption class="visually-hidden">Season numbers for the Lions and the Falcons</caption>`). Column heads: badge + nickname (away first, same order as the title). Row heads (`<th scope="row">`, each a `term()` button):
   - **Record** (`term('record')`): big `8–3`; under it small "Home 5–1 · Away 2–2" (+ " · Neutral site 1–0" when not null).
   - **Division place** (`term('division-place')`): "2nd of 4, tied" / small "NFC North". Untied: "1st of 4".
   - **Points a game** (`term('points-per-game')`): "29.4 scored" / "23.5 allowed".
4. `h4` **Last 5 games** (`term('last-5')`) · small "newest first". One line per team: nickname, then 5 chips `L 35–39 vs Bears`. W chip text emerald, L rose, T muted; the letter is always written (color is never the only signal). Fewer than 5 played: show what exists.
5. `h4` **Last meetings** (`term('head-to-head')`). Up to 3 lines, newest first:
   "Sep 24, 2023 · Lions 20, Falcons 6 · in Detroit" (winner first; tie: "Lions 20, Falcons 20 (tie)"; playoff: append " · Playoffs"; neutral: "· at Tottenham Stadium (neutral site)").
   Then small: "Lions won 2 of the last 3." (or "Split 1–1" / "Tied …").
   Under it `p.small.muted`: "Old games had different players, so they say little about this one."

Remove `last5Html` from Show me more on Our Picks (it moved up). The Why bullets stay as they are.

### States
- No `g.form` (old data file): panel not drawn. No error.
- One team `null`: its column shows "No games yet this season."
- `meetings` empty: "No meetings in our data (since 1999)."
- Stale: if this card's team has a game in `data.upcoming` whose kickoff has passed and has no final, add rose small "Doesn't include their game on Thu Dec 3 yet." Never hide the date line.
- Game already final: panel unchanged (it's the pre-game picture; the date line says so).

### Glossary (Teacher writes; one-sentence tooltips)
- record: "Wins–losses this season (ties added at the end, like 6–4–1)."
- division-place: "Where the team sits among the 4 teams in its group, by record only. Equal records show as tied."
- points-per-game: "Average points the team scored, and let the other team score, per game."
- last-5: "Their 5 most recent games: W = won, L = lost, then the score."
- head-to-head: "The last times these two teams played each other."
- neutral-site: "Played somewhere that's neither team's home, like London."

## 4. Phone, keyboard, look

- 320px: table = row-head column 34%, two team columns 33% each; text wraps, never scrolls sideways; numbers tabular-nums, Inter 800 for the record, 400 for the rest; 14px min body, 13px small.
- 390px: same; last-5 chips wrap to 2 lines (gap 6px). Desktop ≥ 900px: last 5 and last meetings sit side by side under the table.
- Each row-head term button ≥ 44px tall (row min-height 44px). Chips and meeting lines aren't buttons (no tap targets added).
- Tab order: the term buttons only, top to bottom; visible lime focus ring.
- Colors from tokens only; card surface #161616, borders 1px #373737. No promise words ("lock", "sure", "guaranteed", "will win"). No new outside requests.

## 5. Expected numbers for the Tester (games.csv as committed, through 2026-11-30)

**Lions @ Falcons (2026_13_DET_ATL)**
| | Lions (DET) | Falcons (ATL) |
|---|---|---|
| Record | 8–3 | 3–8 |
| Home / Away / Neutral | 5–1 / 2–2 / 1–0 | 1–4 / 2–3 / 0–1 |
| Division place | 2nd of 4, tied · NFC North (CHI 9–2, DET 8–3, MIN 8–3, GB 6–5) | 2nd of 4, tied · NFC South (CAR 6–5, ATL/NO/TB 3–8) |
| Points a game | 29.4 scored / 23.5 allowed (323, 259) | 19.5 / 26.0 (215, 286) |
| Last 5 | L 35–39 vs Bears · W 31–21 vs Buccaneers · W 35–10 vs Patriots (neutral site) · W 19–9 at Dolphins · W 19–15 vs Vikings | L 14–28 at Vikings · L 13–35 vs Chiefs · L 17–34 vs Bengals (neutral site) · L 0–16 at Buccaneers · W 29–20 vs 49ers |

Last meetings: Sep 24, 2023 · Lions 20, Falcons 6 · in Detroit — Dec 26, 2021 · Falcons 20, Lions 16 · in Atlanta — Oct 25, 2020 · Lions 23, Falcons 22 · in Atlanta. "Lions won 2 of the last 3."

**Jaguars @ Bears (2026_13_JAX_CHI)**
| | Jaguars (JAX) | Bears (CHI) |
|---|---|---|
| Record | 8–3 | 9–2 |
| Home / Away / Neutral | 4–0 / 3–2 / 1–1 | 5–1 / 4–1 / none |
| Division place | 1st of 4 · AFC South (HOU 5–6, IND 3–9, TEN 1–10) | 1st of 4 · NFC North |
| Points a game | 29.5 / 17.0 (324, 187) | 27.4 / 21.1 (301, 232) |
| Last 5 | W 37–20 vs Titans · L 18–23 at Giants · W 40–23 at Titans · W 33–10 at Ravens · W 42–7 vs Colts | W 39–35 at Lions · W 21–13 vs Saints · W 27–24 vs Buccaneers · W 34–17 at Seahawks · W 30–24 vs Patriots |

Last meetings: Oct 13, 2024 · Bears 35, Jaguars 16 · at Tottenham Stadium (neutral site) — Dec 27, 2020 · Bears 41, Jaguars 17 · in Jacksonville — Oct 16, 2016 · Jaguars 17, Bears 16 · in Chicago. "Bears won 2 of the last 3."

Edge tests: IND has 12 games (ranked by win %, not wins); NYG–WAS 27–27 tie (record "x–y–1", ½ win); a team on bye; an OAK/SD/STL-era meeting maps to LV/LAC/LA; Why bullet "Falcons are only 1–4 at home" (was 1–5).

## 6. Files to touch
- `scripts/pick_reasons.py` (neutral, `form()`, DIVISIONS, CITY, aliases), `scripts/build_app_data.py` (`recordsThrough`), tests `scripts/test_pick_reasons_form.py` (new).
- `app/samples/app-data.json` (rebuilt), `app/src/games.js` (`formHtml`, call in `gameCard`), `app/src/picks.js` (call in both cards, drop `last5Html` from Show me more), `app/src/glossary.js` (6 terms), `app/styles.css` (`.form-table`, chips), tests in `app/test/`.
- Not `app/src/our-slip.js` (being edited in parallel).

## 7. Questions for Nebula (safe defaults used)
1. Ties in the standings: show "tied" (default) or use the NFL's official tiebreakers later?
2. Our Picks can show the same game up to 3 times (spread, total, moneyline). Full panel on each card (default), or only on the first?
3. Last meetings: last 3 including playoffs, back to 1999 (default)? Or only the last few seasons?

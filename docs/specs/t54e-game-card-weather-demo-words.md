# T54e — "Exact meaning / Common mix-up / Related words" for Division place, Last meetings, Neutral site, Weather and Demo data (glossary)

Paige (Planner), 2027-01-01. Follow-up named in T54d's open question 3 (`docs/specs/t54d-bankroll-record-consensus-words.md`). Source: BRIEF §6 ("Teach … through short examples"), BRIEF §8 ("'?' help everywhere"), the education roadmap §5 "Expanded glossary" (`docs/specs/improvements-12.md`, E6), and Nebula's 2026-11-28 rule "keep teaching text short … easy bullet points". Same pattern as T48, T54, T54b, T54c and T54d. Needs no answer from Nebula: it only fills in optional glossary sections that already exist for five words that don't have them yet. No new screen, layout, data, label, link or wording format.

**Build after T54d** (same file). This spec doesn't touch any T54, T54b, T54c or T54d word.

## Why these five (beginner words first)
Words still without the three sections (checked in `app/src/glossary.js`, 2027-01-01): RB1, QB, RB, WR, TE, Worth a look, Demo data, Snapshot, Backtest, Projection, Estimated edge, Weather, Grade, Model lean, Division place, Last meetings, Neutral site, Capture time, Sportsbook, and Opening/Closing line, RLM and Public betting %, which only have Related words. (Break-even, Hit rate and Pass are Nebula's approved text and stay as they are.)

The five chosen are the ones a beginner meets first and most often:
- **Division place**, **Last meetings**, **Neutral site**: the rest of the "How they're doing" panel on every game card (Learn → Games and Our Picks). T54d covered Record, Points a game and Last 5. This finishes the panel, and Record and Last 5 already link to Division place and Last meetings under Related words.
- **Weather**: the "Kickoff forecast" line on every outdoor game card, and the weather reasons in pick "Why" lists (DECISIONS 2026-11-29).
- **Demo data**: the "DEMO DATA" status bar and "DEMO" tag on Best Props, the landing screen.

Left out on purpose:
- **Sportsbook** touches the BetMGM labeling rule.
- **Projection / Estimated edge / Grade / Model lean / Worth a look / Backtest** touch how the unproven model and its results are described, and that is Nebula's area.
- **Snapshot / Capture time / Opening / Closing line** fit best as one group later (T54f). Capture time's screen line is about the Pass rule.
- **The position words (QB/RB/WR/TE/RB1)**: `app/test/glossary-e6.test.js` uses `qb` as the example of a word with no new sections, so adding them would change an old test.

Checked in `app/src/glossary.js` (2027-01-01): the keys are `division-place`, `head-to-head`, `neutral-site`, `weather`, `demo-data`. None of the five has `technical`, `misconception` or `related` yet. No existing test pins them as empty. `team-records.test.js` pins their `short` text, and `glossary-e6.test.js` pins `demo-data`'s old fields through `fixtures/glossary-before-e6.json`. Both keep passing because this task adds fields and changes none.

Facts checked in code (2027-01-01):
- `scripts/pick_reasons.py` `division_place`: the 8 divisions of 4 teams, ranked by this season's regular-season win % as an exact fraction (wins + ½ ties) ÷ games. Place = 1 + the number of teams with a higher win %. Equal win % gives the same place and `tied`. No league tie-breakers.
- `pick_reasons.py` `meetings`: the last 3 final games between the two teams, any season in the data (games.csv, back to 1999), **regular season and playoffs**, newest first. Old codes (OAK, SD, STL) count as today's team.
- `app/src/games.js`: Division place reads "2nd of 4, tied" with the division name under it. Meetings read "date · winner score, loser score · in City" (winner first, "(tie)" on a tie), neutral ones say "at Stadium (neutral site)", and playoff ones end in "· Playoffs". The summary reads "… won 2 of the last 3." With no meetings, it says "No meetings in our data (since 1999)." Records add "Neutral site W–L" only when there is one, and last-5 chips add "(neutral site)".
- `pick_reasons.py` `team_games`: neutral = nflverse `location == 'Neutral'`. One team is still listed as home there, but home/away records leave those games out.
- `games.js` weather: the Open-Meteo forecast for the hour nearest kickoff (the current hour during a game). It refreshes every 30 minutes, or every 10 while a game is on (`weatherDelay`). Indoor games (dome or closed roof) show "Indoors (…), so weather doesn't matter." and no forecast. Warnings (`describeWeather` / `weatherFlags`): wind ≥ 15 mph or gusts ≥ 25 mph (rounded), rain chance ≥ 50%, temperature ≤ 32°F. Gusts are shown when they are more than 5 mph above the wind.
- `app/src/render.js`: the demo status bar says "DEMO DATA" and "Example players, teams and prices. Not real.". Demo cards get a "DEMO" tag. Real pasted data says "IMPORTED SNAPSHOT". `freshness.referenceTime` judges the **built-in** demo (the "Load demo" button) at its own `generated_at`, not the device clock.
- `app/src/lessons.js`: lesson 13 = `line-movement` ("lines move as news comes out (an injury, a QB change, weather)"), 17 = `prop-averages` (averages and sample size), 20 = `matchup-home-away` ("The book knows the matchup and the venue too").

## Exact change
Change only `app/src/glossary.js`: add `technical`, `misconception` and `related` to the five entries. **Copy the text below word for word.** Tia (Teacher) may only fix a typo. Facts, numbers and lesson numbers must stay. Rules for the text (same as T54d):
- Every example with a price, a .5 number or invented scores or records says "Made-up" or "made-up".
- No real team names (only made-up records, no teams named at all).
- Use the en dash "–" (U+2013) in records. No minus prices appear in this task.
- In the JS source, apostrophes are escaped (`\'`) like the existing entries. The double quotes stay as plain `"` inside the single-quoted strings.

### `division-place`
- **technical:** `Teams are ranked inside their 4-team division by this season's regular-season win %, with a tie counted as half a win. Equal win % share a place, marked "tied". Made-up records of 7–3, 6–4, 6–4 and 2–8 show as 1st, 2nd tied, 2nd tied and 4th of 4. The league's tie-breaking rules aren't used.`
- **misconception:** `Division place isn't the official standings. It uses win % only, not the league's tie-breakers, so a team shown tied for 1st may not be the one the league lists first. Early in the season, one game can change it.`
- **related:** `['record', 'points-per-game', 'head-to-head']`

### `head-to-head`
- **technical:** `The most recent final games between these two teams, up to 3, newest first, from any season back to 1999, playoffs included and marked "Playoffs". The winner is listed first, then where it was played. A team that moved cities counts as the same team. Made-up "won 2 of the last 3" = 2 wins and 1 loss.`
- **misconception:** `Winning the last meetings doesn't decide the next one. They can be years old, with different players and coaches, 3 games is a tiny sample, and the line usually already knows them (Betting 101 lessons 17 and 20).`
- **related:** `['last-5', 'record', 'neutral-site', 'variance']`

### `neutral-site`
- **technical:** `A game at a stadium that's neither team's home, like an international game. The schedule still lists one team as "home", but this app doesn't count it as home or away: records list them apart as "Neutral site", and Last 5 and Last meetings scores add "(neutral site)".`
- **misconception:** `Neutral doesn't always mean equal. One team may have traveled farther or have more fans there. The sportsbook knows where the game is, so the line usually already includes it (Betting 101 lesson 20).`
- **related:** `['record', 'last-5', 'head-to-head', 'spread']`

### `weather`
- **technical:** `The forecast for the stadium at the hour nearest kickoff, from the free Open-Meteo service. It refreshes every 30 minutes, every 10 during a game. Indoor games show no forecast. A warning shows for wind 15+ mph or gusts 25+, rain chance 50%+, or 32°F or colder. Made-up: 12 mph wind with 26 mph gusts is flagged.`
- **misconception:** `A weather warning isn't an automatic Under. Forecasts can change before kickoff, and sportsbooks see the same forecast, so the total may already have moved for it (Betting 101 lesson 13).`
- **related:** `['total', 'over-under', 'passing-yards', 'line']`

### `demo-data`
- **technical:** `Demo data is a made-up set of players, teams, games and prices built into the app, so you can practice reading the cards. The status bar says DEMO DATA and each card has a DEMO tag. The built-in demo's prices are judged by the time it was made, not today's clock, so it looks the same any day you open it.`
- **misconception:** `A demo card marked "Worth a look" isn't a tip. Its players, prices and results are invented to show how the screens work, so they say nothing about any real game.`
- **related:** `['snapshot', 'worth-a-look', 'prop', 'capture-time']`

Then run `node app/build.js` so `app/index.html` picks it up.

## Where the numbers come from (hand-checked)
Bianca: put these in a short comment above the `division-place` entry, like the T54d comment above `bankroll`:
- Division place: 7 + 3 = 10 games each (6 + 4 = 10, 2 + 8 = 10). Win %: 7 ÷ 10 = 0.700, 6 ÷ 10 = 0.600 (twice), 2 ÷ 10 = 0.200. Place = 1 + teams with a higher win %: 0.700 → 1 + 0 = 1st; 0.600 → 1 + 1 = 2nd, and two teams share it, so "tied"; 0.200 → 1 + 3 = 4th. A tie counts half: (2 × wins + ties) ÷ (2 × games), same as `exact_pct`.
- Last meetings: "won 2 of the last 3" → 2 wins + 1 loss = 3 games.
- Weather: wind 12 < 15 (no wind flag by itself); gusts 26 ≥ 25 → flagged. The gusts are shown because 26 > 12 + 5 = 17. Limits: wind 15, gust 25, rain 50%, 32°F (`games.weatherFlags`). Refresh: 30 × 60 × 1000 ms = 30 minutes; 10 during a game (`games.weatherDelay`).

## Character counts (hand-counted, limits technical ≤ 320, misconception ≤ 220)
| key | technical | misconception |
|---|---|---|
| `division-place` | ~293 | ~213 |
| `head-to-head` | ~302 | ~211 |
| `neutral-site` | ~268 | ~199 |
| `weather` | ~302 | ~187 |
| `demo-data` | ~303 | ~163 |

Several are close to the limit. If the test finds one over by a few characters, tell Paige or the Manager. Don't cut facts on your own.

## Files
- `app/src/glossary.js` (five entries, three fields each, plus the math comment)
- `app/index.html` (rebuilt with `node app/build.js`, not hand-edited)
- new `app/test/t54e-game-card-weather-demo-words.test.js`

## Acceptance checks
1. When I open Learn → Games, open a game card's "How they're doing" panel (real data) and tap **Division place**, the help sheet shows "The exact meaning", "Common mix-up" and "Related words". When I tap **Last meetings (head-to-head)** under Related words, its sheet opens with the three new sections too, and tapping **Neutral site** from there does the same.
2. When I look at an outdoor game's "Kickoff forecast" line and tap **Kickoff forecast**, the Weather sheet shows the three new sections. Tapping **Total** under Related words opens Total's sheet as before.
3. When I open Best Props, tap **Load demo** and tap **DEMO DATA** in the status bar, the Demo data sheet shows the three new sections. Tapping **Snapshot** under Related words opens Snapshot's sheet as before.
4. When I open the Glossary tab and tap each of the five words, I see all three new sections. The short meaning, story, "On this screen" and rule read exactly as before.
5. When I search the Glossary tab or library search for "division", "standings", "h2h", "neutral", "london", "wind", "forecast" or "demo", I get the same results as before (search only reads term, aliases and short meaning).
6. When I view the Weather and Last meetings sheets at 320px, the page doesn't scroll sideways. Using only the keyboard, I can Tab to each Related word and open it with Enter. The numbers match the hand checks above, there are no promise words, and every existing test passes with no edits to old expected values.

## Tests to add (`app/test/t54e-game-card-weather-demo-words.test.js`)
Copy the shape of `app/test/t54d-bankroll-record-consensus-words.test.js` with `FIVE = ['division-place', 'head-to-head', 'neutral-site', 'weather', 'demo-data']`:
- **Exact text:** each of the 10 text fields equals the spec text exactly (pin it, so later edits are deliberate). Each `related` deep-equals the listed array.
- For the five keys: `technical` is ≤ 320 characters and `misconception` is ≤ 220. Each related key is a real glossary key, not the word itself, with no repeats and no `pass`.
- `render.renderHelpEntry(key)` shows the three headings in E6 order (after "On this screen" and the story, before the video note), with the related words in the listed order.
- **Number checks** (use the app's own code where it exists):
  - division place: plain arithmetic `7 / 10 === 0.7`, `6 / 10 === 0.6`, `2 / 10 === 0.2`. Places from the same rule as `division_place`: for win % `[0.7, 0.6, 0.6, 0.2]`, `1 + count(higher)` gives `[1, 2, 2, 4]`, and the 0.6 place is shared. The technical text contains `7–3, 6–4, 6–4 and 2–8` and `1st, 2nd tied, 2nd tied and 4th of 4`. (Optional pytest: `pick_reasons.division_place` on four made-up teams with those records returns places 1, 2, 2, 4 with `tied` True for the two 6–4 teams.)
  - head-to-head: `2 + 1 === 3`.
  - weather: `games.weatherFlags({ temp: 50, wind: 12, gust: 26, rainChance: 0 })` gives `wind: true, rain: false, cold: false`; `{ wind: 14, gust: 24 }` gives `wind: false`; `{ wind: 15, gust: 0 }` gives `wind: true`; `rainChance: 50` gives `rain: true` and `49` gives false; `temp: 32` gives `cold: true` and `33` gives false. `games.describeWeather({ temp: 50, wind: 12, gust: 26, rainChance: 0 }).text` contains `gusts 26`. `games.weatherDelay([], Date.now()) === 30 * 60 * 1000`.
- **Lesson references:** lesson N = `LESSONS[N - 1]`. Assert `LESSONS[12].id === 'line-movement'` and its text contains "weather", `LESSONS[16].id === 'prop-averages'`, and `LESSONS[19].id === 'matchup-home-away'` and its text contains "venue".
- **App facts the text states** (plain string checks on source files, so a later wording change there flags this text for review):
  - `games.js` contains `'(neutral site)'`, `' · Playoffs'`, `'No meetings in our data (since 1999).'`, `'Neutral site '`, `so weather doesn\'t matter.` and `10 * 60 * 1000 : 30 * 60 * 1000`;
  - `render.js` contains `'DEMO DATA'`, `>DEMO<` and `'IMPORTED '`;
  - `freshness.js` contains `builtInDemo === true`;
  - `scripts/pick_reasons.py` contains `Fraction(2 * w + t, 2 * len(gs))` and `game_type`.
- **Text hygiene** (same as the T54d tester):
  - any text with a price, a digit-.5 number, an invented score or record (digit–digit) says "made-up" (case-insensitive);
  - no real team names (check against `app/src/teams.js`, full names and nicknames; none of the five texts needs an exception);
  - no ASCII "-" directly before a digit;
  - no "undefined", "NaN" or double spaces;
  - every text ends with "." or ")".
- Banned-word check with `plain.bannedIn`.
- **Search unchanged:** strip the three new fields from the five words, then compare the Glossary-tab filter and `library-search` results for "division", "standings", "h2h", "neutral", "london", "wind", "forecast", "demo", "made-up", "tie-breakers", "open-meteo", "playoffs".
- **Untouched:**
  - `break-even`, `hit-rate`, `pass` and `sportsbook` still have no `technical` or `misconception` field, and `qb` still has none of the three (E6 test);
  - the T54, T54b, T54c and T54d entries are byte-identical to before this change (pin to the fixed commit pair, as the T54d tester did);
  - the five words' `term`, `aliases`, `short`, `story`, `screen` and `rule` are unchanged.
- **Browser test**, served locally with `app/test/serve.js` with outside requests blocked as in T54d:
  - checks 3, 4 and 6 at 320 / 390 / 1280;
  - plus a double-click on a new Related word, which should open only one sheet (T49 behaviour).
  - The fixture has no "How they're doing" data and no live forecast (outside requests are blocked), so checks 1 and 2 run through the Glossary tab (open Division place, then Related → Last meetings → Neutral site; open Weather, then Related → Total). Don't add form or weather data to the shared fixture.

## Size limits
- 15 new fields (10 text, 5 related lists), within the limits above.
- `app/index.html` grows by under 4 KB. No new JS file and no CSS change.

## What must NOT change
- Any existing glossary text, aliases, examples or formulas, or any other entry. In particular, this task doesn't touch Nebula's approved Break-even, Hit rate and Pass text, or the Payout entry and its label (open question 6 in the 2026-12-30 report).
- The T54, T54b, T54c, T54d, T48 and E6 entries.
- `render.js`, `ui.js`, `games.js`, `live.js`, `freshness.js`, `pick_reasons.py`, `library-search.js`, `index.template.html`, lessons, styles, labels, weather limits, picks, grades, backtest numbers and data files. No layout, search or data change. No network and no new data source.

## Open questions (safe defaults; build can go ahead)
1. **Our own wind test in the Weather mix-up.** DECISIONS 2026-11-28 records that wind ≥ 15 mph unders went 54.7% on 193 bets and didn't pass (too few bets). Default: not mentioned. The glossary stays general ("isn't an automatic Under"), and the existing rule "Big wind, small totals." is left as is. Other options: (b) add a short "our test didn't prove it" line later, which goes to Nebula because it's about our results; (c) soften the existing rule line, which changes existing text, so it's Nebula's call.
2. **Demo data "orange" wording.** The existing "On this screen" line says "The orange DEMO label". In `styles.css` the demo tag uses `--status-loss` (#F43F5E, a rose red). Default: left unchanged (this task adds fields only). Other options: (b) Dahlia checks the colour and a later task fixes the word; (c) drop the colour word from that line.
3. **Words still without the sections** (Snapshot, Capture time, Opening/Closing line, the position words…). Default: not in this task. Snapshot, Capture time and Opening/Closing line can be T54f. Sportsbook, Projection, Estimated edge, Grade, Model lean, Worth a look and Backtest go separately because their text touches the BetMGM label or how the unproven model is described.

# T54d — "Exact meaning / Common mix-up / Related words" for Bankroll, Record, Last 5 games, Points a game and Consensus line (glossary)

Paige (Planner), 2026-12-31. Follow-up named in T54c's open question 3 (`docs/specs/t54c-line-stake-payout-words.md`). Source: BRIEF §6 ("Teach … through short examples"), BRIEF §8 ("'?' help everywhere"), the education roadmap §5 "Expanded glossary" (`docs/specs/improvements-12.md`, E6), and Nebula's 2026-11-28 rule "keep teaching text short … easy bullet points". Same pattern as T48, T54, T54b and T54c. Needs no answer from Nebula: it only fills in optional glossary sections that already exist for five words that don't have them yet. No new screen, layout, data, label, link or wording format.

**Build after T54c** (same file). This spec doesn't touch any T54, T54b or T54c word.

## Why these five (beginner words first)
Words still without the three sections: Bankroll, Record, Last 5 games, Points a game, Consensus line, Division place, Last meetings, Neutral site, Snapshot, Capture time, Sportsbook, Backtest, Projection, Estimated edge, Worth a look, Demo data, Weather, Grade, Model lean, the position words (QB/RB/WR/TE/RB1), and Opening/Closing line, RLM and Public betting %, which only have Related words.

The five chosen are the ones a beginner meets first and most often:
- **Record**, **Points a game**, **Last 5 games**: on every game card ("How they're doing" panel, Learn → Games and Our Picks). Nebula asked for every pick to explain "why" with these numbers (DECISIONS 2026-11-29), so beginners read them on every pick.
- **Consensus line**: the Games page note "Consensus lines from free public data, not BetMGM", which covers every game price in the app.
- **Bankroll**: Betting 101 lesson 7 and the practice slip's "budget" word. This is the safe-betting word.

Left out on purpose: **Sportsbook** touches the BetMGM labeling rule. **Projection / Estimated edge / Grade / Model lean** touch how the unproven model is described, and that is Nebula's area. **Snapshot / Capture time** are better done together with Opening/Closing line later. **Pass** is Nebula's approved text.

Checked in `app/src/glossary.js` (2026-12-31): the keys are `bankroll`, `record`, `last-5`, `points-per-game`, `consensus`. None of the five has `technical`, `misconception` or `related` yet. No existing test pins them as empty.

Facts checked in code (2026-12-31):
- `scripts/pick_reasons.py`: Record, Points a game and Last 5 use **this season's regular-season games only**, from final scores, so overtime counts. Ties show as "T" and as a third number. Home/away leave out neutral-site games, which get their own count. Last 5 takes the last 5 games (fewer early in the season), newest first.
- `app/src/games.js`: last-5 chips read `W 27–20 vs/at Opponent`, with the team's own score first. "vs" means a home game or a neutral-site game, and neutral-site games are marked "(neutral site)"; "at" means away. Points a game is shown to one decimal. The panel says "Records through <date>". The Games page says "Consensus lines from free public data, not BetMGM."
- `app/src/lessons.js`: lesson 2 = moneyline (favorites), 7 = bankroll (the $5,000 / $100 / $1,500 chasing example), 8 = line shopping (−105 / −115 at different books), 12 = regression to the mean ("lost 4 in a row … due?"), 17 = averages and sample size ("one huge game can drag an average"), 20 = matchup and home/away ("check who they played").

## Exact change
Change only `app/src/glossary.js`: add `technical`, `misconception` and `related` to the five entries. **Copy the text below word for word.** Tia (Teacher) may only fix a typo; facts, numbers and lesson numbers must stay. Rules for the text:
- Every example with a price, a .5 number or invented scores says "Made-up" or "made-up".
- No real team names (only "Team A" / "Team B").
- Use the typographic minus "−" (U+2212) in prices and spreads, and the en dash "–" (U+2013) in records and scores, the same as the app's own records.
- In the JS source, apostrophes are escaped (`\'`) like the existing entries; the double quotes stay as plain `"` inside the single-quoted strings.

### `bankroll`
- **technical:** `Your bankroll is money set aside for betting that you can truly afford to lose; rent and bills are never part of it. Each bet is a small, fixed slice. Made-up example: a $500 bankroll with 1 unit = 2% means $10 bets. Ten losses in a row cost $100, 20% of the bankroll, so one bad stretch doesn't wipe it out.`
- **misconception:** `Betting bigger to win back losses (chasing) turns the same bad luck into far bigger damage. Made-up: 4 losses in a row cost $400 at a flat $100, but $1,500 if you double after each loss (Betting 101 lesson 7).`
- **related:** `['unit', 'stake', 'variance']`

### `record`
- **technical:** `Wins–losses in this season's regular-season games, with ties added as a third number. Made-up 6–4–1 = 6 wins, 4 losses, 1 tie in 11 games. Overtime counts and playoff games don't. Game cards split it into home, away and neutral-site games; check the "Records through" date to see how current it is.`
- **misconception:** `A better record doesn't make a team the better bet. Everyone, the sportsbook included, can see it, so it's usually already in the price: a made-up 9–2 favorite at −300 needs 75.0% to break even (Betting 101 lesson 2).`
- **related:** `['last-5', 'points-per-game', 'division-place', 'moneyline']`

### `last-5`
- **technical:** `This season's 5 most recent regular-season games, newest first. W = won, L = lost, T = tie, then their score first. "vs" = at home (or a neutral site, which is marked), "at" = away. Made-up "W 27–20 at Team B" = won 27 to 20 away. Early in the season it shows fewer than 5.`
- **misconception:** `A hot or cold last 5 doesn't decide the next game. Losing 4 in a row doesn't make a team "due", five games mix skill with lots of luck, and the line already knows those results (Betting 101 lesson 12).`
- **related:** `['record', 'points-per-game', 'variance', 'head-to-head']`

### `points-per-game`
- **technical:** `Points scored ÷ games played, and points allowed ÷ games played, in this season's regular-season games, overtime included, to one decimal. Made-up: 22, 31, 17 and 24 scored in 4 games = 94 ÷ 4 = 23.5 scored a game.`
- **misconception:** `One big game can pull an average up. Made-up scores of 45, 10, 12 and 13 average 20.0 points, yet 3 of the 4 games were 13 or fewer. The average doesn't say who they played (Betting 101 lessons 17 and 20).`
- **related:** `['record', 'last-5', 'total', 'spread']`

### `consensus`
- **technical:** `A consensus line is one typical line and price that sums up many sportsbooks, not one book's number. Made-up: if most books have Team A −3 and one has −3.5, the consensus is −3. The Games page copies consensus lines from free public data when the app's data is refreshed, so they can be out of date by kickoff.`
- **misconception:** `A consensus line isn't a price you can bet. Your own sportsbook may be a half-point or a few cents off, and that changes the bet: made-up −105 needs 51.2% to break even, −115 needs 53.5% (Betting 101 lesson 8).`
- **related:** `['line', 'sportsbook', 'snapshot', 'closing-line']`

Then run `node app/build.js` so `app/index.html` picks it up.

## Where the numbers come from (hand-checked)
Bianca: put these in a short comment above the `bankroll` entry, like the T54c comment above `line`:
- Bankroll: $500 × 2% = $10 per unit. 10 losses × $10 = $100. $100 ÷ $500 = 0.20 = 20%.
- Chasing (lesson 7's numbers): flat 4 × $100 = $400; doubling $100 + $200 + $400 + $800 = $1,500.
- Record: 6 + 4 + 1 = 11 games.
- −300: 300 ÷ (300 + 100) = 300 ÷ 400 = 0.75 → 75.0% (`odds.formatPct(odds.breakEven(-300))`, same as the `moneyline` mix-up).
- Last 5: "W 27–20": 27 > 20 → W.
- Points scored: 22 + 31 = 53; 53 + 17 = 70; 70 + 24 = 94; 94 ÷ 4 = 23.5.
- Average pulled up: 45 + 10 = 55; 55 + 12 = 67; 67 + 13 = 80; 80 ÷ 4 = 20.0. Games with 13 or fewer: 10, 12, 13 → 3 of 4.
- −105: 105 ÷ 205 = 0.51220 → 51.2%; −115: 115 ÷ 215 = 0.53488 → 53.5% (`odds.formatPct(odds.breakEven(…))`, same as lesson 8).
- Consensus: books at −3, −3, −3.5 → the typical (most common) line is −3.

## Character counts (hand-counted, limits technical ≤ 320, misconception ≤ 220)
| key | technical | misconception |
|---|---|---|
| `bankroll` | ~308 | ~207 |
| `record` | ~298 | ~215 |
| `last-5` | ~272 | ~199 |
| `points-per-game` | ~214 | ~203 |
| `consensus` | ~310 | ~208 |

Several are close to the limit. If the test finds one over by a few characters, tell Paige or the Manager; don't cut facts on your own.

## Files
- `app/src/glossary.js` (five entries, three fields each, plus the math comment)
- `app/index.html` (rebuilt with `node app/build.js`, not hand-edited)
- new `app/test/t54d-bankroll-record-consensus-words.test.js`

## Acceptance checks
1. When I open Learn → Betting 101 → lesson 7 (Bankroll basics) and tap the underlined **bankroll**, the help sheet shows "The exact meaning", "Common mix-up" and "Related words". When I tap **Unit** under Related words, Unit's sheet opens as before.
2. When I open Learn → Games, open the top "What this means" note and tap **Consensus lines**, the sheet shows the three new sections. Tapping **Line** under Related words opens Line's sheet.
3. When I open a game card's "How they're doing" panel (real data) and tap **Record**, the sheet shows the three new sections. Tapping **Last 5 games** under Related words opens Last 5 games with its three sections, and tapping **Points a game** from there does the same.
4. When I open the Glossary tab and tap each of the five words, I see all three new sections. The short meaning, story, "On this screen" and rule read exactly as before.
5. When I search the Glossary tab or library search for "bankroll", "record", "last five", "ppg", "consensus" or "form", I get the same results as before (search only reads term, aliases and short meaning).
6. When I view the Bankroll and Consensus line sheets at 320px, the page doesn't scroll sideways. Using only the keyboard, I can Tab to each Related word and open it with Enter. The numbers match the hand checks above, there are no promise words, and every existing test passes with no edits to old expected values.

## Tests to add (`app/test/t54d-bankroll-record-consensus-words.test.js`)
Copy the shape of `app/test/t54c-line-stake-payout-words.test.js` with `FIVE = ['bankroll', 'record', 'last-5', 'points-per-game', 'consensus']`:
- **Exact text:** each of the 10 text fields equals the spec text exactly (pin it, so later edits are deliberate). Each `related` deep-equals the listed array.
- For the five keys: `technical` is ≤ 320 characters and `misconception` is ≤ 220. Each related key is a real glossary key, not the word itself, with no repeats and no `pass`.
- `render.renderHelpEntry(key)` shows the three headings in E6 order (after "On this screen" and the story, before the video note), with the related words in the listed order.
- **Number checks** (build from the app's math where it exists):
  - `odds.formatPct(odds.breakEven(-300)) === '75.0%'`, and it appears in `record.misconception`;
  - `odds.formatPct(odds.breakEven(-105)) === '51.2%'` and `odds.formatPct(odds.breakEven(-115)) === '53.5%'`, both in `consensus.misconception`;
  - plain arithmetic asserts: `500 * 0.02 === 10`, `10 * 10 === 100`, `100 / 500 === 0.2`, `4 * 100 === 400`, `100 + 200 + 400 + 800 === 1500`, `6 + 4 + 1 === 11`, `(22 + 31 + 17 + 24) / 4 === 23.5`, `(45 + 10 + 12 + 13) / 4 === 20`, and `[45, 10, 12, 13].filter(x => x <= 13).length === 3`;
  - the dollar amounts in `bankroll.technical` are exactly `['$500', '$10', '$100']`, and in `bankroll.misconception` exactly `['$400', '$100', '$1,500']`. **Use a regex that allows the comma** (e.g. `/\$\d{1,3}(?:,\d{3})*(?:\.\d+)?/g`). The T54c tester's `/\$\d+…/` would read "$1,500" as "$1".
- **Lesson references:** lesson N = `LESSONS[N - 1]`. Assert `LESSONS[1].id === 'moneyline'`, `LESSONS[6].id === 'bankroll'`, `LESSONS[7].id === 'line-shopping'`, `LESSONS[11].id === 'regression-to-mean'`, `LESSONS[16].id === 'prop-averages'`, `LESSONS[19].id === 'matchup-home-away'`, and that lesson 7 contains "$1,500".
- **App facts the text states:** `games.js` source contains `'Records through '` and `(neutral site)`, and its Games note contains "Consensus lines" and "free public data". These are plain string checks on the source file, so a later wording change there flags this text for review.
- **Text hygiene** (same as the T54 tester):
  - any text with a price, a digit-.5 number or an invented score says "made-up" (case-insensitive);
  - no real team names (check against `app/src/teams.js`, both full names and nicknames);
  - typographic "−" for minus prices or spreads, and no ASCII "-" directly before a digit;
  - no "undefined", "NaN" or double spaces;
  - every text ends with "." or ")".
- Banned-word check with `plain.bannedIn`.
- **Search unchanged:** strip the three new fields from the five words, then compare the Glossary-tab filter and `library-search` results for "bankroll", "record", "last five", "ppg", "consensus", "form", "made-up", "$1,500", "chasing", "due".
- **Untouched:**
  - `break-even`, `hit-rate`, `pass` and `sportsbook` still have no `technical` or `misconception` field;
  - the T54, T54b and T54c entries are byte-identical to before this change;
  - the five words' `term`, `aliases`, `short`, `story`, `screen` and `rule` are unchanged.
- **Browser test**, served locally with `app/test/serve.js` with outside requests blocked as in T54c:
  - checks 1, 2, 4 and 6 at 320 / 390 / 1280;
  - plus a double-click on a new Related word, which should open only one sheet (T49 behaviour).
  - The test fixture has no "How they're doing" data, so check 3 runs through the Glossary tab (open Record, then Related → Last 5 games → Points a game). Don't add form data to the shared fixture.

## Size limits
- 15 new fields (10 text, 5 related lists), within the limits above.
- `app/index.html` grows by under 4 KB. No new JS file and no CSS change.

## What must NOT change
- Any existing glossary text, aliases, examples or formulas, or any other entry. In particular, this task doesn't touch Nebula's approved Break-even, Hit rate and Pass text, or the Payout entry and its label (open question 6 in the 2026-12-30 report).
- The T54, T54b, T54c, T48 and E6 entries.
- `render.js`, `ui.js`, `games.js`, `pick_reasons.py`, `library-search.js`, `index.template.html`, lessons, styles, labels, picks, grades, backtest numbers and data files. No layout, search or data change. No network and no new data source.

## Open questions (safe defaults; build can go ahead)
1. **Consensus "typical" wording.** The app doesn't compute the consensus itself; it copies the lines from free public data, and the method behind that source isn't documented in the repo. Default: describe it generally ("one typical line … sums up many sportsbooks"), as the existing short meaning does, and don't claim an average or a median. Other options: (b) Rae checks the data source's method and we name it later; (c) drop the made-up −3 / −3.5 example.
2. **Gambling helpline in Bankroll.** Lesson 7 and the footer already show 1-800-GAMBLER. Default: not repeated here, to stay under the size limit. Other options: (b) a later task adds it to the Bankroll rule line. That changes existing text, so it would go to Nebula.
3. **Words still without the sections** (Division place, Last meetings, Neutral site, Snapshot, Capture time, Opening/Closing line, position words…). Default: not in this task. They can be a T54e with the same pattern. Sportsbook, Projection, Estimated edge, Grade and Model lean go separately because their text touches the BetMGM label or how the unproven model is described.

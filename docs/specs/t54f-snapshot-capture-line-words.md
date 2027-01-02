# T54f — "Exact meaning / Common mix-up / Related words" for Snapshot, Capture time, Opening line, Closing line and Reverse line movement (glossary)

Paige (Planner), 2027-01-02. Follow-up named in T54e's open question 3 (`docs/specs/t54e-game-card-weather-demo-words.md`). Source: BRIEF §6 ("Teach … through short examples"), BRIEF §8 ("'?' help everywhere"), the education roadmap §5 "Expanded glossary" (`docs/specs/improvements-12.md`, E6), and Nebula's 2026-11-28 rule "keep teaching text short … easy bullet points". Same pattern as T48, T54, T54b, T54c, T54d and T54e. Needs no answer from Nebula: it only fills in optional glossary sections that already exist for five words that don't have them yet. No new screen, layout, data, label, link or wording format.

**Build after T54e** (same file). This spec doesn't touch any T54, T54b, T54c, T54d or T54e word.

## Why these five
Words still without the sections (checked in `app/src/glossary.js`, 2027-01-02): RB1, QB, RB, WR, TE, Worth a look, Snapshot, Backtest, Projection, Estimated edge, Grade, Model lean, Capture time, Sportsbook, and Opening line, Closing line, Reverse line movement (RLM) and Public betting %, which only have Related words. (Break-even, Hit rate and Pass are Nebula's approved text and stay as they are.)

All four words named for T54f are real glossary entries, shown underlined in the app, and none has all three sections, so none is dropped:
- **Snapshot** (`snapshot`): none of the three. Underlined in the Best Props data bar ("Snapshot as of …" on the demo, "IMPORTED SNAPSHOT" on pasted data).
- **Capture time** (`capture-time`): none of the three. Underlined as "Captured" on every Best Props card.
- **Opening line** (`opening-line`): has Related words only. Underlined in Betting 101 lesson 13.
- **Closing line** (`closing-line`): has Related words only. Underlined in lesson 13 and on the Results "Game lines" card ("using the closing lines").

Fifth word, to make a set of five as T54e did:
- **Reverse line movement** (`reverse-line-movement`): has Related words only. Underlined in lesson 14, the lesson right after the open/close lesson, and its Related words already point to Opening line.

For Opening line, Closing line and RLM, this task adds only `technical` and `misconception`. Their existing `related` lists stay exactly as they are.

Left out on purpose:
- **Public betting %**: next in line for the same group (lesson 14), but 5 is the usual set size. It can go in a later task.
- **Sportsbook** touches the BetMGM labeling rule.
- **Projection / Estimated edge / Grade / Model lean / Worth a look / Backtest** touch how the unproven model and its results are described, and that is Nebula's area.
- **The position words (QB/RB/WR/TE/RB1)**: `app/test/glossary-e6.test.js` and the T54e test use `qb` as the example of a word with no new sections.

No existing test pins these five as empty. The T54d and T54e tests pin `consensus.related` and `demo-data.related`, which list `snapshot`, `closing-line` and `capture-time`. Those lists don't change. The T54e browser test opens Snapshot from Demo data's Related words and checks only its title and short text, so it keeps passing. `e12-tester.test.js` checks only search and the Ask box for Opening/Closing line.

Facts checked in code (2027-01-02):
- `app/src/freshness.js` `priceStatus(market, game, refTime)`: a price is judged only if it has odds, isn't an opening, closing or historical price (`PAST_TYPES`), has a capture time, was captured before kickoff, the game hasn't started, the capture time isn't more than 1 hour after "now", and it's no more than `STALE_AFTER_HOURS = 12` hours old (`ageHours > 12` is stale, so exactly 12 is still fresh). The stale reason reads "Price is N hours old (limit 12)" with N rounded. Past types read "This is an opening price from the past, not a current price" (same for "a closing" and "a historical").
- `freshness.referenceTime`: "now" is the device clock for anything pasted. Only the built-in demo is judged at its own `generated_at`.
- `app/src/cards.js` `decideVerdict`: any price that isn't fresh gets a Pass. (Non-BetMGM prices also get a Pass, earlier in the same function. This text doesn't mention BetMGM at all.)
- `app/src/schema.js`: `SNAPSHOT_TYPES = ['current', 'opening', 'closing', 'historical']`, and each price can carry `captured_at`.
- `app/src/render.js` `renderStatus`: demo bar reads "Snapshot as of <time> · Source: …"; pasted data reads "IMPORTED SNAPSHOT" and "Made <time> · Source: …", plus "Price freshness is checked against this device's clock." `renderCard`: "Captured <time or unknown> · Source: … · Type: …".
- `app/src/results.js`: the Game lines card says "Worked out after the games, using the closing lines."
- `app/src/lessons.js`: lesson 11 = `closing-line-value`, 13 = `line-movement` (made-up Team A opens −2.5 −110, closes −4.5 −110; "lines move as news comes out"; quiz: a bet keeps the line you took), 14 = `reading-line-moves` (made-up "70% of bets were on Team B", line moved toward Team A = reverse line movement; public % "often unverified").
- The 12-hour limit is still a proposal waiting on Nebula (`docs/freshness-rule.md`). The text below states today's code, and the test pins it to `STALE_AFTER_HOURS`, so if Nebula changes the limit the test flags this text (see open question 1).

## Exact change
Change only `app/src/glossary.js`: add `technical`, `misconception` and `related` to `snapshot` and `capture-time`, and `technical` and `misconception` to `opening-line`, `closing-line` and `reverse-line-movement`. **Copy the text below word for word.** Tia (Teacher) may only fix a typo. Facts, numbers and lesson numbers must stay. Rules for the text (same as T54e):
- Every example with a price, a .5 number or a time-of-day example says "Made-up" or "made-up".
- No real team names (only "Team A" / "Team B").
- Use the typographic minus "−" (U+2212) in prices and spreads.
- In the JS source, apostrophes are escaped (`\'`) like the existing entries. The double quotes stay as plain `"` inside the single-quoted strings.

### `snapshot`
- **technical:** `A snapshot is a saved file of games, prices and past stats. It doesn't update by itself. The data bar shows when it was made and where it came from. Each price inside has its own capture time and a type: current, opening, closing or historical. Opening, closing and historical prices always get a Pass.`
- **misconception:** `A snapshot isn't live. Prices and news can change after it was made, so a card can show a price that has since moved. Check the time on the data bar and each card's Captured time (Betting 101 lesson 13).`
- **related:** `['capture-time', 'demo-data', 'opening-line', 'closing-line']`

### `capture-time`
- **technical:** `The time a price was copied, shown as "Captured" on each card. A price gets a verdict only if it was copied before kickoff, the game hasn't started, and it's no more than 12 hours old. Made-up: copied at 9:00 am, it's still judged at 8:00 pm (11 hours) but is a Pass at 10:00 pm (13 hours).`
- **misconception:** `Captured isn't when the snapshot was made. Each price has its own time, so an early one can be old even in a new snapshot. A recent capture time means the price was current then, not that it still is.`
- **related:** `['snapshot', 'line', 'steam', 'clv']`

### `opening-line` (keep `related` as it is: `['closing-line', 'line', 'steam']`)
- **technical:** `The first line and price a sportsbook posts for a game, often days before kickoff. Made-up: Team A opens −2.5 −110, then the line can move as news and bets come in. A price marked "opening" in a snapshot gets a Pass on Best Props: it's from the past, not a current price.`
- **misconception:** `Your bet keeps the line you took, even if the line moves later. Made-up: you take Team A −2.5 at the open, it closes −4.5, and Team A wins by 3: your bet still wins (Betting 101 lesson 13).`

### `closing-line` (keep `related` as it is: `['opening-line', 'clv', 'line']`)
- **technical:** `The last line and price before kickoff, when the market has seen the week's news and bets. Made-up: Team A opens −2.5 −110 and closes −4.5 −110, so −4.5 −110 is the close. A price marked "closing" in a snapshot gets a Pass on Best Props: it's from the past, not a current price.`
- **misconception:** `The close is the market's last guess, not the result. Made-up: Team A closes −4.5 and wins by only 1, so Team A −4.5 loses. Beating the close is a sign of a good price, not proof a bet wins (Betting 101 lesson 11).`

### `reverse-line-movement` (keep `related` as it is: `['steam', 'public-betting', 'opening-line']`)
- **technical:** `Reverse line movement is when most bets are on one side, but the line moves as if the other side were getting them. Made-up: a website says 70% of bets are on Team B, yet Team A goes from −2.5 to −4.5, so Team A costs 2 points more and Team B gets 2 more.`
- **misconception:** `RLM isn't proof that pros bet a side, or that the side will win. Public betting % online is often unverified, and lines also move on news like injuries (Betting 101 lesson 14).`

Then run `node app/build.js` so `app/index.html` picks it up.

## Where the numbers come from (hand-checked)
Bianca: put these in a short comment above the `capture-time` entry, like the T54e comment above `division-place`:
- Capture time: 9:00 am → 8:00 pm = 11 hours; 11 ≤ 12 → still judged. 9:00 am → 10:00 pm = 13 hours; 13 > 12 → Pass, reason "Price is 13 hours old (limit 12)" (`freshness.priceStatus`, `STALE_AFTER_HOURS = 12`; exactly 12 is still fresh because the check is `ageHours > 12`).
- Opening / closing: Team A −2.5 −110 → −4.5 −110 (lesson 13's made-up game). Margin 3: 3 > 2.5 → −2.5 wins (3 < 4.5, so −4.5 would lose; not stated). Margin 1: 1 < 4.5 → −4.5 loses.
- RLM: 4.5 − 2.5 = 2 points (Team A −4.5 = Team B +4.5, up from +2.5). 70% is lesson 14's made-up website number.
- No break-even % appears in this task.

## Character counts (hand-counted, limits technical ≤ 320, misconception ≤ 220)
| key | technical | misconception |
|---|---|---|
| `snapshot` | ~302 | ~203 |
| `capture-time` | ~290 | ~200 |
| `opening-line` | ~271 | ~189 |
| `closing-line` | ~277 | ~213 |
| `reverse-line-movement` | ~255 | ~176 |

Snapshot's technical and Closing line's mix-up are close to the limit. If the test finds one over by a few characters, tell Paige or the Manager. Don't cut facts on your own.

## Files
- `app/src/glossary.js` (five entries: 12 new fields plus the math comment)
- `app/index.html` (rebuilt with `node app/build.js`, not hand-edited)
- new `app/test/t54f-snapshot-capture-line-words.test.js`

## Acceptance checks
1. When I open Best Props, tap **Load demo** and tap **Snapshot** in the data bar, the help sheet shows "The exact meaning", "Common mix-up" and "Related words". When I tap **Capture time** under Related words, its sheet shows the three new sections too.
2. When I tap **Captured** on a demo card on Best Props, the Capture time sheet shows the three new sections. Tapping **Snapshot** under Related words opens Snapshot's sheet.
3. When I open Betting 101 lesson 13 and tap **opening line**, then **closing line**, each sheet shows "The exact meaning" and "Common mix-up", and the same Related words as before, in the same order. When I open lesson 14 and tap **Reverse line movement**, I see the same.
4. When I open the Glossary tab and tap each of the five words, I see all three sections. The short meaning, story, "On this screen" and rule read exactly as before.
5. When I search the Glossary tab or library search for "snapshot", "captured", "timestamp", "opener", "the close", "rlm" or "stale", I get the same results as before (search only reads term, aliases and short meaning).
6. When I view the Snapshot and Closing line sheets at 320px, the page doesn't scroll sideways. Using only the keyboard, I can Tab to each Related word and open it with Enter. The numbers match the hand checks above, there are no promise words, nothing mentions BetMGM, and every existing test passes with no edits to old expected values.

## Tests to add (`app/test/t54f-snapshot-capture-line-words.test.js`)
Copy the shape of `app/test/t54e-game-card-weather-demo-words.test.js` with `FIVE = ['snapshot', 'capture-time', 'opening-line', 'closing-line', 'reverse-line-movement']`:
- **Exact text:** each of the 10 text fields equals the spec text exactly. `snapshot.related` and `capture-time.related` deep-equal the listed arrays; `opening-line`, `closing-line` and `reverse-line-movement` `related` deep-equal their old arrays (`['closing-line', 'line', 'steam']`, `['opening-line', 'clv', 'line']`, `['steam', 'public-betting', 'opening-line']`).
- For the five keys: `technical` is ≤ 320 characters and `misconception` is ≤ 220. Each related key is a real glossary key, not the word itself, with no repeats and no `pass`.
- `render.renderHelpEntry(key)` shows the three headings in E6 order (after "On this screen" and the story, before the video note), with the related words in the listed order.
- **Number checks** (use the app's own code):
  - `freshness.STALE_AFTER_HOURS === 12`, and the technical text contains `12 hours`.
  - `freshness.priceStatus` with a made-up price (odds −110, `snapshot_type: 'current'`) captured `2026-10-04T09:00:00-04:00`, kickoff `2026-10-04T23:30:00-04:00`: at `20:00` the result is `fresh: true`; at `22:00` it is `fresh: false` with reason `Price is 13 hours old (limit 12)`; at exactly `21:00` (12 hours) it is still `fresh: true`.
  - Same price with `captured_at` missing → `fresh: false`; captured at kickoff → reason `Price was captured after kickoff`.
  - `snapshot_type: 'opening'` → reason `This is an opening price from the past, not a current price`; `'closing'` → `This is a closing price from the past, not a current price`; `'historical'` → `This is a historical price from the past, not a current price`. `cards.decideVerdict` gives `pass` for a card whose price isn't fresh.
  - Plain arithmetic: `3 > 2.5`, `3 < 4.5`, `1 < 4.5`, `4.5 - 2.5 === 2`.
- **Lesson references:** lesson N = `LESSONS[N - 1]`. Assert `LESSONS[10].id === 'closing-line-value'`, `LESSONS[12].id === 'line-movement'` and its example title contains `opens −2.5 −110 and closes −4.5 −110`, and `LESSONS[13].id === 'reading-line-moves'` and its text contains `70% of bets` and `unverified`.
- **App facts the text states** (plain string checks on source files, so a later wording change there flags this text for review):
  - `freshness.js` contains `var STALE_AFTER_HOURS = 12;`, `ageHours > STALE_AFTER_HOURS` and `opening: 'an opening', closing: 'a closing', historical: 'a historical'`;
  - `schema.js` contains `['current', 'opening', 'closing', 'historical']`;
  - `render.js` contains `term('snapshot', 'Snapshot') + ' as of`, `'IMPORTED '` and `term('capture-time', 'Captured')`;
  - `results.js` contains `term('closing-line', 'closing lines')`;
  - `index.template.html` contains `>Best Props<`.
- **Text hygiene** (same as the T54e tester):
  - any text with a price, a digit-.5 number, a digit–digit score or a `$` amount says "made-up" (case-insensitive); also `capture-time.technical` (it has clock times) says "Made-up";
  - no real team names (check against `app/src/teams.js`, full names and nicknames; no exceptions needed);
  - no ASCII "-" directly before a digit;
  - no "undefined", "NaN" or double spaces;
  - no "BetMGM" (case-insensitive) in any of the 10 texts;
  - every text ends with "." or ")".
- Banned-word check with `plain.bannedIn`.
- **Search unchanged:** strip the new fields from the five words, then compare the Glossary-tab filter and `library-search` results for "snapshot", "captured", "timestamp", "opener", "the close", "rlm", "stale", "made-up", "historical", "12 hours", "pros".
- **Untouched:**
  - `break-even`, `hit-rate`, `pass` and `sportsbook` still have no `technical` or `misconception` field, `qb` still has none of the three, and `public-betting` still has only `related`;
  - the T54, T54b, T54c, T54d and T54e entries (including `consensus` and `demo-data`) are byte-identical to before this change (pin to the fixed commit pair, as the T54e tester did);
  - the payout entry is byte-identical (its label question is still open);
  - the five words' `term`, `aliases`, `short`, `story`, `screen` and `rule` are unchanged.
- **Browser test**, served locally with `app/test/serve.js` with outside requests blocked as in T54e:
  - checks 1, 2, 4 and 6 at 320 / 390 / 1280 (Best Props → Load demo → data bar "Snapshot" → Related → Capture time; a demo card's "Captured" → Related → Snapshot);
  - check 3 through Betting 101 lessons 13 and 14 (or through the Glossary tab if the lesson words are hard to reach in the fixture; say which in the test);
  - plus a double-click on a new Related word, which should open only one sheet (T49 behaviour).
  - Taller sheets can move words that older double-click tests aim at (T54b needed one such fix). If an old test breaks only because a sheet got taller, tell the Manager before changing it.

## Size limits
- 12 new fields (10 text, 2 related lists), within the limits above.
- `app/index.html` grows by under 4 KB. No new JS file and no CSS change.

## What must NOT change
- Any existing glossary text, aliases, examples or formulas, or any other entry. In particular, this task doesn't touch Nebula's approved Break-even, Hit rate and Pass text, or the Payout entry and its label (open question 6 in the 2026-12-30 report).
- The T54, T54b, T54c, T54d, T54e, T48 and E6 entries, and the existing `related` lists of Opening line, Closing line and RLM.
- `freshness.js` (including the 12-hour limit), `cards.js`, `render.js`, `ui.js`, `schema.js`, `results.js`, `library-search.js`, `index.template.html`, lessons, styles, labels, picks, grades, backtest numbers and data files. No layout, search or data change. No network and no new data source.

## Open questions (safe defaults; build can go ahead)
1. **The 12-hour limit is still a proposal** (`docs/freshness-rule.md`, not yet approved by Nebula). Default: the glossary states today's rule (12 hours), the same as Capture time's existing "On this screen" line, and the test pins it to `STALE_AFTER_HOURS`. If Nebula picks another limit later, that task updates this text too. Other options: (b) leave the number out ("no more than a set number of hours old"), which is vaguer for beginners; (c) hold Capture time until Nebula answers and build only the other four.
2. **Fifth word.** Default: Reverse line movement (lesson 14, links to Opening line). Other options: (b) Public betting % instead (same lesson, also has only Related words); (c) add both and make it a set of six.
3. **Words still without the sections after this** (Public betting %, Sportsbook, Projection, Estimated edge, Grade, Model lean, Worth a look, Backtest, the position words). Default: not in this task. Public betting % can be a small follow-up. The rest go separately because their text touches the BetMGM label, how the unproven model is described, or the old E6 test's `qb` example.

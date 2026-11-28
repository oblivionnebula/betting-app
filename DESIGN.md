# Design pass 2026-11-28 "signature" (Nebula: "unique, not AI, not a tech company; interactive"). Adds to brand v1 below; where they differ, this wins.

Built with three skills: Taste (anti-generic rules), Impeccable (critique + polish), Emil Kowalski (motion). Brand v1 stays: FTS flask logo, lime #A3FF12, black.

- **Headings use the logo's lettering.** Barlow Condensed (600/700/800) for every heading: page titles big and uppercase (LEARN, PROGRESS), section heads ("Locked before kickoff", day headers) uppercase, card titles and the pick headline in 700–800. Inter stays for everything you read (body, buttons, numbers). This replaces "Barlow Condensed for the wordmark only".
- **Chance chips (signature interaction).** Under "Chance it hits" on Our Picks, ten casino chips light up to the chance (48% → 5 lit). They deal in once, left to right (45ms apart). Screen readers skip them (the sentence says it).
- **Chance words never contradict.** If the rounded fraction falls in a different band than the real chance, the line says "a bit under / a bit over" (47% → "Low — a bit under 1 in 2").
- **Our practice pick box:** lime-tinted box with a thin lime border all round (no side stripe).
- **One explanation per page.** Intros open on your first visit to a page, then start folded; Hide / Show intro is remembered and wins. The Props first-time tip is the intro's last bullet. Results/Backtest no longer repeat the intro. The Our Picks intro no longer repeats the 🧠 "not proven" box.
- **Props first.** Load demo / Paste data (was Paste JSON) are one quiet "Practice data" line.
- **Solid bars.** Header, tab bar and slip dock are solid black: nothing shows through.
- **Motion:** buttons, tabs and segments press to 97% in 160ms (strong ease-out); the word sheet slides up (360ms drawer curve) over a 200ms fade; the slip pill bumps once when a leg is added. Reduced motion: no movement; fades and colour changes stay.
- **Small fixes:** "Understand the odds" is a section head now (smaller than the page title); Results shows the player on one line and the bet on the next; kickoff times move as one piece instead of breaking mid-date; the pick card's kickoff sits on its own line; "Blue % =" now reads "The % under each price =".

---

# DESIGN.md — v3 "Sharp Fintech Dark" (Nebula, 2026-11-27). Replaces the v2 black palette below where they differ.

- Tokens (Nebula 2026-11-28 brand v1: FTS flask logo, lime #A3FF12, Barlow Condensed wordmark, Inter everywhere): --bg-canvas #0A0A0A · --bg-surface #161616 (cards) · --bg-elevated #1F1F1F · --border-subtle #373737 (thin 1px) · --border-strong #4A4A4A · --text-primary #F2F2F2 · --text-secondary #B8B8BE (muted) · --text-muted #8A8A8A · --accent-primary #A3FF12 neon lime (soft rgba(163,255,18,.10)) for: the active tab underline, the selected segment outline, primary buttons (black #0A0A0A text on lime, Inter 700), selected states, key calculator/odds results (break-even %), bullet markers (li::marker; inside light .learn boxes they use the box accent instead) · --focus-ring: 2px lime outline, offset 4px · --accent-link #D4D4D4 (links and vocab words, dotted underline, unchanged) · --status-win #10B981 emerald (a bluer green than the lime, 6.5:1+ on every surface) · --status-loss #F43F5E. Team badges unchanged. Flat: no gradients, no glow. Contrast: lime 13.2:1+ on surfaces, black on lime 15.9:1, muted 8.3:1+.
- Type (Nebula 2026-11-28 brand v1): Barlow Condensed 800, uppercase, white, for the FOR THE STREETS wordmark only (fallback "Arial Narrow") · "Betting Lab" under it in Inter 700 lime · Inter (fallback system-ui) for everything else: main page titles 800 · card/lesson/section headings 700 · navigation (tabs and segment row) 600 · body and bullets 400 · buttons 700 · odds and calculator results 800 with tabular-nums (all numbers use tabular-nums). Titles are normal case (e.g. "Understand the odds"), no all-caps headlines. Fonts bundled in app/fonts (latin woff2 from @fontsource, SIL OFL), inlined by build.js: Inter 400/600/700/800, Barlow Condensed 800. Anton and JetBrains Mono removed.
- Brand (Nebula 2026-11-28): the header (every page) shows the lime FTS flask icon (inline SVG, width clamp(38px,6vw,58px)) beside the stacked wordmark; tapping it goes to Learn. The same icon (lime on #0A0A0A) is the favicon. Learn > Start here opens with "Understand the odds": three cards (three columns at 900px+, stacked on phones) and a calculator example (+150 → 40%) with a lime "Try the calculator" button.
- Hairline 1px borders, no heavy shadows. Cards: 16px radius, 18px padding.
- Navigation: 4 tabs with icons: Learn (Games | Props) · Calculators (sliders, break-even cheat sheet, parlay builder) · Glossary · Progress (Results | Backtest). Active #F2F2F2, inactive #A3A3A3.
- Tapping a word opens the bottom sheet: definition, everyday story, on-screen meaning, the math in mono, one-line rule.
- ?, % and ≡ live top-right in the sticky header (every screen), in that order. ≡ opens the menu (Nebula, 2026-11-28): a panel that slides in from the right listing every area in groups (Learn · Practice · Track · Coming soon). Practice starts with Bet Slip (opens the practice slip; lime badge = number of legs; empty state "Your slip is empty. Tap + on any game to add a practice pick.") and My Practice Bets (saved practice tickets; the screen's title too. The Progress segment stays "Tickets" because the longer name wraps at 390px). Everything there is pretend money.
- Our practice pick (Nebula, 2026-11-28): on Games, the pick's button has a 2px lime outline and a small "OUR PICK" tag (black on lime, Inter 700). Lime fill (black text) means "in your slip"; a pick that's in the slip keeps an outer lime ring. On Our Picks, the "Our practice pick: …" line has a 4px lime left border on a soft lime band.
- Green = win / why it hits. Rose = miss / why it misses / vig and warnings.

## Learning moments (Nebula, 2026-11-27)

- Every teaching moment uses the `.learn` box so people know "this is learning": first-time tip, the help/glossary sheet's story · on this screen · rule, break-even and Pass explainers, the honest parlay line in the slip, "News is for learning", the "What's a prop?" box and every prop breakdown, and short teaching notes.
- Look: off-white background `#F7F4EC`, dark text `#1A1D24`, label "🧠 Learning moment" (or "🧠 What this means") in `#2B4C9B`, 1px `#E6E0D2` border, 16px radius, 16px padding, Inter 15px/1.5, numbers JetBrains Mono. Underlined words inside it: `#2B4C9B` with a dotted underline. All pass WCAG AA (checked in app/test/learn.test.js).
- 🧠 is the one approved emoji in the app (exception to "no emoji"). Use it only on learning moments.
- Prop breakdowns follow Nebula's format: In plain English · The price (risk/win in $100 and $10, plus the break-even %) · Why .5? (first card only) · One-line rule. Generated from the card's real data, never invented.

---

# Look & feel (concept v1, 2026-11-27)

Design canvas (Nebula's, private): https://claude.ai/artifact/RizPmv3Pm2qJMaokywsg3t
Screens: Best Props · Prop detail with "?" help · Game lines · Backtest · Practice journal (paper bets + live score) · Results (past picks + weekly parlay log).

Goal: looks like a carefully made sports-desk app, not an AI demo. No gradients, no emoji, no glowing cards.

**v2 (2026-11-27): black and modern.**

- Ground `#0A0A0B`, cards `#141416` with `1px #26262A` border, inset/track `#222226`, radius 16px
- Text `#F5F5F4`; secondary `#A1A1AA`
- Primary buttons: light `#F5F5F4` with dark `#0A0A0B` text
- "Worth a look" / hits: blue `#6B9BFF` (chip `#1E2A4A` on `#A9C1FF`)
- "Pass" / misses / live / demo warnings: orange `#F08A4B` (chip `#3A1F12` on `#FDBA8C`)
- Type: Inter for text; Space Grotesk with tabular numbers for every price, line and stat
- Mobile first (390px wide), touch targets ≥ 44px, bottom tab bar: Props · Games · Practice · Results · Backtest
- "?" = round 44px button → bottom sheet: THE EVERYDAY STORY · ON THIS SCREEN · one-line rule (+ "Video explainer coming soon")
- Every screen shows data status plainly: DEMO / sportsbook / capture time
- Voice: Anissa is learning out loud — "I'm not a sports girl. I'm learning this out loud, and every pick shows my work."

## Rules added 2026-11-27 (Nebula)

- **Odds always come with their percentage.** Anywhere American odds appear, show the break-even % right next to it (e.g. `−115 53.5%`, blue). Applies to cards, game lines, parlays, practice bets and results.
- **Odds calculator on every screen.** Round `%` button fixed bottom-right (above the tab bar). Opens a sheet: inputs Odds (accepts −, – or − signs and +) and Stake; outputs Must win (break-even %), Profit if it hits, Total back, plus one plain-English sentence. Invalid odds → friendly message.
- **Break-even "?" uses this exact explanation** (Nebula approved):
  - Story: You and a friend flip coins. Every loss you pay her $110, every win she pays you $100. Win exactly half and you still lose money. To come out even you must win a little more than half: 52.4% of the time.
  - On this screen: The odds are the cost of the bet; break-even turns that cost into a percentage.
  - Table: −110 = risk $110 to win $100 → 52.4% · −115 = risk $115 to win $100 → 53.5% · +120 = risk $100 to win $120 → 45.5%
  - Example: 10 bets at −110, $110 each: win 5, lose 5 → +$500 −$550 = down $50. Win 6, lose 4 → +$600 −$440 = up $160.
  - Rule: Break-even is the passing grade. Only interested if you believe it hits more often than that.
- **Hit rate "?"**: hit rate is what happened (the past); break-even is the price. Want the first comfortably above the second, over lots of games, not just 5.
- **Pass "?"**: like judging a TV deal from another store's flyer from yesterday. No fresh BetMGM price → no verdict. Pass ≠ bad bet; it means "can't judge right now."

## Plain-language rule (Nebula, 2026-11-27) — applies to every screen

This is betting for people who know NOTHING about betting. Assume the reader doesn't know what "stake", "odds", "line", "unit" or "hit" means.

- **Two help buttons on every screen**, bottom-right above the tab bar: `?` (glossary: search any word; each term opens to an everyday story, what it means in the app, and a one-line rule) and `%` (odds calculator). Every calculator field has its own `?`.
- **Keep the real betting words** (Over 62.5, RB1, push, parlay…) so people learn the language. **Do NOT put ? icons everywhere** (Nebula, 2026-11-27 — too busy).
- **Underlined words instead:** every betting term, number and label gets a dotted underline. **Hover** (desktop) or **tap/focus** (phone, keyboard) shows a small tooltip with a one-sentence meaning, e.g. "RB1 — The team's main running back." + "Tap for more". Tapping opens the help panel at that word. Must be a real `<button>` so keyboard users can reach it.
- **Visible `?` only in two places:** next to **Break-even** and **Pass** (the app's two signature ideas).
- **Corner help stays on every screen:** round `?` (Ask · Words · % calculator) and `%`.
- **First-time tip** at the top of Best Props: "New to betting? Hover over or tap any underlined word to see what it means, or tap the ? in the corner to ask anything." with a "Got it" button that hides it.
- **Ask box** in the help panel: people type "what is RB1?" or "what does over 62.5 mean?" and get the everyday story / in the app / one-line rule answer. v1 matches the question to the glossary (no AI service, no cost). A real AI helper is a later task (T13).
- Plain sentences: if a sentence needs betting knowledge to understand, rewrite it or put a `?` on the word.
- Starter glossary terms: Over/Under, Half-point line (.5), RB1/WR1/QB1, QB, RB, WR, TE, Rushing yards, Passing yards, Receptions, Worth a look, Demo data, Snapshot, Stake, Odds, Minus odds, Plus odds, Break-even, Payout, Moneyline, Spread, Total (over/under), Prop, Line, Push, Hit/miss, Hit rate, Unit, Parlay, Leg, Pass, Sportsbook, Juice (vig), Bankroll, Backtest.

## Grades on every pick (Nebula, 2026-11-27)

Every prop card shows, next to the price:
- **Grade (A–F/PASS) + Evidence Score /100** from `scripts/grade_props.py` — label it "Evidence score", NEVER "chance to win". A is disabled ("Capped at B") until a rule passes 100+ tested bets at 54%+.
- **Why** (green-ish/blue bullets) and **Watch out** (orange bullets) in plain English, straight from the grader.
- **Tested record** line, e.g. "Picks like this: 21–19 (52.5%) in 40 tested bets — promising, not proven."
- PASS cards say why (no clear lean / not enough games / no fresh price).
- "?" on Evidence score: everyday story = a report card for the evidence, not a promise; rule = "A strong case can still lose."

## Weather is automatic, always (Nebula, 2026-11-27)

- NEVER tell the user to "check the weather". The app checks it.
- Every outdoor/open-roof game pulls a live forecast for the stadium at kickoff time from **Open-Meteo** (free, no key, works from the browser): temperature (°F), wind & gusts (mph), rain chance & amount. Refresh every 30 minutes until kickoff, then every 10 minutes during the game. Dome/closed-roof games show "Indoors — weather doesn't matter".
- Show it in plain words on every game and prop card, e.g. "☀️ 58°F, light wind (6 mph)" / "🌧️ 38°F, rain likely, wind 18 mph — passing usually suffers". Use icons from the icon set, not emoji, in the real build.
- Store each fetched forecast with its time, so backtests and graded picks record the weather that was known before kickoff.
- Grader: wind ≥ 15 mph or heavy rain or ≤ 32°F outdoors counts as bad weather (lowers Overs on passing/receiving, supports Unders).
- Needs a stadium list with latitude/longitude and roof type (`data/stadiums.json`).

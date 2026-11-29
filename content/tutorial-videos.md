# Tutorial videos — "Word of the Week"

Draft by the Teacher, 2026-11-27. For Nebula to approve. Designer reviews after (see "Designer notes").

Short vertical videos that teach one betting word in about 25 seconds. They match the app: same words, same numbers, same three parts as the "?" help panel (`app/src/glossary.js`).

**What these videos never do:** promise wins, say "lock", push anyone to bet, or show real money. Every number is a practice/example price, and every video ends with the 21+ end card.

---

## Part A — The repeatable format

### Two versions, same script

| | FACE-CAM | NO-FACE ANIMATED |
|---|---|---|
| What you see | Nebula talking to camera (mirror, car, locker room). Word cards pop up over her. | Black screen (#0B0E14). Big words and numbers move in and out. |
| Voice | Her voice, filmed live | Her voice memo laid on top (or captions only) |
| Beat 2 (in the app) | Cut to the app screen recording, her voice continues | Same app screen recording |
| Best for | Building trust, her personality | Weeks she doesn't want to film; fast to remake |
| Made with | Her phone video + Whisper + FFmpeg | HyperFrames (Claude writes it as a web page, renders an MP4) |

### Size

- 9:16 vertical, **1080 × 1920**, 30 frames per second, MP4.
- Length 20–30 seconds. Aim for 26–28.

### The 3 beats (always in this order)

| Time | Beat | What happens |
|---|---|---|
| 0–2s | **Hook + title** | One funny line + the word in big type, e.g. `BREAK-EVEN` |
| 2–10s | **1. THE EVERYDAY STORY** | A real-life comparison. No betting knowledge needed. |
| 10–20s | **2. WHAT IT MEANS IN THE APP** | The app screen, real (demo) numbers, one number highlighted at a time |
| 20–26s | **3. ONE-LINE RULE** | The rule on one card, held long enough to read twice |
| 26–30s | **End card** | `Practice only · 21+ · 1-800-GAMBLER` |

Joke first, lesson second, math last (her strategy doc).

### Visual style (follows DESIGN.md v3 "Sharp Fintech Dark")

**Colors**

| Use | Color |
|---|---|
| Background (no-face) / card fill | `#0B0E14` canvas, `#141923` card |
| Card border | 1px `#232B3A` |
| Main text | `#F3F5F8` |
| Small/secondary text | `#94A3B8` |
| The word being taught | `#93C5FD` with a dotted underline (same as the app's vocab words) |
| Highlight / pointer | `#3B82F6` |
| Win / "why it hits" | `#10B981` |
| Loss / vig / warnings | `#F43F5E` |

**Fonts**

- Titles and the word: **Plus Jakarta Sans**, bold, letter-spacing −0.02em.
- Sentences and captions: **Inter**, semibold.
- **Every number** (odds, %, $, lines, scores): **JetBrains Mono**, tabular. No exceptions — `−110`, `52.4%`, `$110`, `44.5`.
- Use the real minus sign `−` in odds, not a hyphen.

**Safe zones (Instagram covers parts of the screen)**

- Keep ALL text out of the **top 250px** (0–250) and **bottom 420px** (1500–1920).
- Keep text **80px** from the left and right edges. In the lower half (y 1000–1500), keep **160px** clear on the right — Instagram's like/comment/share buttons sit there.
- Text-safe box: x 80–1000, y 250–1500.

**Where things go**

- Title word (0–2s): centered, around y 700, 120–140px type.
- Word cards: around y 400–900 (above her face in face-cam; centered in no-face). 64–80px type.
- Captions (her spoken words): one line band at y 1250–1450, Inter 54px, `#F3F5F8` on a `#0B0E14` box at 85% opacity, 16px radius. Max 2 lines.
- App screen recording (beat 2): the phone screen scaled to about 900px wide, centered, inside a `#141923` card with a 1px `#232B3A` border, 16px radius. Top of the card at y 260 or lower.
- End card: centered, Inter 56px, `#94A3B8` text, `21+` and `1-800-GAMBLER` in `#F3F5F8` mono.

**Word limits**

- Word card: **max 6 words**, and only one number per card.
- Caption line: max ~7 words per line, max 2 lines on screen.
- Rule card: may be longer (up to ~14 words) because it is held for 5–6 seconds.

**Motion rules**

- Only: fade (0.2s), slide up 40px (0.25s), and a simple "count-up" for numbers. Cuts on the beat.
- One thing moves at a time.
- Highlight a number by drawing a 2px `#3B82F6` box around it, not by glowing or shaking it.
- **No** gradients, glow, shadows, emoji, stock "money rain", spinning coins or flashing.
- No sound effects that sound like a slot machine paying out.

**End card (every video, 26–30s)**

```
Practice only · 21+ · 1-800-GAMBLER
```

Caption (post text) should also include: `21+. Practice picks only, not betting advice. Gamble responsibly. 1-800-GAMBLER`

### Designer notes

Designer, 2026-11-27. The colors, fonts and safe zones above match DESIGN.md v3. These notes add exact values. All sizes are in px on the 1080 × 1920 frame.

**Fonts have to be loaded into the video, not assumed.** Use the same font files as the app (`app/fonts`, SIL OFL) with `@font-face`. If the fonts aren't loaded, the video falls back to the computer's default fonts and looks generic.

**Title card (0–2s)**
- The word: Plus Jakarta Sans 800, 128px, −0.02em, all caps, `#F3F5F8`, centered at y 700.
- A dotted underline under the word: 4px dots in `#3B82F6`, 16px below the text. This is the app's vocab underline, scaled up for video.
- Optional small line under it (e.g. `−110`, `(not steak)`): 48px, `#94A3B8`, 32px gap. Use mono if it's a number.

**Word cards**
- Card: `#141923` fill (95% over face-cam, 100% on no-face), 1px `#232B3A` border, 24px radius, 48px padding, max width 920px (x 80–1000).
- Text: Inter 600, 72px, line-height 1.15, `#F3F5F8`, left-aligned.
- Face-cam: put the card in the top third (top edge at y 280, bottom edge no lower than y 760) so it doesn't cover her face. If she is framed high, film her lower. Never put a card over her mouth.
- No-face: no card box. Center the text vertically in y 400–1100.
- The word being taught, when it appears inside a sentence: `#93C5FD` with a 3px dotted `#3B82F6` underline.

**Captions**
- Inter 600, 54px, line-height 1.25, `#F3F5F8`, centered.
- Box: `#0B0E14` at 85% opacity, 16px radius, 20px top/bottom and 32px left/right padding. Box spans x 80–920 (keeps 160px clear on the right for Instagram's buttons). Bottom edge sits at y 1450.
- Max 2 lines, about 7 words per line. Numbers inside captions use JetBrains Mono 600, the same size.
- No word-by-word color pop, no bouncing karaoke words.

**Numbers**
- JetBrains Mono 700 with `font-variant-numeric: tabular-nums`. Hero number 160–180px, row amounts 72–96px, formula 52px in `#94A3B8`.
- Use the real minus sign `−` (U+2212) and `÷`. Every odds number has its % next to it, same size, with 24px space between them.
- Only the number is in mono. Words next to it ("needs", "risk") stay in Inter.

**Color use**
- Blue `#3B82F6`: the highlight box (2px, 12px radius, 12px outside the number), the progress bar and the pointer. `#93C5FD` is for the word being taught.
- Green `#10B981` only for wins, money won and "why it hits". Rose `#F43F5E` only for losses, money lost, the vig (house cut) and warnings. Never use them for decoration.
- Dividers between rows: 2px `#232B3A`. Thicker than the app's 1px because 1px lines flicker on phones after the video is compressed.

**Motion**
- Fade in: 0.2s. Slide up 40px: 0.25s, ease `power2.out`. Fade out: 0.15s. Count-up on a number: 0.6–0.8s, ending on the exact value.
- Highlight box: draws in over 0.2s and moves to the next number over 0.3s.
- When two lines come in one after the other, start the second 0.4–0.6s after the first. Only one thing moves at a time.
- No overshoot or bounce easing (`back`, `elastic`), no zoom/scale entrances, no sideways slides, no 3D rotation.

**End card (last 4s, its own scene)**
- Plain `#0B0E14` with nothing else on screen. Centered at y 860, stacked:
  - `Practice only` in Inter 600, 56px, `#94A3B8`
  - `21+` in JetBrains Mono 700, 72px, `#F3F5F8`
  - `1-800-GAMBLER` in JetBrains Mono 700, 64px, `#F3F5F8`
  - 32px gaps between lines.
- Fades in over 0.3s, then holds. It is never squeezed into the bottom of the rule card.

**Never**
- Gradients, glow, drop shadows, neon, glassmorphism or blur.
- Emoji, stock "money rain", spinning or flipping coins, confetti, flashing, shaking text.
- Purple or violet accents, any color not in the palette above, rounded "AI blob" shapes, sparkle icons, made-up 3D renders.
- Slot-machine sounds, or showing a sportsbook logo or real account.
- More than one number on a word card, text outside the safe box, or mixed fonts on one line except mono numbers.

---

## Part B — Scripts and storyboards (10 words)

How to read each one:
- **VO** = what Nebula says (≤ 70 words, ~25s). Written in her voice; she should change any word that doesn't sound like her.
- **Storyboard** = exact on-screen text. Same text in both versions: in FACE-CAM it pops over her, in NO-FACE it sits on black.
- Numbers are demo/example prices, matching the app's glossary. Re-check against the app if prices change.
- **Say it on camera** lines use example numbers. For a real pick, use the app's own "say it on camera" line for that card.

---

### 1. Odds

**Hook:** "Minus one-ten is not the temperature in Vegas."

**VO (60 words):**
"Minus one-ten is not the temperature in Vegas. It's a price tag. At the bar, the drink costs what it costs, and you decide if it's worth it. Odds are the same thing. Minus 110: risk $110 to win $100. Plus 120: risk $100 to win $120. In the app, every price has its break-even percent right next to it. Odds are the cost of the bet."

| Time | On screen (exact text) | Motion |
|---|---|---|
| 0–2s | `ODDS` / small: `−110` | Word fades in; `−110` slides up under it |
| 2–6s | `It's a price tag.` | Fade in |
| 6–10s | `Cocktail: $16` | Slide up; `$16` in mono |
| 10–14s | App: Calculator (%), odds `−110` → `risk $110 · win $100` | Cut to app; blue box around `−110` |
| 14–18s | App: odds `+120` → `risk $100 · win $120` | Blue box moves to `+120` |
| 18–20s | App card: `−110  52.4%` | Blue box around `52.4%` |
| 20–26s | Rule: `Odds are the cost of the bet.` | Fade in, hold |
| 26–30s | `Practice only · 21+ · 1-800-GAMBLER` | Fade |

**One-line rule:** Odds are the cost of the bet.

**Say it on camera:** "This one's priced at −110, so I'd risk $110 to win $100 — I'm only looking because the app shows the evidence, and it can still lose."

---

### 2. Break-even (uses Nebula's approved explanation)

**Hook:** "You can win half your bets and still lose money. Rude."

**VO (68 words):**
"You can win half and still lose money. Rude. You and a friend flip coins. Every loss, you pay her $110. Every win, she pays you $100. Win exactly half and you still lose money. To come out even, you must win a little more than half: 52.4% of the time. That's minus 110. Break-even is the passing grade. Only interested if you believe it hits more often than that."

| Time | On screen (exact text) | Motion |
|---|---|---|
| 0–2s | `BREAK-EVEN` | Fade in |
| 2–5s | `Lose: pay $110` (rose) / `Win: get $100` (green) | Two lines slide up one after another |
| 5–8s | `10 flips · win 5, lose 5` → `+$500 −$550 = down $50` | Fade; `down $50` in rose |
| 8–10s | `Win 6, lose 4` → `+$600 −$440 = up $160` | Fade; `up $160` in green |
| 10–14s | App: Calculator, odds `−110` → Must win `52.4%` | Cut to app; blue box on `52.4%` |
| 14–18s | App cheat sheet: `−110 → 52.4%` · `−115 → 53.5%` · `+120 → 45.5%` | Each row fades in |
| 18–20s | `110 ÷ 210 = 52.4%` | Fade in (mono) |
| 20–26s | Rule: `Break-even is the passing grade.` / small: `Only interested if you believe it hits more often than that.` | Big line first, small line 1s later; hold |
| 26–30s | `Practice only · 21+ · 1-800-GAMBLER` | Fade |

**One-line rule:** Break-even is the passing grade. Only interested if you believe it hits more often than that.

**Say it on camera:** "At −115 this needs to hit 53.5% just to break even, and I'm only watching it because his last games point that way — that's a lean, not a promise."

---

### 3. Stake

**Hook:** "Stake. Not steak. I serve those too."

**VO (58 words):**
"Stake. Not steak. I serve those too. Your stake is the money you put down. You hand the cashier twenty bucks to play: twenty is your stake. In the app's calculator, put in $20 at minus 110. Profit if it hits: $18.18. Total back: $38.18. If it misses, the $20 is gone. Only stake what you can afford to lose."

| Time | On screen (exact text) | Motion |
|---|---|---|
| 0–2s | `STAKE` / small: `(not steak)` | Fade; small line slides up |
| 2–6s | `The money you put down.` | Fade |
| 6–10s | `$20 to play = $20 stake` | Slide up; numbers mono |
| 10–13s | App: Calculator, Odds `−110`, Stake `$20` | Cut to app; blue box on Stake |
| 13–17s | `Profit if it hits: $18.18` (green) · `Total back: $38.18` | Count-up numbers |
| 17–20s | `Misses: −$20` (rose) | Fade |
| 20–26s | Rule: `Only stake what you can afford to lose.` | Fade, hold |
| 26–30s | `Practice only · 21+ · 1-800-GAMBLER` | Fade |

**One-line rule:** Only stake what you can afford to lose.

**Say it on camera:** "Practice stake is $20 at −110 — that's $18.18 profit if it hits and the whole $20 gone if it misses, so size it like it's already spent."

---

### 4. Spread

**Hook:** "In betting, the weaker team gets a head start. Like me in heels on a 12-hour shift."

**VO (66 words):**
"The weaker team gets a head start. Like a race where your friend starts three and a half steps ahead. Vikings plus 3.5 means the Vikings get 3.5 free points. They lose by 3? Add the 3.5 and the bet still wins. Lose by 4? The bet loses. In the app, the price is minus 110, so it needs 52.4%. Spread means win after the head start."

| Time | On screen (exact text) | Motion |
|---|---|---|
| 0–2s | `SPREAD` | Fade |
| 2–6s | `A head start in points.` | Fade |
| 6–10s | `Vikings +3.5` | Slide up; `+3.5` mono |
| 10–13s | App: Game lines, `Vikings +3.5  −110  52.4%` | Cut to app; blue box on `+3.5` |
| 13–16s | `Lose 20–23 (by 3) → bet wins` (green) | Fade |
| 16–20s | `Lose 20–24 (by 4) → bet loses` (rose) | Fade |
| 20–26s | Rule: `Spread = win after the head start is added.` | Fade, hold |
| 26–30s | `Practice only · 21+ · 1-800-GAMBLER` | Fade |

**One-line rule:** Spread = win after the head start is added.

**Say it on camera:** "Vikings +3.5 at −110 needs 52.4%, and I'm only interested because they can lose by 3 and still cash this — but a 4-point loss sinks it."

---

### 5. Total (over/under)

**Hook:** "You don't care who wins. You care how many points. Very bottle-service energy."

**VO (64 words):**
"You don't care who wins, just how much. Like guessing if your table drinks more or fewer than 44 and a half shots tonight. A total is both teams' points added up. The line is 44.5. Final score 24 to 20? That's 44. Under wins. In the app, Over and Under are both minus 110, so each needs 52.4%. Total means both teams' points added up."

| Time | On screen (exact text) | Motion |
|---|---|---|
| 0–2s | `TOTAL` / small: `over / under` | Fade |
| 2–6s | `More or fewer than 44.5 shots?` | Fade; number mono |
| 6–10s | `Both teams' points, added up.` | Fade |
| 10–13s | App: Game lines, `Total 44.5` · `Over −110 52.4%` · `Under −110 52.4%` | Cut to app; blue box on `44.5` |
| 13–17s | `24 + 20 = 44` | Count-up |
| 17–20s | `44 < 44.5 → Under hits` (green) | Fade |
| 20–26s | Rule: `Total = both teams' points added up.` | Fade, hold |
| 26–30s | `Practice only · 21+ · 1-800-GAMBLER` | Fade |

**One-line rule:** Total = both teams' points added up.

**Say it on camera:** "Total's 44.5 at −110 on both sides, so either side needs 52.4% — I'm leaning Under only because the forecast says 18 mph wind, and wind can be wrong."

---

### 6. Moneyline

**Hook:** "Moneyline is the easiest bet. Who wins. That's it."

**VO (63 words):**
"Moneyline. The easiest one. Who wins. That's it. Like picking the winner of a race, no matter by how much. But the favorite costs more. Vikings minus 150: risk $150 to win $100, needs 60%. Bears plus 130: risk $100 to win $130, needs 43.5%. Easy bet, not an easy price. Moneyline means just pick the winner."

| Time | On screen (exact text) | Motion |
|---|---|---|
| 0–2s | `MONEYLINE` | Fade |
| 2–6s | `Who wins. That's it.` | Fade |
| 6–10s | `Win by 1 = win by 30` | Slide up |
| 10–14s | App: Game lines, `Vikings −150  60.0%` | Cut to app; blue box |
| 14–18s | App: `Bears +130  43.5%` | Blue box moves |
| 18–20s | `Easy bet ≠ easy price` | Fade |
| 20–26s | Rule: `Moneyline = just pick the winner.` | Fade, hold |
| 26–30s | `Practice only · 21+ · 1-800-GAMBLER` | Fade |

**One-line rule:** Moneyline = just pick the winner.

**Say it on camera:** "Vikings at −150 have to win 60% of the time to be worth it, so even if I think they're better, the price has to make sense too."

---

### 7. Prop

**Hook:** "You can bet on one player's stats and ignore the whole game. Main character behavior."

**VO (62 words):**
"You can ignore the whole game and bet on one player. Like betting not on who wins the night, but how many bottles one table orders. That's a prop. In the app, every Best Props card is one. Over 62.5 receiving yards at minus 115. That price needs 53.5%. Prop means a bet on a detail, not the final score."

| Time | On screen (exact text) | Motion |
|---|---|---|
| 0–2s | `PROP` | Fade |
| 2–6s | `Not who wins the night…` | Fade |
| 6–10s | `…how many bottles one table orders.` | Slide up |
| 10–14s | App: Best Props, one card, `Over 62.5 receiving yards` | Cut to app; blue box on `62.5` |
| 14–20s | App: `−115  53.5%` | Blue box moves to `53.5%` |
| 20–26s | Rule: `Prop = a bet on a detail, not the final score.` | Fade, hold |
| 26–30s | `Practice only · 21+ · 1-800-GAMBLER` | Fade |

**One-line rule:** Prop = a bet on a detail, not the final score.

**Say it on camera:** "Over 62.5 receiving yards at −115 needs 53.5%, and I'm watching it because he's the team's WR1 — but one quiet game and it misses."

---

### 8. Push

**Hook:** "A tie in betting? You just get your money back. The ex who returns your hoodie."

**VO (56 words):**
"A tie in betting is called a push. Line is 5 catches. He catches exactly 5. Nobody wins, nobody loses, your money comes back. Like the ex who returns your hoodie. In the app, only whole-number lines can push. A line of 4.5 can't, because nobody catches half a pass. Push means money back."

| Time | On screen (exact text) | Motion |
|---|---|---|
| 0–2s | `PUSH` | Fade |
| 2–6s | `Line: 5 catches` | Fade |
| 6–10s | `He catches 5 → tie → money back` | Slide up |
| 10–14s | App: past game list showing `Push` | Cut to app; blue box on `Push` |
| 14–18s | `5 → can push` / `4.5 → can't push` | Two lines fade in |
| 18–20s | App card: `can't push` | Blue box |
| 20–26s | Rule: `Push = money back.` | Fade, hold |
| 26–30s | `Practice only · 21+ · 1-800-GAMBLER` | Fade |

**One-line rule:** Push = money back.

**Say it on camera:** "This line is exactly 5 catches at −110, so if he gets 5 it's a push and I get my stake back — not a win, not a loss."

---

### 9. Parlay (honest version)

**Hook:** "Parlays look like the jackpot. Here's the math nobody puts on the poster."

**VO (70 words):**
"Parlays look like a jackpot. A parlay glues bets together, and every single one has to win. Like hitting four green lights in a row. Two minus-110 bets together pay about plus 264. Sounds amazing. But both must hit, so you need about 27.4%. And the house cut stacks on every leg, so parlays usually cost you more over time, not less. One miss and the whole thing loses."

| Time | On screen (exact text) | Motion |
|---|---|---|
| 0–2s | `PARLAY` | Fade |
| 2–6s | `Every bet must win.` | Fade |
| 6–10s | `4 green lights in a row` | Slide up |
| 10–13s | App: Parlay builder, Leg 1 `−110  52.4%` · Leg 2 `−110  52.4%` | Cut to app; legs appear one by one |
| 13–16s | App: Combined `+264` · Must win `27.4%` | Blue box on `+264`, then `27.4%` |
| 16–20s | `House cut on every leg` (rose) / `Coin-flip legs: about −$4.55 per $100 single, −$8.89 per $100 parlay` | Fade; rose numbers |
| 20–26s | Rule: `One miss and the whole parlay loses.` | Fade, hold |
| 26–30s | `Practice only · 21+ · 1-800-GAMBLER` | Fade |

Note for the 16–20s card: if it reads too long, split it into two cards: `Single bet: −$4.55 per $100` then `2-leg parlay: −$8.89 per $100` (both "on average, if each leg is a true coin flip").

**One-line rule:** One miss and the whole parlay loses.

**Say it on camera:** "This practice parlay pays about +264 at two −110 legs, but it needs both to hit — about 27.4% — and the house edge stacks on each leg, so it's for learning, not for chasing."

---

### 10. Hit rate

**Hook:** "He went over in 4 of his last 5 games. I was ready to marry the bet. Then I learned this."

**VO (69 words):**
"Four of his last five games went over. Eighty percent! I was ready to marry the bet. But hit rate is what happened. Break-even is the price. Five games is a tiny sample. Like judging a restaurant from one dinner. In the app: 21 and 19 in 40 tested bets is 52.5%. At minus 110 the passing grade is 52.4%. Promising, not proven."

| Time | On screen (exact text) | Motion |
|---|---|---|
| 0–2s | `HIT RATE` | Fade |
| 2–5s | `4 of 5 → 80%` | Count-up |
| 5–10s | `5 games = one dinner review` | Slide up |
| 10–13s | `Hit rate = what happened` / `Break-even = the price` | Two lines, one after the other |
| 13–17s | App: `Picks like this: 21–19 (52.5%) in 40 tested bets` | Cut to app; blue box |
| 17–20s | `52.5%  vs  52.4%` / `Promising, not proven.` | Fade; numbers mono |
| 20–26s | Rule: `Want hit rate comfortably above break-even, over lots of games, not just 5.` | Fade, hold |
| 26–30s | `Practice only · 21+ · 1-800-GAMBLER` | Fade |

**One-line rule:** Hit rate is what happened; break-even is the price. Want the first comfortably above the second, over lots of games, not just 5.

**Say it on camera:** "Picks like this went 21–19 in 40 tested bets, which is 52.5% against a 52.4% break-even at −110 — basically even, so I'm treating it as promising, not proven."

---

### Number check (all verified)

| Claim | Math | Result |
|---|---|---|
| −110 break-even | 110 ÷ 210 | 52.4% |
| −115 break-even | 115 ÷ 215 | 53.5% |
| −150 break-even | 150 ÷ 250 | 60.0% |
| +120 break-even | 100 ÷ 220 | 45.5% |
| +130 break-even | 100 ÷ 230 | 43.5% |
| 10 bets at −110, 5–5 | +500 − 550 | −$50 |
| 10 bets at −110, 6–4 | +600 − 440 | +$160 |
| $20 at −110 | 20 × 100 ÷ 110 | $18.18 profit, $38.18 back |
| 2-leg parlay, both −110 | 1.9091 × 1.9091 = 3.6446 | about +264; break-even 1 ÷ 3.6446 = 27.4% |
| Coin-flip single at −110, per $100 | 0.5 × 90.91 − 0.5 × 100 | −$4.55 |
| Coin-flip 2-leg parlay, per $100 | 0.25 × 264.46 − 0.75 × 100 | −$8.89 |
| 21–19 | 21 ÷ 40 | 52.5% |
| 4 of 5 | 4 ÷ 5 | 80% |

---

## Part C — How to make and edit these with Claude

Plain English. **You never open Terminal and never install anything.** Claude does the technical steps in its own cloud workspace. You use the **Claude app** and **GitHub's website**.

### The 15-minute weekly routine

| Minutes | You do | Claude does |
|---|---|---|
| 0–2 | In the Claude app, type: "Word of the week is **parlay**. Face-cam" (or "no-face"). | Sends you the script and on-screen text from this file. |
| 2–4 | Read it. Change any line that doesn't sound like you. Reply "approved" or "change X". | Updates the script. |
| 4–9 | Record it. Face-cam: film yourself on your phone (vertical). No-face: record a voice memo. Two takes is plenty. | — |
| 9–10 | Upload the video or voice memo in the Claude chat. | Makes captions, builds the video (see below). You can do something else while it works. |
| 10–12 | Read the caption text Claude sends back. Fix any typos ("it's 52.4 not 52.04"). | Fixes captions, re-renders. |
| 12–14 | Watch the preview. Ask for edits in plain words. | Makes the edits. |
| 14–15 | Download the final MP4. Post it yourself on Instagram with the caption (21+ line included). | — |

(Waiting time while Claude renders isn't counted — usually a few minutes.)

### How a new app walkthrough gets recorded

You say: **"Record a new app walkthrough of the Calculator screen"** (or any screen).

Claude then, in its workspace:
1. Opens the app (`app/index.html`) in an invisible browser using **Playwright** (free, open source) and runs the script `content/videos/record-app-demo.js`, which taps through the screen like a person would.
2. Converts the recording to a vertical MP4 with **FFmpeg** (free, open source).
3. Gives you the clip to watch.

Note: `content/videos/record-app-demo.js` already exists on the branch `design/2026-11-27` (with the first walkthrough, `app-demo-walkthrough.mp4`); it reaches `main` when that pull request is merged. It only uses the app's own data, and it blocks every internet request while recording.

### How your voiceover gets added

1. Record a voice memo on your phone (or a selfie video for face-cam).
2. Upload it in the Claude chat.
3. **Whisper** (free, runs inside Claude's workspace, no account) writes down what you said, with timestamps.
4. That becomes a caption file (`.srt`). It's just text with times. Claude shows it to you so you can proofread it — especially numbers like `−110` and `52.4%`.
5. **FFmpeg** puts your audio onto the video and burns in the captions in our style (Inter, white on the dark box, numbers in JetBrains Mono, inside the safe zone).
6. You download the MP4 and post it yourself.

### How the no-face tutorials get made

Claude writes the video as a web page (text, numbers, simple fades) and **HyperFrames** (free, open source) turns that page into an MP4. **Our test render worked (2026-11-27):** `content/videos/break-even-tutorial-hyperframes.mp4`, made with no account, no key and tracking turned off — details in `content/video-tools.md`.

### How to ask for edits (just say it)

- "Make the captions bigger."
- "Cut the first 2 seconds."
- "Hold the rule card longer."
- "The `52.4%` card comes in too early — line it up with when I say it."
- "Use my second take for the story part."
- "Swap the app clip for the Parlay builder."
- "Remove the 'um' at 8 seconds."

### What you approve (every time)

- The script and on-screen words (before filming).
- The caption text (after Whisper).
- The final video (before you post).
- The post caption, with the 21+ / 1-800-GAMBLER line and any #ad or "comped by" disclosure.

### House rules for videos

- **Nothing gets posted automatically.** Claude never logs in to Instagram or any account. You post.
- **No paid tools** and **no sign-ups.** Everything above is free and open source. If something ever needs a paid plan or a login, Claude asks you first in the report.
- **Demo data only** in app recordings. No real bets, no real money, no sportsbook accounts.
- Your own footage only. We never download other people's videos to reuse.
- Every video ends with `Practice only · 21+ · 1-800-GAMBLER`.

### Questions for Nebula

1. **Where should your voice memos and finished videos live?** If the GitHub repo is public, raw audio/video shouldn't be saved there. Options: keep them only in the Claude chat, or a private folder you choose.
2. **On-camera name:** the strategy doc and DESIGN.md say "Anissa." Should the videos say a name at all, or just the handle?

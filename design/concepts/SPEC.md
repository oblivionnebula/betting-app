# D1 — 10 design concepts: Builder spec (Designer, 2026-11-29)

Nebula: "Why is there no movement? It looks super plain corporate… something like Apple… Give me 10 different variations." These are **explorations only**. Do not touch `app/`. Some concepts break DESIGN.md's "flat, no glow, no gradients" rule on purpose; each says so on its card ("Breaks a current rule: …") so Nebula chooses knowingly.

## 1. Shared rules (all 10)

**File.** One file, `design/concepts/index.html`. No network requests at all. Fonts inlined as base64 `@font-face` from `app/fonts/` (Inter 400/600/700/800, Barlow Condensed 800). Copy the FTS flask SVG exactly from `app/src/index.template.html` (header brand, line 17). Plain JS, no libraries.

**Gallery page.** Black `#0A0A0A`. Top: "FOR THE STREETS" wordmark + "Design concepts: pick one, or mix" + "Practice only · 21+". Sticky row of chips "1"–"10" that jump to each concept (44px tall). Desktop: 2 columns. Phone: 1 column; the 390×844 frame scales to fit the screen width (scale the wrapper, never reflow the inside).

**Each concept card.** Number + name (Inter 700, 20px) · 2-line rationale (Inter 400, 15px, #B8B8BE) · "Breaks a current rule: …" line if any · phone frame 390×844, 44px radius, 1px #373737 border · under the frame a 3-part switch **Opening · Our pick · Add to slip** plus a **Replay** button (both 44px tall). Frames auto-play moment (a) once when scrolled into view (IntersectionObserver), then wait.

**Motion rules.** Animate `transform` and `opacity` only. Never animate blur radius, width, height, top/left or box-shadow (fake glows with a pre-blurred layer whose opacity changes). Count-ups change text only, numbers use `tabular-nums` so nothing shifts. Target 60fps on a mid-range phone. Every tap target 44×44px or more. Pressed buttons: `scale(.97)` in 90ms. **`prefers-reduced-motion: reduce`** → every moment becomes a 150ms opacity fade, the pick does not fly (badge number simply changes and the button shows "In your slip"), no confetti, no tickers, no parallax. Add a gallery toggle "Reduce motion" so Nebula can see the fallback.

Easings to reuse (name them in CSS variables):
- `--ease-apple: cubic-bezier(.32,.72,0,1)` (sheets, calm)
- `--ease-out-expo: cubic-bezier(.16,1,.3,1)` (reveals)
- `--spring: cubic-bezier(.34,1.56,.64,1)` (small overshoot: badges, chips)
- `--spring-soft: cubic-bezier(.22,1.2,.36,1)`
- `--snap: steps(1,end)` (hard cuts)

**Fly-to-slip (moment c) mechanics.** FLIP clone of the tapped pick button: outer element moves X with linear timing, inner element moves Y with ease-in, so it travels on an arc; scales to 0.2 and fades over the last 20%. Lands on the header Bet Slip icon; badge appears/bumps `scale(1 → 1.25 → 1)` with `--spring`. The tapped button then turns lime fill with black text ("in your slip"), keeping its outer lime ring.

### Shared copy (use exactly; every concept shows the same words)

Header on every moment: flask icon + "FOR THE STREETS" / "Betting Lab", then **?**, **%**, **≡** top-right (in that order), Bet Slip icon with lime count badge. Footer strip: **"Practice only · 21+"**. Any screen with prices also shows a small label **"Example prices"**.

**(a) Opening / Learning Center.** Logo intro (≤1.6s, skippable by tap) → header settles → title "Learning Center" → "Understand the odds" / "Learn how odds, probability, and risk work." → three cards: "Read the odds" (Know what positive and negative odds mean.) · "Find implied probability" (Turn American odds into a probability.) · "Understand risk" (Know how much to risk on a practice bet.) → "Calculator example" card: "+150 → 40% implied probability" / "At +150, you'd need to win 40% of the time to break even." / button "Try the calculator".

**(b) Our pick.** Title "Our Picks". Card: "Patriots @ Chargers · Sunday" (team-colour badges NE #002244/#C60C30, LAC #007BC7/#FFC20E, no logos) · "Our practice pick: **Chargers win**" (4px lime left border, soft lime band) · "Chance it hits: **Medium** — about 3 in 5" · chance chips **Low · Medium · High** (Medium lit) · "Edge: **not proven yet**" · "A likely winner can still be a bad price. Edge means our chance beats the price's break-even." · "Sportsbook way: Chargers −180 64.3%" · button "+ Add to slip" · "Example prices".

**(c) Game card → slip.** Title "Games". Card: "Patriots @ Chargers · Sunday" · "Indoors — weather doesn't matter" · "Who wins" rows: "Patriots · $100 wins $155 +" and "Chargers · $100 wins $55.56 +" (Chargers has 2px lime outline + "OUR PICK" tag, black on lime) · "Sportsbook way: Patriots +155 39.2% · Chargers −180 64.3%" · "Example prices". Before the tap, a hint: "Tap a pick to add it to your practice slip." After the fly, a slip sheet peeks up: "Bet Slip · 1 practice leg" / "Chargers win · −180 64.3%" / "Pretend money only." Empty state (Replay resets): "Your slip is empty. Tap + on any game to add a practice pick."

**Underlined words** (dotted, real `<button>`, tooltip on hover/tap, "Tap for more"): odds → "The price of a bet: what you risk and what you win." · implied probability → "The odds turned into a percent chance." · break even → "How often a bet must win so you don't lose money over time." · Edge → "Our chance is better than the price's break-even." · −180 → "Minus odds: the favourite. Risk $180 to win $100." · +155 → "Plus odds: the underdog. $100 wins $155." Every price shows its % next to it.

## 2. The 10 concepts

**1. Calm Glass** (Apple-calm). Quiet, expensive, nothing shouts; depth does the work. Palette #0A0A0A, glass rgba(30,30,30,.6) + static `backdrop-filter: blur(24px)`, #F2F2F2, lime #A3FF12 for one thing per screen. Type: Inter 800 titles at -0.02em, generous 24px card padding. (a) Flask reveals bottom-to-top like it's filling (a black cover slides away via transform, no stroke animation) 700ms `--ease-apple`, wordmark fades up 12px 400ms; cards rise 16px, stagger 60ms. (b) Card scales from 0.96 with `--ease-apple` 500ms; Medium chip slides its highlight pill into place 350ms `--spring-soft`. (c) Arc fly 550ms; slip sheet rises with `--ease-apple` 450ms over a dimmed blurred layer (opacity 0→1). Wow: header glass gets darker as content scrolls under it (opacity of a second layer tied to scroll). Breaks: blur/translucency.

**2. Night Neon** (Vegas night, tasteful). It feels like walking into a lit room at night, but only lime glows. Palette #050505, #121212, lime #A3FF12, glow = pre-blurred lime layer at opacity .35. Type: Barlow Condensed 800 for big numbers too. (a) Flask "powers on": two quick opacity flickers (0→.6→.2→1 over 500ms) then glow breathes once. (b) Chance chips light left-to-right, 120ms each, Medium stays lit. (c) Pick leaves a fading lime trail (3 ghost clones at opacity .4/.25/.1, 30ms behind); badge flashes glow. Wow: the light flicker on open. Breaks: glow.

**3. Editorial** (magazine). Big type tells the story; reads like a sports cover. Palette #0A0A0A, #F2F2F2, lime, rules in #373737. Type: Barlow Condensed 800 headlines at 72–96px (exception to "wordmark only"), Inter body, numbers 800. (a) "FOR THE / STREETS" slides in line by line from a mask (translateY 100%→0, 80ms stagger, `--ease-out-expo` 700ms). (b) "3 IN 5" set huge, counts from "1 in 5" over 600ms. (c) Pick slides right off the page like a turned page, slip enters from left. Wow: the giant "3 IN 5". Breaks: Barlow beyond the wordmark.

**4. Terminal** (trading desk). Dense, live, serious; for people who like data. Palette #000000, #0F0F0F, lime numbers, #10B981 / #F43F5E for up/down, #8A8A8A labels. Type: Inter 600 at 13px, all numbers tabular 800. (a) Logo, then a ticker strip of example prices scrolls (translateX loop, 40s). (b) Percent count-up 0→62.1% in 700ms; sparkline draws via sliding mask. (c) Pick row blinks lime once (opacity), "ORDER" style line appears in the slip: "1 practice leg added". Wow: the live-feeling ticker. Breaks: none (density only).

**5. Arcade** (playful). Learning feels like a game you're winning. Palette #0A0A0A, #1F1F1F, lime, #F2F2F2. Type: Inter 800, rounded 20px chips. (a) Flask bounces in (`--spring` 600ms, from scale .6), lesson cards pop in stagger 80ms. (b) Chips drop like tokens, each with a little overshoot. (c) Pick becomes a lime chip that tosses into the slip, 12 lime/white confetti squares burst at the badge (transform/opacity, 700ms). Wow: confetti on the slip. Breaks: none.

**6. Street Poster** (brutalist). Loud and raw, like a wheat-pasted poster. Palette #000000, #F2F2F2, lime blocks, no radius, 2px white borders. Type: Barlow Condensed 800 uppercase huge, Inter body. (a) Hard cuts: three frames swap with `--snap` (logo, wordmark, screen) at 180ms each. (b) Card slams down (translateY -24px→0 in 120ms, no easing smoothness) with a 2px shake. (c) Pick "stamps" into slip: scale 1.4→1 in 100ms, "ADDED" stamp rotated -6°. Wow: the stamp. Breaks: hard edges, Barlow beyond wordmark.

**7. Soft Clay** (soft 3D). Friendly and touchable; buttons look pressable. Palette #141414 base, #1C1C1C raised, lime #A3FF12 pills, static soft shadow layers (not animated). Type: Inter 700/800, 24px radius. (a) Flask rises like it's lifted off the table (translateY + shadow layer opacity). (b) Chips press in like real buttons (scale .94 + inner shade opacity). (c) Pick squishes (scaleY .9 → 1.05 → 1) then rolls to slip. Wow: the squish. Breaks: shadows.

**8. One Lime** (ultra-minimal). Black, white, and exactly one lime thing on screen. Palette #000, #F2F2F2, #8A8A8A, lime used once. Type: Inter 400 body, 800 numbers, wide whitespace. (a) Only the flask, centred, fades in 900ms, then moves to the header (FLIP) 600ms `--ease-apple`. (b) Text appears line by line, opacity only, 90ms stagger. (c) The only lime thing on screen travels into the slip; the screen is then fully monochrome until the badge lights. Wow: the lime "handoff". Breaks: none.

**9. Swipe Deck** (card stack). Picks feel like cards in your hand. Palette #0A0A0A, cards #161616 stacked with 8px offsets, lime. Type: Inter 800. (a) Lesson cards fan out from a stack (rotate -4/0/4°, stagger 70ms, `--spring-soft`). (b) Pick card on top of a deck; drag or tap "Next" to flick (translateX + rotate 12°). (c) Swipe right or tap a pick: card shrinks into the slip. Label buttons too (swipe is never the only way). Wow: drag physics with spring-back. Breaks: none.

**10. Cinematic**. Every screen change feels like a film cut. Palette #000, #0A0A0A, lime, letterbox bars #000. Type: Barlow 800 title cards, Inter body. (a) Letterbox bars slide away (scaleY), flask zooms from 1.3→1 with a slow 1.2s `--ease-out-expo`. (b) Card is a shared element: the game row expands into the pick card (FLIP). (c) Slow push-in on the pick (scale 1→1.04) then the fly. Wow: the letterbox opening. Breaks: none.

## 3. Designer's "wow on a phone" checklist (I'll review each against this)

1. Within 2 seconds of opening, is there one moment you'd show a friend?
2. Does motion explain something (where the pick went, what got lit), not decorate?
3. Smooth at 390px on a real phone; no jank, no layout jump?
4. Same shared copy, word for word; % next to every price; "Example prices" and "Practice only · 21+" visible?
5. Underlined words work by tap; tap targets ≥44px; text contrast AA on its own palette?
6. Reduced-motion version still feels finished?
7. Could a total beginner tell what to tap next?
8. Does it look designed by a person, not "AI default" (no purple gradients, no random emoji, no stock cards)?
9. Is it clearly different from the other nine?
Concepts failing 1, 3 or 9 get redone before the morning report.

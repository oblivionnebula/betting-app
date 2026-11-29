# Overnight report — Fri Nov 27, 2026 (full version)

Good morning, Nebula. This report gathers everything your team did last night into one place. Phone-friendly copy: the Claude Doc **"Overnight report — Nov 27"** (https://claude.ai/artifact/2J3RjwhnQiHPVNuKs8DBaZ).

> **Start here:** your filming checklist is ready: **[Reels to film today — Nov 27](https://claude.ai/artifact/S1fzhQ8RkRf1wJxVxmAazZ)**. Tick the boxes there as you film.

## In 30 seconds

- **The app works, and you already merged it.** Pull requests #1 (the app) and #2 (the new "Sharp Fintech Dark" look) are both merged into `main`. The app now has 4 tabs: Learn, Calculators, Glossary, Progress. 69 automated tests pass.
- **Your filming checklist for all 9 reels this week is ready** (link above), ordered for one shoot: home → getting ready → casino → voiceovers. About 2.5–3 hours.
- **Big football news for Sunday:** in New England Patriots at Los Angeles Chargers, both starting quarterbacks are likely out. The free data still lists the wrong quarterback for 2 teams, so the app must double-check quarterback names against the news.
- **No rule we tested makes money yet.** The best one won 52.5% of the time, but it needed 53.5% just to break even. Everything stays practice. No real money.
- **Zero EndzoneAPI credits used overnight.** About 415 of the 500-credit monthly budget is used, so about 85 are left.

---

## Today's filming checklist

**[Reels to film today — Nov 27](https://claude.ai/artifact/S1fzhQ8RkRf1wJxVxmAazZ)** (a Claude Doc you can tick off on your phone). A copy is in the content pull request as `content/filming-checklist-2026-11-27.md`, and full scripts, captions and hashtags are in `content/week-2026-11-30.md`.

What's on it: 9 reels for Mon Nov 30 – Sun Dec 6, in 4 blocks: (1) at-home talking heads (R1, R2, R5, R9), (2) getting ready / pre-club (R4, R6), (3) casino (R7), (4) voiceovers for the two app-demo reels (R3, R8). Shoot 3 takes of each, and say "R1, take 1" before each take so the edit can find it.

Two things to settle before filming (from the content team):
- R7 (Saturday): what real buy-in amount will you say on camera, and can you film at a casino today? (If not: film it at home.)
- R4 and R6 (club reels): please check your employer's social media policy before posting.

---

## The app (finished in the 3am session)

**The everyday story:** think of it like a practice kitchen. You can cook every recipe, but nothing gets served to customers yet.
**What it means in the app:** everything works with real football schedules and lines, but no money moves anywhere.
**One-line rule:** practice until the numbers prove themselves.

What the 3am session finished (pull request #1, already merged):
- **Props:** graded cards for player bets (like "will this receiver get over 60 yards?"), with the break-even % next to every price. Uses demo (pretend) data for now.
- **Games:** every game this week and next with the spread (the head start one team gets), the total (combined points), and the moneyline (just pick the winner), each with its break-even %. Also starting quarterbacks, and **live stadium weather** that updates by itself every 30 minutes from the free Open-Meteo forecast. Indoor games just say "indoors".
- **Practice:** a parlay builder and calculator. Paper only: it never places a bet.
- **Results:** the Denver Broncos at Pittsburgh Steelers picks were locked in before kickoff. Also the holiday look-back, which went 1 win and 3 losses, and we show that honestly.
- **Backtest:** every rule we tested, including the ones that failed.
- **21+ check** when the app first opens, and a footer: "Gambling problem? Call 1-800-GAMBLER."
- 64 automated tests passed at that point.

**Then the look changed (pull request #2, also merged):** the "Sharp Fintech Dark" design: your colors and fonts, and the 5 tabs regrouped into 4. **Learn** = Games and Props. **Calculators** = odds and stake sliders, a break-even cheat sheet, and the parlay builder. **Glossary** = search any word. **Progress** = Results and Backtest. The "?" and "%" buttons moved to the top right so they never cover numbers. Tests: 69 pass.

**Private preview link:** https://claude.ai/artifact/HgWcqF3nDUiCHtZWov6fj2. Only you can see it. Two notes: (1) live weather is blocked inside the preview but works in the downloaded file; (2) this preview was made at 3am, so it may still show the older 5-tab look rather than the newest design.

**Try the newest version (GitHub website only):**
1. Go to https://github.com/oblivionnebula/betting-app and click the `app` folder → `index.html`.
2. Click the three dots (⋯) in the top right → **Download** (or "Download raw file").
3. Double-click the downloaded file. It opens in your browser, and weather works there.

Pull requests: https://github.com/oblivionnebula/betting-app/pull/1 (app) and https://github.com/oblivionnebula/betting-app/pull/2 (new look). Both are merged already.

**Today's game: Denver Broncos at Pittsburgh Steelers, Fri Nov 27, kickoff 12:00pm Pacific.** Our picks for this game were locked before kickoff. **Good next task:** after the game ends, grade each locked pick (won, lost or tie) using free player stats (no credits needed), then show the results on the Progress tab.

---

## Ready to go public?

**This is your decision. We did NOT publish anything publicly.** Here's the checklist:

- [ ] **21+ only, and state rules.** Gambling-related apps and posts have age and advertising rules that differ by state, including Nevada. The app already has a 21+ check. Before going public, confirm what your state (and Nevada, if you post about casinos there) requires for gambling-related content. (We're not lawyers, so a quick check with someone who knows the rules is worth it.)
- [ ] **Responsible-gambling message** on every screen and in every caption: "21+. Gamble responsibly. 1-800-GAMBLER." (Already in the app footer and in the written captions.)
- [ ] **Data rights.**
  - nflverse is free, open data. OK to use, and give it credit.
  - EndzoneAPI: read its terms before showing its data (like prop prices) to the public. Some data services only allow private use.
  - BetMGM: don't use the BetMGM name or logo in a way that looks like a partnership. The app labels average lines as "Consensus", never BetMGM.
- [ ] **"Educational, not advice" wording.** Every pick is labeled practice, and nothing says "lock" or "guaranteed". Keep it that way.
- [ ] **How to share:**
  - **Option A, easiest:** Claude's **Share** button on the private preview. Only people with the link can see it, and you can turn it off.
  - **Option B, later:** GitHub Pages turns the app into a public website. That's more public and harder to take back, so wait until the boxes above are ticked.

**Pick your next step:**
- **A)** Keep it private for now. Grade the Broncos–Steelers picks first.
- **B)** Share the private preview with 1–3 friends using Claude's Share button.
- **C)** Have the team write a "going public" page (21+ notice, data credits, "educational, not advice"), then decide.
- **D)** Set up a public GitHub Pages website (only after C).

---

## Team research highlights

From `research/week12-team-research.md` (pull request #3). It covers all 11 games this Sunday and Monday, with every football word explained at the top.

- **Both quarterbacks are likely out in New England Patriots at Los Angeles Chargers.** Drake Maye (broken lower-leg bone) is expected to be replaced by Tommy DeVito, and Justin Herbert (concussion protocol) by DJ Uiagalelei. San Francisco 49ers quarterback Brock Purdy (ankle) is uncertain. If he can't play, Mac Jones starts. The Arizona Cardinals' starter is unclear.
- **Six more teams are starting a backup or new quarterback:** the Baltimore Ravens, Indianapolis Colts, Miami Dolphins, Las Vegas Raiders, Minnesota Vikings and Seattle Seahawks.
- **The free data can be out of date.** nflverse still lists the wrong quarterback for the Patriots and the Cardinals. **Rule for the app:** never show a quarterback name as fact without a news check. Official injury statuses come out Friday afternoon (Saturday for Monday's game), so a quick re-check Saturday would help.

---

## Backtesting so far

**The everyday story:** before you trust a recipe, you cook it 100 times and count how often it comes out right.
**What it means in the app:** a "backtest" runs a betting rule on past games to see if it would have made money.
**One-line rule:** a rule has to win more often than the price needs, over lots of bets, before it's real.

| Test | Bets | Record (won–lost) | Win % | Needed to break even | Verdict |
|---|---|---|---|---|---|
| Last-5 rule, "4 of 5 games" (receiving yards) | 2 | 1–1 | 50% | ~53.5% | Too few bets to tell |
| Last-5 rule, "3 of 5 games" (receiving yards) | 18 | 9–9 | 50% | ~53.5% | Loses (−$113 at $100/bet) |
| Median Gap v2 (receivers: typical game vs the line) | 99 | 50–49 | 50.5% | 53.5% | Loses (−$552) |
| Median Gap v3 (v2 + targets, game script, weather) | 40 | 21–19 | 52.5% | 53.5% | Closest, but still loses (−$74) |
| Holiday look-back, Week 12 Wed/Thu (grades C and up) | 4 | 1–3 | 25% | ~54% | Loses (−$218); rain and wind hurt the Shakir pick |
| Game-line model v1: spread (2023–2026) | 354 | 169–185 | 47.7% | ~52.4% | Loses |
| Game-line model v1: total (over/under) | 241 | 103–138 | 42.7% | ~52.4% | Loses |
| Game-line model v1: moneyline | 508 | 239–269 | 47.0% | Depends on each price | Loses money overall |
| *Reference: every receiver "Over" bet, 2023–26* | *6,232* | — | *49.0%* | *~53.4%* | *Overs lose on average* |

One promising sign: for Median Gap v2 and v3, the betting line often moved toward our side after we "picked" (v3: 19 times our way versus 9 against). That can be an early hint, but it isn't proof.

**Plain takeaway:** no rule has proven an edge yet. Everything stays practice, with no real money.

---

## Content and video tools

**Ready (content pull request #4):**
- This week's 9 reels (`content/week-2026-11-30.md`): hook, script, on-screen text, shots, caption, hashtags and the 21+ line for each.
- The filming checklist (above).
- `content/tutorial-videos.md`: a repeatable 20–30 second tutorial format, 10 word scripts (odds, break-even, stake, spread, total, moneyline, prop, push, parlay, hit rate) and a 15-minute weekly routine.

**Recommended video tools (from `content/video-tools.md`):**
- **Use now:** FFmpeg Skill (the everyday editor: cut, vertical 9:16, captions, volume), Whisper (writes captions from your voice), HyperFrames (no-face animated tutorials, with tracking switched off).
- **Later:** Claude Shorts, Ghost Editor (needs a Mac and a Google Gemini key), Motion Skills.
- **Skip for now:** Three.js Skills, yt-dlp, MotionClone.

**Did the sample videos render? Yes, both:**
- `content/videos/break-even-tutorial-hyperframes.mp4`: a 23-second no-face break-even tutorial in the app's look. It worked, and the Designer's 7 fixes are included.
- `content/videos/app-demo-captioned-sample.mp4`: the app walkthrough with a stand-in robot voice and captions. It worked, with one gap: Whisper couldn't download its speech model because our workspace's network blocks `openaipublic.azureedge.net`, so captions were timed by hand.
- To watch: on GitHub, switch to the branch `content/2026-11-27` → `content/videos/` → click the .mp4 → ⋯ → Download.

**Skills waiting for your approval** (in `content/skills-to-review/` on that branch; **none are installed**): `ffmpeg-skill`, `hyperframes` (we suggest only its core `hyperframes` skill, not its sign-in or paid ones), `claude-shorts`, `ghost-editor`, `motion-skills`, `threejs-skills`. Our suggestion: approve **ffmpeg-skill** and the core **hyperframes** skill first.

---

## Who did what

| Role | What they did |
|---|---|
| Manager | Ran the shifts, made placeholder design choices while you slept (please confirm, see Decisions), opened pull requests, and wrote the reports, including this one. |
| Builder | Finished the Games, Results and Backtest tabs, automatic weather, the 21+ check, and the Design v3 restyle. |
| Tester | 64 tests, then 69 after the restyle. All pass. Checks that the weather forecast is the app's only internet call. |
| Designer | The Sharp Fintech Dark look and screenshots (`reports/2026-11-27-design/`). Reviewed the tutorial video (7 fixes). Wrote designer notes for the reels. |
| Quant | Game-line model v1 and the holiday look-back. Earlier: Median Gap v2/v3 and the last-5 tests. |
| Researcher | Week 12 fact sheet for all 11 games, with quarterback/injury news checked by 3 helpers. Safety-checked 8 video tools. Ran both video tests. |
| Social | Wrote the 9-reel week and the filming list. |
| Teacher | Wrote the tutorial-video format and 10 word scripts, with the numbers double-checked. |
| Reviewer, Planner | Not needed for the research or content shifts. |

## What didn't get done, and why

- **Broncos–Steelers picks aren't graded yet.** The game is today (12:00pm Pacific), so it hasn't been played.
- **Whisper captions:** blocked by the workspace network (see Decisions).
- **The app shift didn't save its own report file** (`reports/2026-11-27.md` doesn't exist). Its notes are in pull request #1 and `DECISIONS.md`, which this report uses instead.
- **Two finished pieces aren't in any open pull request:** the 30-second app walkthrough video (`content/videos/app-demo-walkthrough.mp4`) and an "outlined picks + private Lab tab" change. Both sit on the branch `design/2026-11-27`, added after #2 was merged.
- **Not news-checked:** New York Jets QB Geno Smith, Atlanta Falcons QB Michael Penix Jr., and Washington Commanders QB Jayden Daniels (no injury news found in the free data).
- **Real player props (Best Props with real prices)** wait for your credit approval.

## Decisions for Nebula

1. **The two pieces left on the design branch** (walkthrough video + outlined picks / Lab tab): **A)** open a pull request for them · **B)** leave them for now · **C)** drop them.
2. **Week 12 research in the app:** **A)** show it on each game card · **B)** a separate "Research" page · **C)** keep it as a file only.
3. **Whisper captions:** **A)** allow `openaipublic.azureedge.net` in the workspace network settings (free, no account) · **B)** keep timing captions by hand.
4. **Design choices made while you slept** (Learn = Games | Props, Calculators = sliders + cheat sheet + parlay builder, Progress = Results | Backtest, "?" and "%" in the top right): **A)** keep them · **B)** change them (tell us what).
5. **Credits for real props next week:** **A)** approve about 140 credits for Week 13 props (14 games × 10) once the new month's budget starts · **B)** only the 1–2 games you care about (~10–20 credits) · **C)** no props yet, keep testing with free data.

## Credits

- **EndzoneAPI used so far: about 415 credits** (1 connection check + 2 schedule + 10 Broncos–Steelers props + 72 last-5 test + ~330 Median Gap v2). **None were used overnight.** All shifts made zero calls.
- With a 500-credit monthly budget, about 85 remain this month.
- **Next week's props estimate:** 10 credits per game before kickoff (20 after). Week 13 has 14 games, so all of them would cost about 140 credits, more than what's left this month. Picking 1–2 games would cost about 10–20.

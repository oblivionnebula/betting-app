# Spec E14: Player Prop University, NFL module (Betting 101 lessons 17–20)

**What:** four more lessons at the end of Learn > Start here > Betting 101, in exactly the same data shape as lessons 13–16 (`app/src/lessons.js`): how to read a player prop's evidence. Topics from `docs/specs/improvements-12.md` item #6: averages with sample size, usage and role, injuries (a teammate out changes workload), matchup, home/away. **Who:** beginners, and Nebula on camera (BRIEF §1: "Is a player's strong last-five stretch meaningful? How does a teammate's injury change a player's workload?"). Follows DECISIONS 2026-11-28 (3–5 short bullets, not paragraphs; optional 3-question quiz with a one-line "why"; Done works without the quiz).

**Two tasks, build in order:**
- **E14a** = lessons 17 "Averages and sample size" + 18 "Usage and role" (text + tests only).
- **E14b** = lessons 19 "Injuries and workload" + 20 "Matchup and home/away" (text + tests only). Needs E14a in the branch first.

No interactive card in this spec (see Q5): the four topics fit the lesson format, and a card would be a new screen needing a Designer spec.

**Doesn't repeat earlier lessons.** Lesson 4 (Props) already says "4 of 5 is a tiny sample". Lesson 12 (Regression) already covers hot streaks drifting back. Lesson 17 adds: one big game drags an average, the middle game (median), counting against *today's exact line*, and "a hit rate is not a win chance". Lessons 18–20 are new ground.

**Ground rules (same as E12/E15):** append as `LESSONS[16]`–`LESSONS[19]`, after `correlated-legs`. No group/heading, no "Advanced" label (pending Q1). `video: null`, no `tool`, no `exercise`. `COMING_SOON` stays `[]` with its E10 comment. **Every player is fictional and named only by role + letter** ("Receiver A", "Running back D", "Quarterback F"); teams are "Team A / Team B"; every number is made up and the example title says "every number invented". No real player, team, sportsbook, statistic or price; no EndzoneAPI; no network; nothing from `data/`. Text must not contain "lock", "guarantee", "free money", "sure thing", "can't lose" (also as substrings: avoid "block", "clock", "unlock", "locked"). A historical hit rate is never called a chance or probability of winning. `[[key|word]]` links only in `explain` bullets, existing glossary keys only (listed per lesson; all exist in `app/src/glossary.js`). No new glossary words (Q3): new terms (targets, carries, snaps, median) are explained inline in plain words.

---

## E14a

### Lesson 17 — `id: 'prop-averages'`, title `Averages and sample size`, minutes `3`
Math comment for the file:
`// Lesson 17 (E14a). Every number invented. Receiver A, receiving yards Over 59.5 at −115.`
`//   Last 5: 142 + 48 + 51 + 55 + 64 = 360 → 360 ÷ 5 = 72. Sorted 48, 51, 55, 64, 142 → median 55.`
`//   Without 142: 48 + 51 + 55 + 64 = 218 → 218 ÷ 4 = 54.5. Over 59.5: 142 and 64 → 2 of 5 = 40%.`
`//   −115 BE 115 ÷ 215 = 53.49% → 53.5%. One game of 5 = 1 ÷ 5 = 20 points of hit rate.`
`//   Quiz: 30 + 36 + 33 + 39 + 162 = 300 → average 60; sorted 30, 33, 36, 39, 162 → median 36.`
- explain:
  1. `One huge or tiny game can drag an average a long way.`
  2. `So also check the middle game (the median), and count games over and under today's exact [[line|line]], not the lines he had back then.`
  3. `Small samples swing: with 5 games, each game moves the [[hit-rate|hit rate]] by 20 points.`
  4. `More games help, but only games where his role was the same.`
  5. `A hit rate counts the past. It is not the chance the prop hits next game.`
- example.title: `Made-up Receiver A, receiving yards Over 59.5 at −115 (every number invented)`
- example.lines:
  1. `Last 5 games: 142, 48, 51, 55, 64. Average 360 ÷ 5 = 72 yards. Looks like an easy Over.`
  2. `Middle game (median): 55. Without the 142-yard game, the average is 218 ÷ 4 = 54.5.`
  3. `Against 59.5: over in only 2 of 5 (40%). The average says Over; the count says the opposite.`
  4. `The price: −115 needs 53.5% to break even. Neither 72 yards nor 40% is the chance it hits. 5 games is just 5 games.`
- rule: `Check the middle game and the count against the exact line, not just the average.`
- quiz (answers 1, 0, 2):
  1. `Made-up tight end, last 5 games: 30, 36, 33, 39, 162 receiving yards. Which number best describes a typical game?` — [`The average, 60`, `The middle game, 36`*, `The biggest game, 162`] — why `One 162-yard game drags the average to 60; most of his games were in the 30s.`
  2. `In a 5-game sample, how much does one game move the hit rate?` — [`20 points`*, `1 point`, `50 points`] — why `1 game out of 5 = 20%, so 5-game hit rates jump around a lot.`
  3. `Made-up: a prop hit in 4 of the last 5 games (80%). Its price needs 53.5% to break even. What can you say?` — [`The chance it hits next game is 80%`, `80% beats 53.5%, so it's a good bet`, `The 80% counts past games; it isn't the chance it hits next`*] — why `A hit rate is a count of the past, not a win chance. 5 games proves little.`

### Lesson 18 — `id: 'usage-role'`, title `Usage and role`, minutes `3`
Math comment:
`// Lesson 18 (E14a). Every number invented. Receiver C, receiving yards line 49.5 (no price needed).`
`//   Games 1–6: 4 targets × 8 yards a target = 32 a game. Games 7–9: 8 × 8 = 64 a game. 32 ÷ 4 = 8, 64 ÷ 8 = 8.`
`//   Season average: (6 × 32 + 3 × 64) ÷ 9 = (192 + 192) ÷ 9 = 384 ÷ 9 = 42.67 → about 42.7 (< 49.5); new role 64 (> 49.5).`
`//   Quiz: 6 targets × 9 yards = 54 (mix-ups: 6 + 9 = 15, 9 ÷ 6 = 1.5).`
- explain:
  1. `Yards come from chances. Usage = how many chances a player gets: targets (passes thrown to him), carries (runs) and snaps (plays he's on the field).`
  2. `Role = his job in the offense: starter or backup, main target or extra option.`
  3. `Chances are steadier than yards. A big game on just a few targets often doesn't repeat.`
  4. `When a role changes, older games stop describing him. A season average mixes the old role with the new one.`
  5. `Ask why the role changed and whether it will last. A few games in a new role is still a small sample.`
- links: none needed; optional `[[receiving-yards|receiving yards]]` is allowed only if Builder needs one (existing key). Keep bullets as above.
- example.title: `Made-up Receiver C, receiving yards line 49.5 (every number invented)`
- example.lines:
  1. `Games 1–6: on the field for 55% of snaps, 4 targets a game, 32 yards a game.`
  2. `Games 7–9: a bigger role, 85% of snaps, 8 targets a game, 64 yards a game.`
  3. `Yards per target stayed 8 (32 ÷ 4 and 64 ÷ 8). His yards doubled because his chances doubled.`
  4. `Season average: (6 × 32 + 3 × 64) ÷ 9 = 384 ÷ 9 ≈ 42.7, under 49.5. The new role says 64, over it. It depends on whether the role lasts, and 3 games is a small sample.`
- rule: `Follow the chances (snaps, targets, carries), not just the yards.`
- quiz (answers 0, 2, 1):
  1. `Made-up: a receiver gets 6 targets and gains 9 yards per target. About how many yards is that?` — [`54`*, `15`, `1.5`] — why `6 targets × 9 yards each = 54. More chances, more yards.`
  2. `Made-up: Receiver C played 55% of snaps for 6 games, then 85% for the last 3. Which games describe his role now?` — [`All 9 equally`, `The first 6: there are more of them`, `The last 3, with care: it's still a small sample`*] — why `The older games show his old role; 3 games in the new role is still a small sample.`
  3. `Made-up: a receiver had 110 yards on just 3 targets last week. What's the main warning?` — [`He will get 110 again`, `Few chances: big yards on 3 targets often don't repeat`*, `Targets don't matter for yards`] — why `Yards need chances. 3 targets is a thin base for a big number.`

---

## E14b

### Lesson 19 — `id: 'injuries-workload'`, title `Injuries and workload`, minutes `3`
Math comment:
`// Lesson 19 (E14b). Every number invented. Team A: starting running back D out. Backup E, rushing yards Over 54.5 at −110.`
`//   Normal week: D 16 carries, E 6. E 4.2 yards a carry → 6 × 4.2 = 25.2 → about 25.`
`//   2 earlier games without D: E 15 carries, a third back 5 → 15 × 4.2 = 63.0. Line was 24.5, now 54.5.`
`//   −110 BE 110 ÷ 210 = 52.38% → 52.4%. Quiz: 14 × 4 = 56.`
- explain:
  1. `When a starter is out, his snaps, targets or carries go to teammates. Usually split, not all to one player.`
  2. `Look at games the starter missed before: who got the work then?`
  3. `Injury news moves lines fast. By the time you see it, the [[line|line]] has often moved already.`
  4. `Check the player you're looking at too: "questionable" means he may play less, or not at all.`
  5. `A few games without the starter is a small sample. Treat what they show as a guess.`
- example.title: `Made-up Team A: starting running back D is out. Backup E, rushing yards Over 54.5 at −110 (every number invented)`
- example.lines:
  1. `Normal week: D gets 16 carries, E gets 6. E gains 4.2 yards a carry: about 6 × 4.2 = 25 yards.`
  2. `In 2 earlier games D missed, E got 15 carries and a third back got 5. 15 × 4.2 = 63 yards.`
  3. `E's line was 24.5 last week. On the news it's 54.5 now. −110 needs 52.4% to break even.`
  4. `Could go wrong: the carries split differently, Team A falls behind and passes more, or 4.2 a carry doesn't hold. 2 games is a tiny sample.`
- rule: `When a player is out, ask who gets his work, and whether the line already knows.`
- quiz (answers 0, 1, 2):
  1. `Made-up: a backup gets 14 carries and gains 4 yards a carry. About how many rushing yards?` — [`56`*, `18`, `40`] — why `14 carries × 4 yards = 56. The work, not the name, drives the yards.`
  2. `Made-up: a team's top receiver is ruled out. What usually happens to his targets?` — [`They disappear`, `They get split among teammates, often unevenly`*, `They all go to the next receiver`] — why `The passes still get thrown; usually several players share them.`
  3. `Made-up: you see injury news an hour after it broke. What should you expect?` — [`The line still has the old number`, `The book waits until kickoff to react`, `The line may have moved already`*] — why `News moves lines fast; the price you see may already include it.`

### Lesson 20 — `id: 'matchup-home-away'`, title `Matchup and home/away`, minutes `3`
Math comment:
`// Lesson 20 (E14b). Every number invented. Quarterback F, passing yards Over 239.5 at −110, away at Team B.`
`//   Team B allows 255 a game over 10: 4 games vs strong passing offenses at 300 (= 1,200) + 6 others at 225 (= 1,350)`
`//   = 2,550 ÷ 10 = 255. A made-up average defense allows 225 (same as Team B's other 6).`
`//   F: home 262, away 238, 4 games each → (262 + 238) ÷ 2 = 250; gap 262 − 238 = 24. −110 BE 52.4%.`
`//   Quiz: (4 × 300 + 6 × 225) ÷ 10 = 255; mix-up (300 + 225) ÷ 2 = 262.5.`
- explain:
  1. `Matchup = who he's facing. Some defenses give up more yards than others to passers, runners or receivers.`
  2. `Check who they played: giving up lots of yards to strong offenses isn't the same as being a weak defense.`
  3. `Home/away: compare his games at home with his games on the road. With only a few of each, a gap can easily be luck ([[variance|variance]]).`
  4. `The book knows the matchup and the venue too. They're public, so the [[line|line]] usually includes them already.`
  5. `Matchup and venue nudge your estimate. They're one piece of the picture, not the whole thing.`
- example.title: `Made-up Quarterback F, passing yards Over 239.5 at −110, playing away at Team B (every number invented)`
- example.lines:
  1. `Team B allows 255 passing yards a game over 10 games. A made-up average defense allows 225. Looks like a good matchup.`
  2. `But in 4 of those games Team B faced strong passing offenses and allowed 300 a game. In the other 6: 225, just average.`
  3. `Home/away: F averages 262 at home and 238 away, 4 games each. A 24-yard gap over 4 games each could easily be luck.`
  4. `The price: −110 needs 52.4% to break even. The matchup and the venue nudge an estimate; they don't decide it.`
- rule: `Check who a defense played before trusting its numbers. Small home/away gaps are often just noise.`
- quiz (answers 1, 2, 0):
  1. `Made-up: a defense allowed 300 a game against 4 strong offenses and 225 against 6 others. What is its 10-game average?` — [`262.5`, `255`*, `300`] — why `(4 × 300 + 6 × 225) ÷ 10 = 2,550 ÷ 10 = 255. Weight by games; don't just average the two numbers.`
  2. `Made-up: a player averaged 70 yards at home and 58 away, 3 games each. What can you conclude?` — [`He is better at home`, `His road games don't count`, `Very little: 3 games each is a tiny sample`*] — why `With 3 games each, a 12-yard gap could easily be luck.`
  3. `Made-up: the opponent gives up lots of rushing yards. Does the book know?` — [`Almost surely: matchups are public, so the line likely includes it`*, `No, it's a hidden edge`, `Only after kickoff`] — why `Anyone can look up a matchup; the line is set with it in mind.`

---

## Files to touch
- E14a: `app/src/lessons.js` (append lessons 17–18 with their math comments). Tests: wherever counts / last lesson / "of 16" are pinned — `lessons.test.js`, `quiz-content.test.js`, `quiz-browser.test.js`, `advanced-lessons.test.js`, `line-movement-lessons.test.js`, `parlay-lessons.test.js`, `e12-tester.test.js`, `ev.test.js` (grep `of 16` / `correlated-legs` / `, 16)`); new `app/test/prop-lessons.test.js`; new fixture `app/test/fixtures/lessons-before-e14.json` (copy of `LESSONS` 1–16 before the change). Run the whole suite: E13a library search now also finds the new lessons, so check its count-based tests still hold.
- E14b: `app/src/lessons.js` (append 19–20), same pinned tests 18 → 20, extend `prop-lessons.test.js`, new fixture `app/test/fixtures/lessons-before-e14b.json` (`LESSONS` 1–18 after E14a).
- No change to `lesson-view.js`, `glossary.js`, `styles.css`, `build.js` `SCRIPTS` (no new file). Rebuild `app/index.html` with `node app/build.js`.

## Tests
- Counts: E14a 16 → 18, quiz slots 48 → 54, "Lesson N of 16" → "of 18", "Done so far: N of 16" → "of 18". E14b 18 → 20, 54 → 60, "of 20". `NO_VIDEO` adds each new id. Last-lesson checks move to `usage-role` (E14a), then `matchup-home-away` (E14b); the previous last lesson now has "Next lesson"; the end-of-course note moves.
- `LESSONS.slice(0, 16)` deep-equals `lessons-before-e14.json` (E14b: `slice(0, 18)` vs `lessons-before-e14b.json`).
- Recompute independently from the math comments: L17 360 ÷ 5 = 72, median 55, 218 ÷ 4 = 54.5, 2 of 5 = 40%, −115 → 53.5%, quiz 300 ÷ 5 = 60 and median 36; L18 384 ÷ 9 → 42.7, 32 ÷ 4 = 64 ÷ 8 = 8, quiz 54; L19 6 × 4.2 → 25, 15 × 4.2 = 63, −110 → 52.4%, quiz 56; L20 2,550 ÷ 10 = 255, (262 + 238) ÷ 2 = 250, gap 24, quiz 255 vs 262.5. Each number above must appear in the lesson text exactly as written in this spec, except L20's 250 average, which appears only in the math comment (Manager, 2026-12-14: lesson 20's point is the 24-yard gap, so the text stays as specced).
- Every quiz `answer` index points at the choice marked * above; 3 distinct choices each; answers not all in one slot.
- Clean text (all of each new lesson, `JSON.stringify`): no `PROMISE` substrings, `plain.bannedIn(json) === null`, no `BOOKS` names, no HTML, no real team names/nicknames (reuse the parlay-lessons lists).
- **No real players:** load full player names from `data/nflverse/stats_player_week_2026.csv.gz` (read with Node's built-in `zlib`, no network) and assert none appears in the new lessons; also assert each player mention matches `Receiver [A-Z]|Running back [A-Z]|Quarterback [A-Z]|tight end|backup|third back` style wording (Tess may simplify to a reviewed allow-list).
- **Hit rate honesty:** in the new lessons, no sentence that contains "hit rate" or "4 of 5"/"2 of 5" also contains "chance it hits is" / "probability" unless it is the wrong quiz choice; the L17 bullet "It is not the chance the prop hits next game" is present.
- Every `[[key|...]]` in the new lessons is a real glossary key (`line`, `hit-rate`, `variance`).

## Acceptance checks (Tess)
1. When I open Learn > Start here after E14a, I see 18 lesson rows; rows 1–16 look exactly as before, and rows 17–18 read "Averages and sample size · 3 min" and "Usage and role · 3 min", with no video chip, no new heading and no "Advanced" label. After E14b: 20 rows, 19–20 read "Injuries and workload · 3 min" and "Matchup and home/away · 3 min".
2. When I open lesson 16, "Next lesson" goes to lesson 17 ("Lesson 17 of 18"); 17 goes to 18; the last lesson has no "Next lesson" and shows the end-of-course note (after E14b: 18 → 19 → 20, "of 20").
3. When I read lesson 17's example, I see average 72, median 55, 54.5 without the big game, 2 of 5 (40%) against 59.5 and break-even 53.5%, plus the bullet that a hit rate is not the chance it hits; redoing each by hand from the math comment gives the same numbers (same for 42.7 / 8 per target in 18, 25 / 63 / 52.4% in 19, 255 / 225 / 24 in 20; 250 only in the math comment).
4. When I tap "Mark as done" on lesson 17 without opening the quiz and reload, `bl.learn.v1` holds `lessons['prop-averages'].done === true`; when I take lesson 18's quiz (2 of 3), mark done and reload, it holds `lessons['usage-role'] = { done: true, quiz: { best: 2, total: 3 } }`, other saved lessons and `myths` untouched. With storage blocked, both still work for the visit.
5. When I tap the underlined words in lessons 17–20, I see the existing Line / Hit rate / Variance sheets.
6. When I read lessons 17–20 and their math comments, I find no real player or team, no sportsbook name, no promise words (incl. substrings), no hit rate called a win chance, no statistic presented as real; nothing new is requested from the network; 390 px wide fits without sideways scroll; the 1-800-GAMBLER footer is still there; `node --test` passes.

## Open questions (spec defaults are safe; build can go ahead with them)
- **Q1 (same as E9/E12/E15 Q1, already asked): Mark lessons 11+ "Advanced"?** a) No label (default). b) Prefix "Advanced: …". c) Wait for a group. *Don't re-ask; it's pending.*
- **Q2: Videos for 17–20?** a) None for now (default). b) Tia writes 1-minute scripts for Nebula to record later. c) Script only lesson 17 (her "is a last-5 stretch meaningful?" question). *Low priority for Nebula.*
- **Q3: New glossary words (target, carries, snaps / snap share, median, usage)?** a) None; explained inline (default). b) Tia adds them as a small follow-up task after E14b. *Team call is fine (Manager/Tia); mention to Nebula only as FYI.*
- **Q4: Show lessons 17–20 under a "Player Prop University" heading?** a) No heading, plain lessons in order (default; matches 11–16). b) Add a heading/group (new UI, separate task, ties to Q1). *Goes to Nebula: it changes what users see.*
- **Q5: Add a small interactive card (e.g. "chances × yards per chance" or "drop the big game" average toggle)?** a) No, lessons only (default). b) Yes, after a Designer spec (separate task E14c, fixed made-up numbers only). *Goes to Nebula.*
- **Q6: Link from Props cards / the "What's a prop?" box to lesson 17?** a) No (default). b) Add one small link (separate task). *Goes to Nebula.*

Out of scope: MMA/UFC prop module (E23, waiting on Nebula); anything with real players, real lines or EndzoneAPI.

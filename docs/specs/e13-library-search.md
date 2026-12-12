# Spec E13: Search the whole learning library (Glossary search box)

**What:** the existing Glossary search box (`#gloss-search`) also finds Betting 101 lessons (all 16, including their quiz questions) and, once Mythbusters exists, myth cards. Results show in groups: **Lessons**, **Words**, **Myths**. Tapping a result opens it. **Who:** beginners who remember a word or idea ("vig", "−150", "parlay") but not which lesson taught it, and Nebula looking up a lesson to film. Follows `docs/specs/improvements-12.md` ground rules and item #5 ("Later (E13)").

**What exists today (checked on branch `night/2026-11-29-3`):**
- `app/src/ui.js` `renderGlossary(query)`: lowercases the query, keeps glossary keys whose `term + aliases + short` contains it, alphabetical by `term`, writes `.gloss-item` buttons (`data-open-term`) into `#gloss-list`, shows `#gloss-empty` when none. Called from the `input` listener (`e.target.id === 'gloss-search'`) and once at `init()` with `''`.
- `app/src/glossary.js`: `TERMS` (66 entries, each with `term`, `aliases`, `short`, …) and `findTerm(question)`: longest matching name/alias, plus `\d+\.5` → `half-point`.
- `app/src/lessons.js`: `LESSONS` (16 entries, ids `american-odds` … `correlated-legs`): `title`, `minutes`, `explain[]`, `example{title, lines[]}`, `rule`, `quiz[{q, choices, answer, why}]`. Text uses `[[key|words]]` / `[[key]]` glossary marks.
- `app/src/lesson-view.js`: exports `termsIn(lesson)` (glossary keys linked in a lesson) and `start(doc)`, which returns `{ open(id), showList }`. `open(id)` draws the lesson in `#start-body` and focuses `#lesson-title`. `app/src/screens.js` line 20 calls `start(document)` but **throws the return value away**.
- `BL.ui.selectTab('start')` shows Learn > Start here.
- **Mythbusters (E4) is not on this branch**: no myth data or screen in `app/src/`; `ui.js` still lists "Mythbusters" under `MENU_SOON`. Only the `myths` key inside `bl.learn.v1` is protected by tests. So this spec makes myths a plug-in (E13b).
- Existing tests that must keep passing unchanged: `browser.test.js` "Design v3: Glossary…" (`vig` → exactly **1** `.gloss-item`; `zzzz` → `#gloss-empty` visible) and `glossary-e6.test.js` acceptance 6 (`CLV`, `steam`, `hold` each find their own `.gloss-item`; `hold` does not list `juice`).

## Split
- **E13a (Ready, one sitting): lessons + words, myth-ready.** Everything below except tapping/listing real myths.
- **E13b (waiting on E4 / PR #11 being merged, ~30 min):** map the real Mythbusters data into the `myths` source and wire tap-to-open. See "E13b" at the end.

## What the person types and sees
- Same box, same place, top of the Glossary tab. Label (visually hidden) `Search lessons and words`; placeholder `Search: vig, push, parlay…` (wording pending Q2, Designer may adjust).
- **Empty box:** exactly today's page: the full alphabetical word list, no group headings, no lesson or myth rows.
- **Typing (1+ characters):** the list redraws on every keystroke (no button, no Enter needed). Groups in this order, each with a small heading `Lessons (2)`, `Words (1)`, `Myths (1)` (`.eyebrow` style). A group with no matches is hidden entirely (no "none" line). Lessons and Myths groups only appear from **2 characters** on (one letter would match nearly every lesson); Words keeps today's 1-character behaviour.
- **Lesson row** (`<button type="button" class="lib-item" data-lib-lesson="<id>">`, same look as `.gloss-item`, full width, 44px+): line 1 bold `Lesson 6 · Implied probability and the vig`; line 2 small grey: where it matched, as plain text with glossary marks turned into their words:
  - title match → `<minutes> min`
  - otherwise the first matching field, in this order: rule → explain bullet → example title/line → quiz question/why, prefixed `In the quiz: ` for quiz text. Cut to 100 characters at a word boundary with `…`. Escaped with `BL.render.esc`. No highlighting.
- **Word row:** unchanged `.gloss-item` (term + short). **Must keep the class `gloss-item` for words only**; lesson and myth rows use `lib-item`, so the existing count tests stay true.
- **Myth row** (E13b): `<button class="lib-item" data-lib-myth="<id>">`, line 1 the myth statement, line 2 `Mythbusters` or the matched text.
- **Tapping a lesson:** `BL.ui.selectTab('start')`, then `BL.learnNav.open(id)`. The lesson opens at the top with its title focused (existing `open()` behaviour). Progress is not changed by opening. The Glossary search text stays in the box, so tapping the Glossary tab again shows the same results.
- **Tapping a word:** unchanged (bottom sheet via `data-open-term`).
- **Nothing found anywhere:** `#gloss-empty` shows: `Nothing in the lessons or words matches that yet. Try a shorter word, or tap ? to ask.` (After E13b: `…in the lessons, myths or words…`.) Wording pending Q2.
- **Screen reader:** a visually hidden `#lib-status` (`aria-live="polite"`) says `2 lessons, 1 word` / `Nothing found`. Empty box → empty status.

## Matching rules (pure, no AI, no fuzzy)
New file **`app/src/library-search.js`** (UMD like the other modules; add to `SCRIPTS` in `app/build.js` right after `lesson-view.js`, before `results.js`; rebuild `app/index.html`). Node: `require('./glossary.js')`, `require('./lesson-view.js')` for `termsIn`.
- `normalize(s)`: lowercase; `−` `–` `—` → `-`; collapse spaces; trim. **Do not strip `.`, `+`, `-` or `$`**, so `-110`, `+150`, `49.5` and `.5` work. For lesson text, first replace `[[key|words]]` with `words` and `[[key]]` with the entry's name (same as `lesson-view.js` `termName`).
- **Every word must appear:** split the normalized query on spaces; a record matches if every query word is a substring of its searchable text. (For one word this is today's rule, so every query that worked before gives the same or more words.)
- **Words:** searchable text = `term + aliases + short` (today's fields; `story`/`screen`/`rule` are **not** searched). Order alphabetical by `term` (today's order).
- **Lessons:** searchable text = `title`, `explain[]`, `example.title`, `example.lines[]`, `rule`, each `quiz[].q` and `quiz[].why` (not `choices`, not code comments, not `video`).
- **Synonyms (existing data only):** if `glossary.findTerm(query)` returns a key, any lesson whose `termsIn(lesson)` includes that key also matches, with line 2 = the first bullet/line containing that mark. Example: `juice` finds lessons that say "vig" through `[[juice|vig]]`. No new synonym lists.
- **Lesson order:** title matches first, then the rest; each part in course order (lesson number = index in `LESSONS` + 1).
- **Myths:** `search()` takes an optional `myths` array already shaped as `{ id, title, text: [strings] }`; searchable = `title + text`; course order. Missing or empty array → no Myths group, no error.
- API (unit-tested): `normalize(s)`, `search(query, { terms, findTerm, lessons, myths }) → { lessons: [{ id, n, title, minutes, where: 'title'|'rule'|'explain'|'example'|'quiz'|'link', snippet }], words: [keys], myths: [{ id, title, snippet }], total }`. Build the lesson text index once and cache it (16 lessons; no debounce needed).

## Wiring (small edits)
- `app/src/index.template.html` (Glossary section, lines 158–161): label/placeholder text above; add `#lib-status`, a `#lib-lessons-group` (heading + `<ul class="gloss-list" id="lib-lessons">`), a `#lib-words-head` heading before `#gloss-list`, a `#lib-myths-group` after it, all `hidden` by default; new `#gloss-empty` text. Intro bullet 2 → `Search a word or topic. Matching lessons and words show up.` (pending Q2).
- `app/src/ui.js` `renderGlossary(query)`: call `BL.librarySearch.search(...)` (look up `BL.lessons`, `BL.glossary`, `BL.myths` **inside** the function, since `ui.js` loads before `lessons.js`), fill the three lists, headings with counts, status, empty text. In `onClick`, before the `[data-open-term]` branch: `[data-lib-lesson]` → ignore `e.detail > 1` (same double-tap guard as elsewhere), `selectTab('start')`, then `BL.learnNav && BL.learnNav.open(id)`.
- `app/src/screens.js` line 20: keep the handle: `window.BL.learnNav = window.BL.lessonView.start(document);`
- `app/src/styles.css`: `.lib-item` shares the `.gloss-item` rules (`.gloss-item, .lib-item { … }`); group headings get a little top margin. No new colours or fonts.

## Mobile, keyboard, offline
- **320px and 390px:** no sideways scroll; long lesson titles and snippets wrap; rows 44px+ tall; search input stays 16px (no iOS zoom). The search box is **not** auto-focused when the tab opens (no surprise keyboard).
- **Keyboard:** Tab goes search box → Lessons rows → Words rows → Myths rows; Enter/Space opens. Escape keeps today's behaviour (closes a sheet/tooltip; inside an empty search it does nothing harmful). Closing a word sheet returns focus to that row (existing `sheet.returnFocus`). Opening a lesson moves focus to its title.
- **Offline / no network:** everything is in `index.html`; search makes **no** requests. No new outside hosts; the allowed list stays `api.open-meteo.com`, `site.api.espn.com`.
- Public build (`--public`, with or without prices): works the same; nothing price-related.
- Footer "21+ … 1-800-GAMBLER" untouched.

## Tests (new `app/test/library-search.test.js`, `node --test` + existing Playwright pattern)
Unit: `''` → all words, no lessons; `vig` → words `['juice']` only, lessons start with `implied-vig` (title) and include `parlays`, `closing-line-value`, `parlay-chances`; `juice` → lessons include `implied-vig` with `where: 'link'`; `-150` and `−150` give the same lessons, exactly `american-odds` and `implied-vig`, both `where: 'quiz'`, no words; `over 49.5` (two words, both must appear) → lessons include `line-movement`; `zzzz` → total 0; `v` (1 char) → words only; fake `myths` `[{ id: 'favorites', title: 'Favorites are safer bets', text: ['…'] }]` + `favorites` → 1 myth; no myths → `myths: []`. Every snippet ≤ 101 chars and contains no `[[`.
Browser: existing Glossary tests unchanged and passing; the acceptance checks below at 390px and 320px; all network aborted → search still works; only allowed hosts requested; no page errors.

## Acceptance checks
1. When I open Glossary with an empty box, I see exactly the same word list as before (same count, same order) and no Lessons/Myths headings.
2. When I type `vig`, I see **Lessons** first with "Lesson 6 · Implied probability and the vig" at the top (plus lessons 5, 11, 15), then **Words** with only "Juice (vig)"; when I type `juice`, lesson 6 is still listed even though it says "vig".
3. When I type `-150`, I see lessons 1 and 6, each with an "In the quiz: …" line, and no words; typing `−150` (the real minus sign) gives the same.
4. When I tap "Lesson 6 · Implied probability and the vig", Learn > Start here opens lesson 6 at the top with its title focused; "Back to Betting 101" works; tapping the Glossary tab shows my `vig` search still there; no lesson's progress changed.
5. When I type `zzzz`, I see only "Nothing in the lessons or words matches that yet. Try a shorter word, or tap ? to ask.", and a screen reader hears "Nothing found".
6. When I do checks 2–4 at 320px and 390px with the network off, using only the keyboard (Tab to a lesson row, Enter), everything works, nothing scrolls sideways, and the app requests no new outside host.

## Size
E13a: about 1 new file (~120 lines), ~40 lines in `ui.js`, 1 line `screens.js`, 1 line `build.js`, ~10 lines HTML/CSS, ~150 lines of tests. One Builder sitting; Tester and Reviewer a few minutes each. E13b: ~30 minutes.

## E13b (after Mythbusters E4 / PR #11 is merged)
Map E4's real myth data to `{ id, title: statement, text: [explanation bullets] }` (do not change E4's data), pass it as `myths`, add the `[data-lib-myth]` click: go to wherever E4 shows Mythbusters and scroll/focus that card (answered state untouched; `bl.learn.v1` `myths` not written by search). Update the empty text to include "myths". Check: typing `favorites` shows the "Favorites are safer bets" myth under **Myths**, and tapping it opens that card.

## Questions for Nebula
- **Q1: Where does the search box live?** a) Keep it where it is, on the Glossary tab, now searching lessons too (**default; build can go ahead with the default**: it's the existing box, easy to move later). b) Also add the same box on Learn > Start here above Betting 101. c) Rename the Glossary tab to "Library" (changes navigation; not done unless you pick it).
- **Q2: Wording.** Placeholder `Search: vig, push, parlay…`, empty text `Nothing in the lessons or words matches that yet. Try a shorter word, or tap ? to ask.`, intro line `Search a word or topic. Matching lessons and words show up.` a) Use these (**default; build can go ahead with the default**, text only, easy to change). b) Dahlia (Designer) rewrites first. c) You write them in your voice.
- **Q3: Group order.** a) Lessons, Words, Myths (**default; build can go ahead with the default**, one-line change to reorder). b) Words first, since it's the Glossary tab. c) Whichever group has the best (title) match first.
- **Q4: Should the "?" help sheet's Ask box also suggest lessons?** a) No, not in this task (default, nothing built). b) Yes, a later task: under the word's answer, "Learn more: Lesson N". Needs your pick before anyone builds it.

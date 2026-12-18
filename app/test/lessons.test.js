// Learn > Start here: Betting 101 (nine short lessons; Nebula 2026-11-28), then Expected value (E3, tests in ev.test.js).
// Lesson data shape, glossary words, lesson 1 numbers vs odds.js, Done saved per device, storage blocked, video slot,
// and the optional Quick quiz at the end of each lesson (E24, Nebula 2026-11-28: skippable, Done never needs it).
// Run: node --test
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const odds = require('../src/odds.js');
const glossary = require('../src/glossary.js');
const { LESSONS } = require('../src/lessons.js');
const V = require('../src/lesson-view.js');

let playwright = null;
try { playwright = require('playwright'); } catch (e) { playwright = null; }
const skip = playwright ? false : 'playwright not available';
const { FILE_URL } = require('./fixture-app.js'); // frozen data, see fixture-app.js
const { startServer } = require('./serve.js'); // reload tests only: file:// reloads lose saves in headless Chromium (T18)
const L1 = LESSONS[0];
const NO_VIDEO = ['expected-value', 'closing-line-value', 'regression-to-mean', 'line-movement', 'reading-line-moves', 'parlay-chances', 'correlated-legs', 'prop-averages', 'usage-role', 'injuries-workload', 'matchup-home-away', 'testing-rules', 'reading-records', 'own-estimate', 'estimate-vs-price', 'change-your-mind', 'estimate-range'];

function fakeStorage(start) {
  const m = Object.assign({}, start || {});
  return { getItem: (k) => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = String(v); }, _m: m };
}
const blocked = () => { throw new Error('blocked'); };

// ---- Lesson data ----
test('all twenty-six lessons are valid data with an optional 2–3 question quiz, and every glossary word exists', () => {
  assert.equal(LESSONS.length, 26);
  assert.equal(LESSONS[9].id, 'expected-value', 'Expected value comes after the nine');
  assert.deepEqual(LESSONS.slice(10, 12).map((l) => l.id), ['closing-line-value', 'regression-to-mean'], 'E9: CLV and Regression after Expected value');
  assert.deepEqual(LESSONS.slice(12, 14).map((l) => l.id), ['line-movement', 'reading-line-moves'], 'E12: line movement lessons after Regression');
  assert.deepEqual(LESSONS.slice(14, 16).map((l) => l.id), ['parlay-chances', 'correlated-legs'], 'E15: parlay lessons after the line movement lessons');
  assert.deepEqual(LESSONS.slice(16, 20).map((l) => l.id), ['prop-averages', 'usage-role', 'injuries-workload', 'matchup-home-away'], 'E14a/E14b: player prop lessons after the parlay lessons');
  assert.deepEqual(LESSONS.slice(20, 22).map((l) => l.id), ['testing-rules', 'reading-records'], 'E17a: track-record lessons after the player prop lessons');
  assert.deepEqual(LESSONS.slice(22, 24).map((l) => l.id), ['own-estimate', 'estimate-vs-price'], 'E18a: handicapping lessons after the track-record lessons');
  assert.deepEqual(LESSONS.slice(24).map((l) => l.id), ['change-your-mind', 'estimate-range'], 'E18b: lessons 25–26 after lesson 24');
  LESSONS.forEach((l) => {
    assert.deepEqual(V.checkLesson(l), [], l.id);
    assert.ok(Array.isArray(l.quiz) && l.quiz.length >= 2 && l.quiz.length <= 3, l.id + ': 2–3 quiz questions');
    l.quiz.forEach((q, i) => {
      const n = l.id + ' quiz ' + (i + 1);
      assert.ok(typeof q.q === 'string' && q.q.trim(), n + ': question');
      assert.equal(q.choices.length, 3, n + ': 3 choices');
      q.choices.forEach((c) => assert.ok(typeof c === 'string' && c.trim(), n + ': choice text'));
      assert.equal(new Set(q.choices).size, 3, n + ': choices differ');
      assert.ok(Number.isInteger(q.answer) && q.answer >= 0 && q.answer < 3, n + ': answer in range');
      assert.ok(typeof q.why === 'string' && q.why.trim() && !/\n/.test(q.why), n + ': one-line why');
    });
    assert.equal(l.exercise, undefined, l.id + ': no exercise');
    if (!NO_VIDEO.includes(l.id)) assert.ok(V.videoOf(l), l.id + ': has a video');
    V.termsIn(l).forEach((k) => assert.ok(glossary.TERMS[k], l.id + ': unknown glossary word ' + k));
    assert.doesNotMatch(JSON.stringify(l), /<[a-z/]/i, l.id + ': lesson data has no HTML');
    assert.doesNotMatch(JSON.stringify(l), /bet this|lock|guarantee|sure thing|can't lose/i, l.id + ': education only');
  });
  NO_VIDEO.forEach((id) => assert.equal(LESSONS.find((l) => l.id === id).video, null, id + ' has no video yet'));
  assert.ok(new Set(LESSONS.map((l) => l.id)).size === LESSONS.length, 'ids are unique');
});

test('every Betting 101 lesson video and poster is a real file in app/videos (relative path, about a minute long)', () => {
  LESSONS.slice(0, 9).forEach((l, i) => {
    const n = i + 1;
    assert.deepEqual(l.video, { src: 'videos/lesson-' + n + '.mp4', poster: 'videos/lesson-' + n + '.jpg', seconds: l.video.seconds }, l.id);
    assert.ok(l.video.seconds >= 30 && l.video.seconds <= 60, l.id + ': 30-60 s');
    [l.video.src, l.video.poster].forEach((p) => {
      const file = path.join(__dirname, '..', p);
      assert.ok(fs.existsSync(file) && fs.statSync(file).size > 1000, 'missing ' + p);
    });
  });
});

test('checkLesson catches broken quiz data', () => {
  const q = (o) => Object.assign({ q: 'Q?', choices: ['a', 'b', 'c'], answer: 0, why: 'Because.' }, o);
  const e = (quiz) => V.checkLesson(Object.assign({}, L1, { quiz })).join(' ');
  assert.equal(e([q(), q()]), '');
  assert.equal(e(undefined), '', 'a lesson without a quiz is fine');
  assert.match(e([q()]), /2 or 3 questions/);
  assert.match(e([q(), q(), q(), q()]), /2 or 3 questions/);
  assert.match(e([q(), q({ choices: ['a', 'b'] })]), /question 2 needs 3 choices/);
  assert.match(e([q({ answer: 3 }), q()]), /question 1: answer must be 0, 1 or 2/);
  assert.match(e([q({ answer: '1' }), q()]), /answer must be/);
  assert.match(e([q({ why: '' }), q()]), /needs a why/);
  assert.match(e([q({ q: '' }), q()]), /needs a question/);
});

test('checkLesson catches broken lesson data', () => {
  const bad = JSON.parse(JSON.stringify(L1));
  delete bad.rule; bad.example.lines = []; bad.video = { poster: 'x.jpg' };
  const e = V.checkLesson(bad).join(' ');
  assert.match(e, /one-line rule/);
  assert.match(e, /example needs a title and lines/);
  assert.match(e, /video needs a src/);
  assert.deepEqual(V.checkLesson(null), ['missing id']);
  assert.deepEqual(V.checkLesson(Object.assign({}, L1, { video: { src: 'v.mp4', poster: 'p.jpg' } })), []);
});

test('inline text: glossary marks become underlined words, numbers get the number font, everything escaped', () => {
  const h = V.inline('[[minus-odds|Minus odds]] like −110 risk $110 to win $100 (52.4%) <b>');
  assert.match(h, /<button type="button" class="term" data-term="minus-odds">Minus odds<\/button>/);
  assert.match(h, /<span class="num">−110<\/span>/);
  assert.match(h, /<span class="num">\$110<\/span>/);
  assert.match(h, /<span class="num">52\.4%<\/span>/);
  assert.match(h, /&lt;b&gt;/);
  assert.match(V.inline('[[juice]]'), />Juice<\/button>/, 'no label = the glossary name');
});

test('public build copies the videos folder next to dist/public/index.html; nothing is inlined', () => {
  const { buildHtml, PUBLIC_OUT } = require('../build.js');
  const r = require('child_process').spawnSync(process.execPath, [path.join(__dirname, '..', 'build.js'), '--public', '--with-prices'], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  LESSONS.filter((l) => l.video).forEach((l) => assert.ok(fs.existsSync(path.join(path.dirname(PUBLIC_OUT), l.video.src)), 'copied ' + l.video.src));
  assert.doesNotMatch(buildHtml(), /data:video|base64,AAAA/, 'videos are not inlined');
});

// ---- Lesson 1 content: every number matches odds.js ----
function money(n) { return '$' + (Number.isInteger(Math.round(n * 100) / 100) ? String(Math.round(n)) : n.toFixed(2)); }

test('lesson 1 example: −110, +120, −200, +250 on $100 with the right break-even %', () => {
  assert.equal(L1.title, 'Reading American odds');
  const rows = L1.example.lines;
  [-110, 120, -200, 250].forEach((o, i) => {
    const risk = o < 0 ? -o : 100, win = odds.profit(o, risk);
    assert.equal(rows[i], odds.formatOdds(o) + ': risk ' + money(risk) + ' to win ' + money(win) + '. Break-even ' + odds.formatPct(odds.breakEven(o)) + '.');
  });
  assert.match(L1.explain[1], new RegExp('−110 means risk \\$110 to win ' + money(odds.profit(-110, 110)).replace('$', '\\$')));
  assert.match(L1.explain[2], new RegExp('\\+120 means risk \\$100 to win ' + money(odds.profit(120, 100)).replace('$', '\\$')));
});

// ---- Progress ----
test('progress: Done saved under bl.learn.v1 and restored after reload', () => {
  const st = fakeStorage();
  const p = V.createProgress(() => st);
  assert.equal(V.statusText(p.get('american-odds')), 'Not started');
  assert.equal(p.markDone('american-odds'), true);
  assert.equal(V.statusText(p.get('american-odds')), 'Done');
  assert.deepEqual(JSON.parse(st._m['bl.learn.v1']), { lessons: { 'american-odds': { done: true } } });
  const again = V.createProgress(() => st); // "reload"
  assert.equal(V.statusText(again.get('american-odds')), 'Done');
  assert.equal(V.statusText(again.get('moneyline')), 'Not started');
});

test('progress: old saves with quiz scores become plain Done; other keys kept; broken text survives', () => {
  const old = { lessons: { 'american-odds': { done: true, best: 3, total: 4 }, moneyline: { done: false, best: 0, total: 4 }, x: null }, myths: { favorites: 'false' } };
  const st = fakeStorage({ 'bl.learn.v1': JSON.stringify(old) });
  const p = V.createProgress(() => st);
  assert.deepEqual(p.get('american-odds'), { done: true });
  assert.equal(V.statusText(p.get('american-odds')), 'Done');
  assert.equal(V.statusText(p.get('moneyline')), 'Not started');
  p.markDone('props');
  const saved = JSON.parse(st._m['bl.learn.v1']);
  assert.deepEqual(saved.lessons, { 'american-odds': { done: true }, props: { done: true } }, 'scores dropped');
  assert.deepEqual(saved.myths, { favorites: 'false' });
  const broken = fakeStorage({ 'bl.learn.v1': '{not json' });
  const b = V.createProgress(() => broken);
  assert.equal(b.get('american-odds'), null);
  assert.equal(b.markDone('american-odds'), true);
});

// ---- Quick quiz logic ----
test('quiz score counts right answers', () => {
  const quiz = L1.quiz;
  assert.equal(V.quizScore(quiz, quiz.map((q) => q.answer)), 3);
  assert.equal(V.quizScore(quiz, quiz.map((q) => (q.answer + 1) % 3)), 0);
  assert.equal(V.quizScore(quiz, [quiz[0].answer, (quiz[1].answer + 1) % 3, quiz[2].answer]), 2);
  assert.equal(V.quizScore(quiz, []), 0);
  assert.equal(V.quizScore(null, [0]), 0);
});

test('quiz best score: saved per lesson as lessons[id].quiz, best kept, Done untouched and separate', () => {
  const st = fakeStorage();
  const p = V.createProgress(() => st);
  assert.equal(p.saveQuiz('american-odds', 2, 3), true);
  assert.deepEqual(p.get('american-odds'), { quiz: { best: 2, total: 3 } });
  assert.equal(V.statusText(p.get('american-odds')), 'Quiz 2/3', 'quiz alone does not mark Done');
  p.saveQuiz('american-odds', 1, 3);
  assert.deepEqual(p.get('american-odds').quiz, { best: 2, total: 3 }, 'a lower score keeps the best');
  p.markDone('american-odds');
  assert.equal(V.statusText(p.get('american-odds')), 'Done · quiz 2/3');
  p.saveQuiz('american-odds', 3, 3);
  assert.deepEqual(JSON.parse(st._m['bl.learn.v1']), { lessons: { 'american-odds': { done: true, quiz: { best: 3, total: 3 } } } });
  const again = V.createProgress(() => st); // "reload"
  assert.equal(V.statusText(again.get('american-odds')), 'Done · quiz 3/3');
  assert.equal(V.statusText({ done: true }), 'Done');
  assert.equal(V.statusText(null), 'Not started');
  // Pure helpers don't change what they're given.
  const before = { lessons: { x: { done: true } } };
  const after = V.recordQuiz(before, 'x', 1, 3);
  assert.deepEqual(before, { lessons: { x: { done: true } } });
  assert.deepEqual(after.lessons.x, { done: true, quiz: { best: 1, total: 3 } });
});

test('quiz save keeps other top-level keys, even ones written by another screen after this one loaded (Mythbusters)', () => {
  const st = fakeStorage({ 'bl.learn.v1': JSON.stringify({ lessons: { moneyline: { done: true } }, myths: { favorites: 'false' } }) });
  const p = V.createProgress(() => st);
  st.setItem('bl.learn.v1', JSON.stringify(Object.assign(JSON.parse(st._m['bl.learn.v1']), { myths: { favorites: 'false', streaks: 'false' } })));
  p.saveQuiz('moneyline', 1, 3);
  p.markDone('props');
  const saved = JSON.parse(st._m['bl.learn.v1']);
  assert.deepEqual(saved.myths, { favorites: 'false', streaks: 'false' });
  assert.deepEqual(saved.lessons, { moneyline: { done: true, quiz: { best: 1, total: 3 } }, props: { done: true } });
});

test('old saves: broken quiz entries are dropped, Done kept', () => {
  const st = fakeStorage({ 'bl.learn.v1': JSON.stringify({ lessons: {
    a: { done: true, quiz: { best: 5, total: 3 } }, b: { quiz: { best: 1 } }, c: { quiz: 'x', done: false }, d: { quiz: { best: 2, total: 3 } } } }) });
  const p = V.createProgress(() => st);
  assert.deepEqual(p.get('a'), { done: true });
  assert.equal(p.get('b'), null);
  assert.equal(p.get('c'), null);
  assert.deepEqual(p.get('d'), { quiz: { best: 2, total: 3 } });
});

test('storage blocked: quiz best lasts for the visit only, nothing throws', () => {
  const p = V.createProgress(blocked);
  assert.equal(p.saveQuiz('american-odds', 2, 3), false, 'reports it could not save');
  assert.equal(V.statusText(p.get('american-odds')), 'Quiz 2/3');
  assert.equal(V.createProgress(blocked).get('american-odds'), null, 'gone after reload');
});

test('quiz screen html: one question, choices as buttons, then right/wrong + why, then the score', () => {
  const l = L1, q0 = l.quiz[0], wrong = (q0.answer + 1) % 3;
  let h = V.quizHtml(l, { i: 0, answers: [] }, null);
  assert.match(h, /Quick quiz <span class="quiz-opt">\(optional\)<\/span>/);
  assert.match(h, /Mark as done works either way/);
  assert.match(h, /Question <span class="num">1<\/span> of <span class="num">3<\/span>/);
  assert.equal((h.match(/<button type="button" class="quiz-choice" data-quiz-pick="\d">/g) || []).length, 3);
  assert.match(h, /id="quiz-feedback" aria-live="polite"><\/div>/, 'no feedback before an answer');
  assert.doesNotMatch(h, /Your best/);
  h = V.quizHtml(l, { i: 0, answers: [wrong] }, { best: 2, total: 3 });
  assert.match(h, /Your best: <span class="num">2<\/span> of <span class="num">3<\/span>/);
  assert.match(h, new RegExp('class="quiz-choice is-wrong" data-quiz-pick="' + wrong + '" disabled>[\\s\\S]*?Your answer<'));
  assert.match(h, new RegExp('class="quiz-choice is-right" data-quiz-pick="' + q0.answer + '" disabled>[\\s\\S]*?Right answer<'));
  assert.match(h, /<b>Not quite\.<\/b> The answer is:/);
  assert.match(h, /class="learn" role="note"><p class="learn-label">🧠 Why<\/p><ul class="quiz-why"><li>/);
  assert.ok(h.includes(V.inline(q0.why)), 'the lesson\'s why');
  assert.match(h, /data-quiz-next>Next question</);
  h = V.quizHtml(l, { i: 1, answers: [l.quiz[0].answer, l.quiz[1].answer] }, null);
  assert.match(h, /<b>Right\.<\/b>/);
  assert.doesNotMatch(h, /The answer is/);
  assert.match(h, /data-quiz-next>Next question</);
  h = V.quizHtml(l, { i: 2, answers: l.quiz.map((q) => q.answer) }, null);
  assert.match(h, /<b>Right\.<\/b>[\s\S]*data-quiz-next>See my score</, 'last answer still shows its why before the score');
  h = V.quizHtml(l, { i: 2, answers: l.quiz.map((q) => q.answer), done: true }, null);
  assert.doesNotMatch(h, /Question <span/, 'finished');
  assert.match(h, /You got <span class="num">3<\/span> of <span class="num">3<\/span>\./);
  assert.match(h, /data-quiz-again>Try again/);
  assert.match(V.quizHtml(l, { i: 2, answers: [0, 0, 0], done: true }, null, false), /isn't saving/);
});

test('storage blocked: nothing throws, Done lasts for the visit only', () => {
  const p = V.createProgress(blocked);
  assert.equal(p.get('american-odds'), null);
  assert.equal(p.markDone('american-odds'), false, 'reports it could not save');
  assert.equal(V.statusText(p.get('american-odds')), 'Done');
  assert.equal(V.createProgress(blocked).get('american-odds'), null, 'gone after reload');
});

// ---- Screens ----
test('list: all twenty-six clickable, Not started / Done, old scores not shown, no Coming soon', () => {
  const p = V.createProgress(() => fakeStorage({ 'bl.learn.v1': JSON.stringify({ lessons: { moneyline: { done: true, best: 3, total: 4 } } }) }));
  const h = V.listHtml(p);
  assert.equal((h.match(/class="lesson-row" data-lesson-open=/g) || []).length, 26);
  assert.equal((h.match(/>Done</g) || []).length, 1);
  assert.equal((h.match(/>Not started</g) || []).length, 25);
  assert.doesNotMatch(h, /Coming soon|\d\/\d|quiz/i, 'old 4-question scores are not shown');
  const q = V.listHtml(V.createProgress(() => fakeStorage({ 'bl.learn.v1': JSON.stringify({ lessons: { moneyline: { done: true, quiz: { best: 2, total: 3 } }, props: { quiz: { best: 1, total: 3 } } } }) })));
  assert.match(q, /data-lesson-open="moneyline">[\s\S]*?<span class="chip lesson-status chip-look">Done · quiz 2\/3<\/span>/);
  assert.match(q, /data-lesson-open="props">[\s\S]*?<span class="chip lesson-status chip-wait">Quiz 1\/3<\/span>/);
  // Learning Center cards: lesson 1, lesson 6, lesson 7.
  assert.equal((h.match(/class="chip chip-video"><span aria-hidden="true">▶<\/span> video</g) || []).length, 9, 'video chip on the nine Betting 101 rows, not on Expected value, CLV, Regression, the line movement or the parlay lessons');
  assert.deepEqual([...h.matchAll(/data-lesson-link="([^"]+)"/g)].map((m) => m[1]), ['american-odds', 'implied-vig', 'bankroll']);
  assert.match(h, /data-go-tab="calculators" data-odds="150">Try the calculator/);
});

test('lesson screen: progress, explanation, example, rule, end buttons; video slot only when set', () => {
  const l2 = LESSONS[1];
  const h = V.lessonHtml(l2, { done: false });
  assert.match(h, /Lesson <span class="num">2<\/span> of <span class="num">26<\/span>/);
  assert.match(h, /<ul class="lesson-explain">(<li>[\s\S]*?<\/li>){4}<\/ul>/);
  assert.match(h, /Example — made-up prices/);
  assert.match(h, /Rule to remember<\/p><p class="lesson-rule-text">Favorite = more likely to win, not a better bet\.<\/p>/);
  assert.match(h, /data-lesson-done>Mark as done/);
  assert.match(h, /data-lesson-next="spreads-totals">Next lesson/);
  assert.match(h, /data-lesson-back>Back to Betting 101/);
  assert.doesNotMatch(h, /Try it/i, 'no exercise');
  // Optional quiz: after the rule and the video, before Mark as done.
  assert.ok(h.indexOf('lesson-video') < h.indexOf('id="lesson-quiz"') && h.indexOf('id="lesson-quiz"') < h.indexOf('id="lesson-end"'), 'quiz after the video, before the end');
  assert.match(h, /<section class="lesson-quiz" id="lesson-quiz" aria-labelledby="quiz-h">/);
  assert.doesNotMatch(V.lessonHtml(Object.assign({}, l2, { quiz: undefined }), { done: false }), /lesson-quiz/, 'no quiz box without questions');
  assert.match(h, /<div class="lesson-video"><p class="eyebrow lesson-video-label">Watch the 1-minute video<\/p><div class="lesson-video-box"><video controls playsinline preload="none" poster="videos\/lesson-2\.jpg" src="videos\/lesson-2\.mp4"/);
  ['lesson-explain', 'lesson-example', 'lesson-rule'].forEach((c) => assert.ok(h.indexOf('class="' + c) < h.indexOf('lesson-video'), 'video after ' + c));
  assert.ok(h.indexOf('lesson-video') < h.indexOf('lesson-end'), 'video before the end buttons');
  assert.doesNotMatch(V.lessonHtml(Object.assign({}, l2, { video: null }), { done: false }), /<video|lesson-video/, 'no video slot when video is null');
  // Expected value (lesson 10): EV calculator after the example, no video slot yet.
  const evh = V.lessonHtml(LESSONS[9], { done: false });
  assert.match(evh, /Lesson <span class="num">10<\/span> of <span class="num">26<\/span>/);
  assert.ok(evh.indexOf('lesson-example') < evh.indexOf('id="ev-tool"') && evh.indexOf('id="ev-tool"') < evh.indexOf('lesson-rule'), 'EV tool between example and rule');
  assert.doesNotMatch(evh, /<video|lesson-video/, 'no video for Expected value yet');
  assert.match(V.lessonHtml(LESSONS[8], { done: false }), /data-lesson-next="expected-value">Next lesson/, 'lesson 9 leads on to Expected value');
  // E9: Expected value → CLV → Regression to the mean, which is the last lesson.
  assert.match(evh, /data-lesson-next="closing-line-value">Next lesson/, 'lesson 10 leads on to CLV');
  const clvh = V.lessonHtml(LESSONS[10], { done: false });
  assert.match(clvh, /Lesson <span class="num">11<\/span> of <span class="num">26<\/span>/);
  assert.match(clvh, /data-lesson-next="regression-to-mean">Next lesson/, 'lesson 11 leads on to Regression');
  const regh = V.lessonHtml(LESSONS[11], { done: false });
  assert.match(regh, /Lesson <span class="num">12<\/span> of <span class="num">26<\/span>/);
  assert.match(regh, /data-lesson-next="line-movement">Next lesson/, 'E12: lesson 12 leads on to lesson 13');
  // E12: Regression → How lines move → Reading a line move.
  const lmh = V.lessonHtml(LESSONS[12], { done: false });
  assert.match(lmh, /Lesson <span class="num">13<\/span> of <span class="num">26<\/span>/);
  assert.match(lmh, /data-lesson-next="reading-line-moves">Next lesson/, 'lesson 13 leads on to lesson 14');
  const rlh = V.lessonHtml(LESSONS[13], { done: false });
  assert.match(rlh, /Lesson <span class="num">14<\/span> of <span class="num">26<\/span>/);
  assert.match(rlh, /data-lesson-next="parlay-chances">Next lesson/, 'E15: lesson 14 leads on to lesson 15');
  // E15: Reading a line move → Why parlays are hard → Same-game and correlated legs.
  const pch = V.lessonHtml(LESSONS[14], { done: false });
  assert.match(pch, /Lesson <span class="num">15<\/span> of <span class="num">26<\/span>/);
  assert.match(pch, /data-lesson-next="correlated-legs">Next lesson/, 'lesson 15 leads on to lesson 16');
  const clh = V.lessonHtml(LESSONS[15], { done: false });
  assert.match(clh, /Lesson <span class="num">16<\/span> of <span class="num">26<\/span>/);
  assert.match(clh, /data-lesson-next="prop-averages">Next lesson/, 'E14a: lesson 16 leads on to lesson 17');
  // E14a: Same-game and correlated legs → Averages and sample size → Usage and role.
  const pah = V.lessonHtml(LESSONS[16], { done: false });
  assert.match(pah, /Lesson <span class="num">17<\/span> of <span class="num">26<\/span>/);
  assert.match(pah, /data-lesson-next="usage-role">Next lesson/, 'lesson 17 leads on to lesson 18');
  const urh = V.lessonHtml(LESSONS[17], { done: false });
  assert.match(urh, /Lesson <span class="num">18<\/span> of <span class="num">26<\/span>/);
  assert.match(urh, /data-lesson-next="injuries-workload">Next lesson/, 'E14b: lesson 18 leads on to lesson 19');
  // E14b: Usage and role → Injuries and workload → Matchup and home/away.
  const iwh = V.lessonHtml(LESSONS[18], { done: false });
  assert.match(iwh, /Lesson <span class="num">19<\/span> of <span class="num">26<\/span>/);
  assert.match(iwh, /data-lesson-next="matchup-home-away">Next lesson/, 'lesson 19 leads on to lesson 20');
  const mhh = V.lessonHtml(LESSONS[19], { done: false });
  assert.match(mhh, /Lesson <span class="num">20<\/span> of <span class="num">26<\/span>/);
  assert.match(mhh, /data-lesson-next="testing-rules">Next lesson/, 'E17a: lesson 20 leads on to lesson 21');
  // E17a: Testing a betting rule → Reading a track record, which leads on to E18a.
  const trh = V.lessonHtml(LESSONS[20], { done: false });
  assert.match(trh, /Lesson <span class="num">21<\/span> of <span class="num">26<\/span>/);
  assert.match(trh, /data-lesson-next="reading-records">Next lesson/, 'lesson 21 leads on to lesson 22');
  const rrh = V.lessonHtml(LESSONS[21], { done: false });
  assert.match(rrh, /Lesson <span class="num">22<\/span> of <span class="num">26<\/span>/);
  assert.match(rrh, /data-lesson-next="own-estimate">Next lesson/, 'E18a: lesson 22 leads on to lesson 23');
  // E18a: Write your estimate first → Your number vs the price, which leads on to E18b.
  const oeh = V.lessonHtml(LESSONS[22], { done: false });
  assert.match(oeh, /Lesson <span class="num">23<\/span> of <span class="num">26<\/span>/);
  assert.match(oeh, /data-lesson-next="estimate-vs-price">Next lesson/, 'lesson 23 leads on to lesson 24');
  const evp = V.lessonHtml(LESSONS[23], { done: false });
  assert.match(evp, /Lesson <span class="num">24<\/span> of <span class="num">26<\/span>/);
  assert.match(evp, /data-lesson-next="change-your-mind">Next lesson/, 'E18b: lesson 24 leads on to lesson 25');
  // E18b: What would change your mind? → A range, not one number, which is the last lesson.
  const cym = V.lessonHtml(LESSONS[24], { done: false });
  assert.match(cym, /Lesson <span class="num">25<\/span> of <span class="num">26<\/span>/);
  assert.match(cym, /data-lesson-next="estimate-range">Next lesson/, 'lesson 25 leads on to lesson 26');
  const erh = V.lessonHtml(LESSONS[25], { done: false });
  assert.match(erh, /Lesson <span class="num">26<\/span> of <span class="num">26<\/span>/);
  assert.doesNotMatch(erh, /data-lesson-next|Next lesson/, 'lesson 26 is the last');
  [clvh, regh, lmh, rlh, clh, pah, urh, iwh, mhh, trh, rrh, oeh, cym, erh].forEach((x) => assert.doesNotMatch(x, /<video|lesson-video|ev-tool|Try it/i, 'no video, tool or exercise'));
  // E18c: lesson 24's only extra is the "Try it: estimate first" card.
  assert.doesNotMatch(evp, /<video|lesson-video|id="ev-tool"|id="ladder-tool"/i);
  assert.match(evp, /class="card ev-tool" id="est-tool"/);
  // E15b: lesson 15's only extra is the "Add a leg" card (no video, no EV calculator).
  assert.doesNotMatch(pch, /<video|lesson-video|id="ev-tool"/i);
  assert.match(pch, /id="ladder-tool"[^>]*>|class="card ev-tool" id="ladder-tool"/);
  assert.equal(LESSONS[LESSONS.length - 1].id, 'estimate-range');
  const last = V.endHtml(LESSONS[LESSONS.length - 1], { done: true, saved: true });
  assert.doesNotMatch(last, /Next lesson|Mark as done/);
  assert.match(last, /Done\.<\/b> Saved on this device/);
  assert.match(V.endHtml(L1, { done: true, saved: false }), /lasts until you close the page/);
});

// ---- Browser ----
let server;
test.before(async () => { server = await startServer(); });
test.after(async () => { if (server) await server.close(); });

// served = true: load from the local test server (tests that reload); otherwise file://, the way Nebula opens it.
async function setup(browser, init, served) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const allowed = served ? (u) => server.isOwn(u) : (u) => u.startsWith('file:');
  await context.route('**/*', (r) => (allowed(r.request().url()) ? r.continue() : r.abort()));
  await context.addInitScript(init);
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(served ? server.urlFor(FILE_URL) : FILE_URL);
  return { context, page, errors };
}

test('browser (served on 127.0.0.1): Start here lists twenty-six lessons; Mark as done and Next lesson save Done; survives reload', { skip }, async () => {
  const browser = await playwright.chromium.launch();
  try {
    const { page, errors } = await setup(browser, () => {
      try {
        localStorage.setItem('bl-age-ok', 'yes');
        if (!sessionStorage.getItem('seeded')) { // an old save from the quiz version, only on first load
          localStorage.setItem('bl.learn.v1', JSON.stringify({ lessons: { props: { done: true, best: 3, total: 4 } } }));
          sessionStorage.setItem('seeded', '1');
        }
      } catch (e) { /* none */ }
    }, true);
    const segs = await page.$$eval('.seg-row[aria-label="Learn"] .seg:not([hidden])', (els) => els.map((e) => e.textContent));
    assert.equal(segs[0], 'Start here');
    await page.click('.seg[data-tab="start"]');
    assert.match(await page.textContent('#intro-start-list'), /optional 3-question quiz/);
    assert.doesNotMatch(await page.textContent('#intro-start-list'), /No quizzes/);
    assert.equal(await page.locator('.lesson-row[data-lesson-open]').count(), 26);
    assert.equal(await page.locator('.is-soon').count(), 0);
    assert.match(await page.locator('[data-lesson-open="props"]').innerText(), /Done$/, 'old quiz save migrated');
    const row = page.locator('[data-lesson-open="american-odds"]');
    assert.match(await row.innerText(), /Reading American odds[\s\S]*2\s*min[\s\S]*Not started/);
    assert.ok((await row.boundingBox()).height >= 44);
    await row.click();
    assert.match(await page.textContent('.lesson-progress'), /Lesson 1 of 26/);
    assert.ok(await page.locator('.lesson-explain .term[data-term="minus-odds"]').isVisible(), 'glossary words underlined');
    assert.equal(await page.$eval('.lesson-explain li', (e) => getComputedStyle(e, '::marker').color), 'rgb(163, 255, 18)', 'lime bullets');
    assert.equal(await page.$eval('.lesson-rule', (e) => getComputedStyle(e).borderTopColor), 'rgb(163, 255, 18)', 'lime-bordered rule');
    // The video comes after the written lesson, with its poster, fitting the phone; a failed load hides the box.
    const vid = page.locator('.lesson-video video');
    assert.equal(await vid.getAttribute('poster'), 'videos/lesson-1.jpg');
    assert.equal(await vid.getAttribute('preload'), 'none');
    assert.ok(await page.$eval('.lesson-rule', (r) => !!(r.compareDocumentPosition(document.querySelector('.lesson-video')) & Node.DOCUMENT_POSITION_FOLLOWING)), 'video after the rule box');
    assert.equal(await page.$eval('.lesson-video-label', (e) => getComputedStyle(e).color), 'rgb(163, 255, 18)', 'lime label');
    const vb = await page.locator('.lesson-video-box').boundingBox();
    assert.ok(vb.width <= 390 && vb.height <= 844 * 0.7 + 1 && Math.abs(vb.width / vb.height - 9 / 16) < 0.02, '9:16, fits the phone: ' + JSON.stringify(vb));
    assert.ok(await page.locator('.lesson-video').isVisible());
    await page.$eval('.lesson-video video', (v) => { v.preload = 'auto'; v.src = 'videos/no-such-file.mp4'; v.load(); });
    await page.locator('.lesson-video').waitFor({ state: 'hidden' });
    await page.click('[data-lesson-done]');
    assert.match(await page.textContent('#lesson-end'), /Done\.[\s\S]*Saved on this device/);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= 390), 'fits 390 wide');
    assert.ok(await page.locator('.rg-footer').innerText().then((t) => /1-800-GAMBLER/.test(t)), 'footer stays');
    await page.click('[data-lesson-next="moneyline"]');
    assert.match(await page.textContent('.lesson-progress'), /Lesson 2 of 26/);
    await page.click('[data-lesson-next="spreads-totals"]'); // reaching Next marks lesson 2 done
    await page.click('#lesson-end [data-lesson-back]');
    assert.match(await page.locator('[data-lesson-open="american-odds"]').innerText(), /Done$/);
    assert.match(await page.locator('[data-lesson-open="moneyline"]').innerText(), /Done$/);
    assert.match(await page.locator('[data-lesson-open="spreads-totals"]').innerText(), /Not started$/);
    assert.match(await page.evaluate(() => localStorage.getItem('bl.learn.v1')), /"moneyline":\{"done":true\}/, 'saved before reload');
    await page.reload();
    await page.click('.seg[data-tab="start"]');
    assert.match(await page.locator('[data-lesson-open="moneyline"]').innerText(), /Done$/, 'kept after reload');
    // Learning Center cards: lesson 6 and lesson 7.
    await page.click('.hero-card [data-lesson-link="implied-vig"]');
    assert.match(await page.textContent('.lesson-progress'), /Lesson 6 of 26/);
    await page.click('.lesson-back');
    await page.click('.hero-card [data-lesson-link="bankroll"]');
    assert.match(await page.textContent('.lesson-progress'), /Lesson 7 of 26/);
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});

test('browser: with storage blocked the lessons still work and nothing crashes', { skip }, async () => {
  const browser = await playwright.chromium.launch();
  try {
    const { page, errors } = await setup(browser, () => { Object.defineProperty(window, 'localStorage', { get() { throw new Error('blocked'); } }); });
    await page.click('#age-yes');
    await page.click('.seg[data-tab="start"]');
    await page.click('[data-lesson-open="american-odds"]');
    await page.click('[data-lesson-done]');
    assert.match(await page.textContent('#lesson-end'), /lasts until you close the page/);
    await page.click('#lesson-end [data-lesson-back]');
    assert.match(await page.locator('[data-lesson-open="american-odds"]').innerText(), /Done$/, 'kept in memory for this visit');
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});

test('browser (served on 127.0.0.1): Quick quiz is optional; answer by keyboard, see right/wrong + why, score 2 of 3, best kept after reload', { skip }, async () => {
  const browser = await playwright.chromium.launch();
  try {
    const { page, errors } = await setup(browser, () => { try { localStorage.setItem('bl-age-ok', 'yes'); } catch (e) { /* none */ } }, true);
    const quiz = L1.quiz;
    await page.click('.seg[data-tab="start"]');
    // Mark as done works without touching the quiz (lesson 2), and stays below the quiz.
    await page.click('[data-lesson-open="moneyline"]');
    assert.ok(await page.$eval('#lesson-quiz', (q) => !!(q.compareDocumentPosition(document.querySelector('[data-lesson-done]')) & Node.DOCUMENT_POSITION_FOLLOWING)), 'Mark as done after the quiz');
    await page.click('[data-lesson-done]');
    assert.match(await page.textContent('#lesson-end'), /Done\.[\s\S]*Saved on this device/);
    await page.click('#lesson-end [data-lesson-back]');
    assert.match(await page.locator('[data-lesson-open="moneyline"]').innerText(), /Done$/);

    await page.click('[data-lesson-open="american-odds"]');
    assert.match(await page.textContent('#lesson-quiz'), /Quick quiz \(optional\)[\s\S]*Question 1 of 3/);
    assert.ok(await page.$eval('.lesson-video', (v) => !!(v.compareDocumentPosition(document.querySelector('#lesson-quiz')) & Node.DOCUMENT_POSITION_FOLLOWING)), 'quiz after the video');
    for (const b of await page.locator('.quiz-choice').all()) assert.ok((await b.boundingBox()).height >= 44, '44px choices');
    assert.equal(await page.getAttribute('#quiz-feedback', 'aria-live'), 'polite');
    // Question 1: wrong, chosen with the keyboard.
    const wrong = (quiz[0].answer + 1) % 3;
    await page.focus('[data-quiz-pick="' + wrong + '"]');
    await page.keyboard.press('Enter');
    assert.match(await page.textContent('#quiz-feedback'), /Not quite\. The answer is:/);
    assert.ok((await page.textContent('#quiz-feedback')).includes(quiz[0].why.replace(/\s+/g, ' ').trim()), 'shows the why');
    assert.ok(await page.locator('.quiz-feedback .learn').isVisible(), 'why in a learning box');
    assert.equal(await page.locator('.quiz-choice:disabled').count(), 3, 'one answer per question');
    assert.equal(await page.evaluate(() => document.activeElement.getAttribute('data-quiz-next') !== null), true, 'focus on Next question');
    await page.keyboard.press('Enter');
    assert.match(await page.textContent('#lesson-quiz'), /Question 2 of 3/);
    assert.equal(await page.evaluate(() => document.activeElement.getAttribute('data-quiz-pick')), '0', 'focus on the first choice');
    // Questions 2 and 3: right.
    await page.click('[data-quiz-pick="' + quiz[1].answer + '"]');
    assert.match(await page.textContent('#quiz-feedback'), /Right\./);
    await page.click('[data-quiz-next]');
    await page.click('[data-quiz-pick="' + quiz[2].answer + '"]');
    assert.match(await page.textContent('#quiz-feedback'), /Right\.[\s\S]*See my score/);
    await page.click('[data-quiz-next]');
    assert.match(await page.textContent('#quiz-score'), /You got 2 of 3\./);
    assert.equal(await page.evaluate(() => document.activeElement.id), 'quiz-score');
    assert.match(await page.textContent('#lesson-quiz'), /Your best: 2 of 3[\s\S]*Best score saved on this device[\s\S]*Try again/);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= 390), 'fits 390 wide');
    assert.ok(await page.locator('[data-lesson-done]').isVisible(), 'finishing the quiz does not mark the lesson done');
    // Try again starts over; a lower score keeps the best.
    await page.click('[data-quiz-again]');
    assert.match(await page.textContent('#lesson-quiz'), /Question 1 of 3/);
    for (let i = 0; i < 3; i++) { await page.click('[data-quiz-pick="' + ((quiz[i].answer + 1) % 3) + '"]'); await page.click('[data-quiz-next]'); }
    assert.match(await page.textContent('#lesson-quiz'), /You got 0 of 3\.[\s\S]*/);
    assert.match(await page.textContent('.quiz-note'), /Your best: 2 of 3/);
    assert.deepEqual(JSON.parse(await page.evaluate(() => localStorage.getItem('bl.learn.v1'))).lessons['american-odds'], { quiz: { best: 2, total: 3 } });
    await page.reload();
    await page.click('.seg[data-tab="start"]');
    assert.match(await page.locator('[data-lesson-open="american-odds"]').innerText(), /Quiz 2\/3$/, 'best kept after reload');
    await page.click('[data-lesson-open="american-odds"]');
    await page.click('[data-lesson-done]');
    await page.click('#lesson-end [data-lesson-back]');
    assert.match(await page.locator('[data-lesson-open="american-odds"]').innerText(), /Done · quiz 2\/3$/);
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});

test('browser: Quick quiz with storage blocked still scores and nothing crashes', { skip }, async () => {
  const browser = await playwright.chromium.launch();
  try {
    const { page, errors } = await setup(browser, () => { Object.defineProperty(window, 'localStorage', { get() { throw new Error('blocked'); } }); });
    await page.click('#age-yes');
    await page.click('.seg[data-tab="start"]');
    await page.click('[data-lesson-open="american-odds"]');
    for (const q of L1.quiz) { await page.click('[data-quiz-pick="' + q.answer + '"]'); await page.click('[data-quiz-next]'); }
    assert.match(await page.textContent('#lesson-quiz'), /You got 3 of 3\.[\s\S]*isn't saving/);
    await page.click('#lesson-end [data-lesson-back]');
    assert.match(await page.locator('[data-lesson-open="american-odds"]').innerText(), /Quiz 3\/3$/, 'kept in memory for this visit');
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});

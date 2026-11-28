// Learn > Start here: the Betting 101 list and the one lesson screen every lesson uses (spec E1).
// Lesson content is plain data in lessons.js; this file scores, saves and draws it.
// Progress is per device in localStorage under 'bl.learn.v1', always inside try/catch:
// if the browser blocks storage, progress is kept in memory for this visit and nothing breaks.
// Education only: progress counts finished quizzes, never bets, stakes or wins.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./render.js'), require('./glossary.js'), require('./lessons.js'));
  else { root.BL = root.BL || {}; root.BL.lessonView = factory(root.BL.render, root.BL.glossary, root.BL.lessons); }
})(this, function (render, glossary, content) {
  'use strict';
  var esc = render.esc;
  var KEY = 'bl.learn.v1';
  var KINDS = ['odds-input']; // exercise kinds this screen can draw ('pick-one' and 'slider' come with the lessons that need them)

  // ---- Pure helpers (unit tested) ----

  // Text with [[key|words]] glossary marks -> safe HTML. Odds, $ and % get the number font.
  var NUM = /([+−]\d[\d,]*(?:\.\d+)?|\$\d[\d,]*(?:\.\d+)?|\d+(?:\.\d+)?%)/g;
  function inline(text) {
    var out = '', re = /\[\[([a-z0-9-]+)(?:\|([^\]]+))?\]\]/g, last = 0, m;
    function plain(s) { return esc(s).replace(NUM, '<span class="num">$1</span>'); }
    while ((m = re.exec(text))) {
      out += plain(text.slice(last, m.index));
      out += render.term(m[1], m[2] || termName(m[1]));
      last = re.lastIndex;
    }
    return out + plain(text.slice(last));
  }
  function termName(key) {
    var t = glossary.TERMS[key];
    return t ? t.term.replace(/\s*\(.*\)$/, '') : key;
  }
  // Every [[key]] used in a lesson (tests check each one is in the glossary).
  function termsIn(lesson) {
    var keys = [], re = /\[\[([a-z0-9-]+)/g, m;
    var s = JSON.stringify(lesson);
    while ((m = re.exec(s))) keys.push(m[1]);
    return keys;
  }

  // Problems with a lesson's data, as plain sentences. [] = ready to show.
  function checkLesson(l) {
    var e = [];
    if (!l || typeof l.id !== 'string' || !l.id) return ['missing id'];
    if (!l.title) e.push(l.id + ': missing title');
    if (!(l.minutes > 0)) e.push(l.id + ': minutes must be a number');
    if (!Array.isArray(l.explain) || !l.explain.length) e.push(l.id + ': explain needs paragraphs');
    if (!l.example || !l.example.title || !Array.isArray(l.example.lines) || !l.example.lines.length) e.push(l.id + ': example needs a title and lines');
    exercises(l).forEach(function (x, i) {
      if (KINDS.indexOf(x.kind) < 0) e.push(l.id + ': exercise ' + (i + 1) + ' kind "' + x.kind + '" is not supported yet');
      if (!x.prompt || typeof x.answer !== 'number' || !x.explainRight || !x.explainWrong) e.push(l.id + ': exercise ' + (i + 1) + ' needs prompt, answer, explainRight, explainWrong');
    });
    if (!exercises(l).length) e.push(l.id + ': needs an exercise');
    if (!Array.isArray(l.quiz) || l.quiz.length < 3 || l.quiz.length > 5) e.push(l.id + ': quiz needs 3 to 5 questions');
    (l.quiz || []).forEach(function (q, i) {
      if (!q.q || !q.why) e.push(l.id + ': question ' + (i + 1) + ' needs q and why');
      if (!Array.isArray(q.choices) || q.choices.length < 3 || q.choices.length > 4) e.push(l.id + ': question ' + (i + 1) + ' needs 3 or 4 choices');
      else if (!(q.answer >= 0 && q.answer < q.choices.length && q.answer === Math.floor(q.answer))) e.push(l.id + ': question ' + (i + 1) + ' answer is not one of the choices');
    });
    return e;
  }
  // A lesson's exercise may be one item or a short list; always handled as a list.
  function exercises(l) { return !l.exercise ? [] : Array.isArray(l.exercise) ? l.exercise : [l.exercise]; }

  // How many quiz answers were right. picks = the chosen index for each question.
  function scoreQuiz(quiz, picks) {
    return quiz.reduce(function (n, q, i) { return n + (picks[i] === q.answer ? 1 : 0); }, 0);
  }

  // A typed dollar amount ("80", "$80", "80.00", "1,000") is right if it matches to the cent. null = not a number.
  function checkAmount(text, answer) {
    var s = String(text == null ? '' : text).replace(/[$,\s]/g, '');
    if (!/^\d+(\.\d+)?$/.test(s)) return null;
    return Math.abs(Number(s) - answer) < 0.005;
  }

  // Saves a finished quiz: Done, plus the best score so far. Returns a new progress object (other keys kept for later features).
  function recordResult(progress, id, score, total) {
    var p = JSON.parse(JSON.stringify(progress && typeof progress === 'object' ? progress : {}));
    if (!p.lessons || typeof p.lessons !== 'object') p.lessons = {};
    var prev = p.lessons[id];
    p.lessons[id] = { done: true, best: prev && prev.best > score ? prev.best : score, total: total };
    return p;
  }

  function statusText(entry) {
    return entry && entry.done ? 'Done · ' + entry.best + '/' + entry.total : 'Not started';
  }

  // Progress for this device. getStorage returns localStorage (or throws when the browser blocks it).
  function createProgress(getStorage) {
    var mem = { lessons: {} }, saved = false;
    try {
      var raw = getStorage().getItem(KEY);
      var p = raw ? JSON.parse(raw) : null;
      if (p && typeof p === 'object' && p.lessons && typeof p.lessons === 'object') mem = p;
    } catch (e) { /* blocked or broken: start fresh, in memory */ }
    return {
      get: function (id) { return mem.lessons[id] || null; },
      // Returns true when it was saved on the device, false when it only lasts for this visit.
      finish: function (id, score, total) {
        mem = recordResult(mem, id, score, total);
        try { getStorage().setItem(KEY, JSON.stringify(mem)); saved = true; } catch (e) { saved = false; }
        return saved;
      }
    };
  }

  // ---- HTML ----
  function total() { return content.LESSONS.length + content.COMING_SOON.length; }

  // "Understand the odds": three cards and a calculator example above the lesson list (Nebula 2026-11-28 brand v1 mockup).
  // Each card links to lesson 1 ([data-lesson-link]) or the Calculators tab ([data-go-tab], handled in ui.js).
  var HERO_CARDS = [
    { title: 'Read the odds', lines: ['Know what positive and negative odds mean.', 'See how odds show potential profit and risk.', 'Build confidence reading common odds formats.'],
      link: '<button type="button" class="link-btn" data-lesson-link="american-odds">Lesson 1: Reading American odds</button>' },
    { title: 'Find implied probability', lines: ['Turn American odds into a probability.', 'See the real chance of an outcome in percent form.', 'Use probability to compare prices.'],
      link: '<button type="button" class="link-btn" data-go-tab="calculators">Open Calculators</button>' },
    { title: 'Understand risk', lines: ['Know how much to risk on a practice bet.', 'See how risk and reward work together.', 'Make more consistent, long-term decisions.'],
      link: '<button type="button" class="link-btn" data-go-tab="calculators">Open Calculators</button>' }
  ];
  function heroHtml() {
    var h = '<div class="odds-hero"><h3 class="hero-title">Understand the odds</h3><p class="hero-sub">Learn how odds, probability, and risk work.</p><ul class="hero-cards">';
    HERO_CARDS.forEach(function (c) {
      h += '<li class="hero-card"><h4>' + esc(c.title) + '</h4><ul>' + c.lines.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>' + c.link + '</li>';
    });
    h += '</ul><div class="calc-ex"><p class="eyebrow">Calculator example</p>' +
      '<p class="calc-ex-row"><span class="calc-ex-odds">+150</span><span class="calc-ex-arrow" aria-hidden="true">→</span>' +
      '<span class="visually-hidden">means</span><span class="calc-ex-pct"><b>40%</b> implied probability</span></p>' +
      '<p class="calc-ex-text">At <span class="num">+150</span>, you\'d need to win <span class="num">40%</span> of the time to ' + render.term('break-even', 'break even') + '.</p>' +
      '<button type="button" class="btn btn-primary" data-go-tab="calculators" data-odds="150">Try the calculator</button></div></div>';
    return h;
  }

  function listHtml(progress) {
    var done = content.LESSONS.filter(function (l) { return progress.get(l.id) && progress.get(l.id).done; }).length;
    var h = heroHtml() + '<div class="course-head"><h3 class="course-title">Betting 101</h3>' +
      '<p class="small">Short lessons for total beginners, in order. Done so far: <span class="num">' + done + '</span> of <span class="num">' + content.LESSONS.length + '</span> (more coming soon).</p></div>';
    h += '<ol class="lesson-list">';
    content.LESSONS.forEach(function (l, i) {
      var st = progress.get(l.id);
      h += '<li><button type="button" class="lesson-row" data-lesson-open="' + esc(l.id) + '">' +
        '<span class="lesson-n num">' + (i + 1) + '</span><span class="lesson-main"><b>' + esc(l.title) + '</b>' +
        '<span class="small"><span class="num">' + l.minutes + '</span> min</span></span>' +
        '<span class="chip lesson-status ' + (st && st.done ? 'chip-look' : 'chip-wait') + '">' + esc(statusText(st)) + '</span></button></li>';
    });
    content.COMING_SOON.forEach(function (t, i) {
      h += '<li><div class="lesson-row is-soon"><span class="lesson-n num">' + (content.LESSONS.length + i + 1) + '</span>' +
        '<span class="lesson-main"><b>' + esc(t) + '</b></span><span class="chip chip-wait lesson-status">Coming soon</span></div></li>';
    });
    return h + '</ol><p class="small muted">Learning only. No lesson tells you what to bet.</p>';
  }

  function lessonHtml(l, s) {
    var i = content.LESSONS.indexOf(l), n = total();
    var h = '<button type="button" class="btn btn-ghost lesson-back" data-lesson-back>Back to Betting 101</button>';
    h += '<div class="lesson-progress"><p class="small" id="lp-label">Lesson <span class="num">' + (i + 1) + '</span> of <span class="num">' + n + '</span></p>' +
      '<div class="bar" role="progressbar" aria-labelledby="lp-label" aria-valuemin="0" aria-valuemax="' + n + '" aria-valuenow="' + (i + 1) + '">' +
      '<span style="width:' + Math.round((i + 1) / n * 100) + '%"></span></div></div>';
    h += '<h3 class="lesson-title" id="lesson-title" tabindex="-1">' + esc(l.title) + '</h3>';
    h += render.learnBox(l.explain.map(function (p) { return '<p>' + inline(p) + '</p>'; }).join(''), 'Learning moment', 'lesson-explain');
    h += '<div class="card lesson-example"><p class="eyebrow">Example — made-up prices</p><p class="lesson-ex-title"><b>' + esc(l.example.title) + '</b></p>' +
      '<ul class="lesson-lines">' + l.example.lines.map(function (x) { return '<li>' + inline(x) + '</li>'; }).join('') + '</ul></div>';
    h += '<div class="card lesson-try"><p class="eyebrow">Try it</p>';
    exercises(l).forEach(function (x, k) {
      h += '<form class="ex-form" data-ex="' + k + '" novalidate><label for="ex-' + k + '">' + inline(x.prompt) + '</label>' +
        '<div class="ask-row"><input id="ex-' + k + '" class="num" type="text" inputmode="decimal" autocomplete="off" placeholder="$">' +
        '<button type="submit" class="btn btn-primary">Check</button></div><div class="ex-msg" id="ex-msg-' + k + '" aria-live="polite"></div></form>';
    });
    h += '</div><div class="card lesson-quiz" id="lesson-quiz">' + quizHtml(l, s) + '</div>';
    return h;
  }

  // The quiz box: one question at a time, then the score.
  function quizHtml(l, s) {
    var q = l.quiz, h = '<p class="eyebrow">Quiz</p>';
    if (s.finished) {
      var score = scoreQuiz(q, s.picks), next = content.LESSONS[content.LESSONS.indexOf(l) + 1];
      h += '<p class="quiz-score" id="quiz-score" tabindex="-1">You got <b><span class="num">' + score + '</span> of <span class="num">' + q.length + '</span></b> right.</p>';
      h += '<p class="small">' + (s.saved ? 'Your best score is saved on this device.' : 'Your browser isn\'t saving, so this score lasts until you close the page.') + '</p>';
      h += '<div class="lesson-actions">' + (next ? '<button type="button" class="btn btn-primary" data-lesson-open="' + esc(next.id) + '">Next lesson</button>' : '') +
        '<button type="button" class="btn btn-secondary" data-lesson-back>Back to Betting 101</button></div>';
      if (!next) h += '<p class="small muted">The next lesson is coming soon.</p>';
      return h;
    }
    var qi = s.qi, item = q[qi], picked = s.picks[qi], answered = picked !== undefined;
    h += '<p class="small">Question <span class="num">' + (qi + 1) + '</span> of <span class="num">' + q.length + '</span></p>';
    h += '<p class="quiz-q" id="quiz-q" tabindex="-1">' + inline(item.q) + '</p><div class="quiz-choices" role="group" aria-labelledby="quiz-q">';
    item.choices.forEach(function (c, k) {
      var cls = answered ? (k === item.answer ? ' is-right' : k === picked ? ' is-wrong' : '') : '';
      h += '<button type="button" class="quiz-choice' + cls + '" data-choice="' + k + '"' + (answered ? ' disabled' : '') + '>' + inline(c) +
        (answered && k === item.answer ? ' <span class="visually-hidden">(correct answer)</span>' : '') + '</button>';
    });
    h += '</div><div class="quiz-msg" aria-live="polite">';
    if (answered) {
      h += render.learnBox('<p><b>' + (picked === item.answer ? 'Right.' : 'Not quite.') + '</b> ' + inline(item.why) + '</p>', 'What this means', 'quiz-why') +
        '<button type="button" class="btn btn-primary" data-quiz-next>' + (qi + 1 < q.length ? 'Next question' : 'See my score') + '</button>';
    }
    return h + '</div>';
  }

  // ---- DOM ----
  function start(doc, getStorage) {
    var body = doc.getElementById('start-body');
    if (!body) return null;
    var progress = createProgress(getStorage || function () { return window.localStorage; });
    var s = null; // the open lesson: { id, qi, picks[], finished, saved }
    function lessonById(id) { return content.LESSONS.filter(function (l) { return l.id === id; })[0]; }
    function showList(focusId) {
      s = null;
      body.innerHTML = listHtml(progress);
      var row = focusId && body.querySelector('[data-lesson-open="' + focusId + '"]');
      if (row) row.focus();
    }
    function open(id) {
      var l = lessonById(id);
      if (!l) return;
      s = { id: id, qi: 0, picks: [], finished: false, saved: false };
      body.innerHTML = lessonHtml(l, s);
      var t = doc.getElementById('lesson-title');
      if (t) { t.focus(); t.scrollIntoView({ block: 'start' }); }
    }
    function drawQuiz(focusSel) {
      var box = doc.getElementById('lesson-quiz');
      box.innerHTML = quizHtml(lessonById(s.id), s);
      var f = focusSel && box.querySelector(focusSel);
      if (f) f.focus();
    }
    doc.addEventListener('click', function (e) {
      var t = e.target.closest('[data-lesson-open], [data-lesson-link], [data-lesson-back], [data-choice], [data-quiz-next]');
      if (!t || !body.contains(t)) return;
      if (t.hasAttribute('data-lesson-open')) return open(t.getAttribute('data-lesson-open'));
      if (t.hasAttribute('data-lesson-link')) return open(t.getAttribute('data-lesson-link')); // the "Read the odds" card
      if (t.hasAttribute('data-lesson-back')) return showList(s && s.id);
      if (!s) return;
      var l = lessonById(s.id);
      if (t.hasAttribute('data-choice')) {
        if (s.picks[s.qi] !== undefined) return;
        s.picks[s.qi] = Number(t.getAttribute('data-choice'));
        return drawQuiz('[data-quiz-next]');
      }
      if (t.hasAttribute('data-quiz-next')) {
        if (s.qi + 1 < l.quiz.length) { s.qi += 1; return drawQuiz('#quiz-q'); }
        s.finished = true;
        s.saved = progress.finish(l.id, scoreQuiz(l.quiz, s.picks), l.quiz.length);
        return drawQuiz('#quiz-score');
      }
    });
    doc.addEventListener('submit', function (e) {
      var f = e.target;
      if (!f.matches || !f.matches('.ex-form') || !s) return;
      e.preventDefault();
      var k = Number(f.getAttribute('data-ex')), x = exercises(lessonById(s.id))[k];
      var ok = checkAmount(f.querySelector('input').value, x.answer), msg = f.querySelector('.ex-msg');
      msg.innerHTML = ok === null ? '<p class="import-msg error">Type a dollar amount, like 75 or 12.50.</p>'
        : render.learnBox('<p>' + inline(ok ? x.explainRight : x.explainWrong) + '</p>', 'What this means', ok ? 'ex-right' : 'ex-wrong');
    });
    showList();
    return { open: open, showList: showList };
  }

  return { KEY: KEY, KINDS: KINDS, inline: inline, termsIn: termsIn, checkLesson: checkLesson, exercises: exercises, scoreQuiz: scoreQuiz, checkAmount: checkAmount,
    recordResult: recordResult, statusText: statusText, createProgress: createProgress, listHtml: listHtml, lessonHtml: lessonHtml, quizHtml: quizHtml, start: start };
});

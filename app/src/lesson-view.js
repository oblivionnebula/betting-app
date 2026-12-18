// Learn > Start here: the Betting 101 list and the one lesson screen every lesson uses (spec E1).
// Lesson content is plain data in lessons.js; this file checks, saves and draws it.
// Progress is per device in localStorage under 'bl.learn.v1', always inside try/catch:
// if the browser blocks storage, progress is kept in memory for this visit and nothing breaks.
// Education only: progress is just Done / Not started per lesson (plus the optional quiz's best score), never bets, stakes or wins.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./render.js'), require('./glossary.js'), require('./lessons.js'), require('./ev.js'), require('./parlay.js'));
  else { root.BL = root.BL || {}; root.BL.lessonView = factory(root.BL.render, root.BL.glossary, root.BL.lessons, root.BL.ev, root.BL.parlay); }
})(this, function (render, glossary, content, ev, parlay) {
  'use strict';
  var esc = render.esc;
  var KEY = 'bl.learn.v1';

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
  // Shape (Nebula 2026-11-28): id, title, minutes, explain[], example{title, lines[], label?}, rule, video,
  // and an optional short quiz: quiz[ { q, choices[3], answer (index), why } ], 2–3 questions. "Done" never needs the quiz.
  function checkLesson(l) {
    var e = [];
    if (!l || typeof l.id !== 'string' || !l.id) return ['missing id'];
    if (!l.title) e.push(l.id + ': missing title');
    if (!(l.minutes > 0)) e.push(l.id + ': minutes must be a number');
    if (!Array.isArray(l.explain) || !l.explain.length) e.push(l.id + ': explain needs paragraphs');
    if (!l.example || !l.example.title || !Array.isArray(l.example.lines) || !l.example.lines.length) e.push(l.id + ': example needs a title and lines');
    if (typeof l.rule !== 'string' || !l.rule) e.push(l.id + ': needs a one-line rule');
    if (l.video != null && !videoOf(l)) e.push(l.id + ': video needs a src (or null)');
    if (l.tool != null && l.tool !== 'ev' && l.tool !== 'parlay-ladder' && l.tool !== 'estimate-first') e.push(l.id + ': unknown tool ' + l.tool);
    if (l.quiz != null) {
      if (!Array.isArray(l.quiz) || l.quiz.length < 2 || l.quiz.length > 3) e.push(l.id + ': quiz needs 2 or 3 questions');
      else l.quiz.forEach(function (q, i) {
        var n = l.id + ': quiz question ' + (i + 1);
        if (!q || typeof q.q !== 'string' || !q.q) return e.push(n + ' needs a question');
        if (!Array.isArray(q.choices) || q.choices.length !== 3 || q.choices.some(function (c) { return typeof c !== 'string' || !c; })) e.push(n + ' needs 3 choices');
        if (!(Number.isInteger(q.answer) && q.answer >= 0 && q.answer < 3)) e.push(n + ': answer must be 0, 1 or 2');
        if (typeof q.why !== 'string' || !q.why) e.push(n + ' needs a why');
      });
    }
    return e;
  }

  // How many answers are right. answers[i] = the chosen index for question i.
  function quizScore(quiz, answers) {
    return (quiz || []).filter(function (q, i) { return answers && answers[i] === q.answer; }).length;
  }

  // A lesson's video as { src, poster }, or null when there isn't one. `video` may be a src string or { src, poster }.
  function videoOf(l) {
    var v = l && l.video;
    if (typeof v === 'string' && v) return { src: v, poster: '' };
    if (v && typeof v === 'object' && typeof v.src === 'string' && v.src) return { src: v.src, poster: typeof v.poster === 'string' ? v.poster : '' };
    return null;
  }

  function copy(progress) { return normalize(JSON.parse(JSON.stringify(progress && typeof progress === 'object' ? progress : {}))); }

  // Marks a lesson Done. Returns a new progress object (other keys, e.g. Mythbusters answers, kept). A quiz best stays.
  function recordDone(progress, id) {
    var p = copy(progress);
    p.lessons[id] = Object.assign({}, p.lessons[id], { done: true });
    return p;
  }

  // Saves a finished quiz; keeps the best score. Returns a new progress object. Done is not changed.
  function recordQuiz(progress, id, score, total) {
    var p = copy(progress), e = Object.assign({}, p.lessons[id]), old = e.quiz;
    if (!old || score > old.best || old.total !== total) e.quiz = { best: score, total: total };
    p.lessons[id] = e;
    return p;
  }

  function validQuiz(q) {
    return q && typeof q === 'object' && Number.isInteger(q.total) && q.total > 0 && Number.isInteger(q.best) && q.best >= 0 && q.best <= q.total;
  }

  // Each lesson entry is { done: true } and/or { quiz: { best, total } }. Older saves (from the first quiz design)
  // stored { done, best, total } for 4-question quizzes that no longer exist: keep their Done, drop those scores.
  // Keys outside `lessons` are left alone.
  function normalize(p) {
    var out = p && typeof p === 'object' && !Array.isArray(p) ? p : {}, old = out.lessons, lessons = {};
    if (old && typeof old === 'object') Object.keys(old).forEach(function (id) {
      var o = old[id], e = {};
      if (!o || typeof o !== 'object') return;
      if (o.done) e.done = true;
      if (validQuiz(o.quiz)) e.quiz = { best: o.quiz.best, total: o.quiz.total };
      if (e.done || e.quiz) lessons[id] = e;
    });
    out.lessons = lessons;
    return out;
  }

  // List row status: "Done", "Not started", plus "quiz 2/3" when the quiz has a best score.
  function statusText(entry) {
    var done = !!(entry && entry.done), q = entry && entry.quiz;
    if (!q) return done ? 'Done' : 'Not started';
    return (done ? 'Done · quiz ' : 'Quiz ') + q.best + '/' + q.total;
  }

  // Progress for this device. getStorage returns localStorage (or throws when the browser blocks it).
  function createProgress(getStorage) {
    var mem = { lessons: {} };
    try {
      var raw = getStorage().getItem(KEY);
      var p = raw ? JSON.parse(raw) : null;
      if (p && typeof p === 'object' && p.lessons && typeof p.lessons === 'object') mem = normalize(p);
    } catch (e) { /* blocked or broken: start fresh, in memory */ }
    return {
      get: function (id) { return mem.lessons[id] || null; },
      // Returns true when it was saved on the device, false when it only lasts for this visit.
      markDone: function (id) { mem = recordDone(mem, id); return save(); },
      // Same return value as markDone.
      saveQuiz: function (id, score, total) { mem = recordQuiz(mem, id, score, total); return save(); }
    };
    // Re-reads the saved object first so keys written by other screens (e.g. Mythbusters) aren't lost.
    function save() {
      try {
        var st = getStorage(), cur = null;
        try { cur = JSON.parse(st.getItem(KEY)); } catch (e) { cur = null; } // broken text: replace it
        var out = cur && typeof cur === 'object' && !Array.isArray(cur) ? cur : {};
        Object.keys(mem).forEach(function (k) { if (k !== 'lessons') out[k] = out[k] === undefined ? mem[k] : out[k]; });
        out.lessons = mem.lessons;
        st.setItem(KEY, JSON.stringify(out));
        return true;
      } catch (e) { return false; }
    }
  }

  // ---- HTML ----
  function total() { return content.LESSONS.length; }

  // "Understand the odds": three cards and a calculator example above the lesson list (Nebula 2026-11-28 brand v1 mockup).
  // Each card opens its Betting 101 lesson ([data-lesson-link]); "Try the calculator" goes to Calculators ([data-go-tab], ui.js).
  function lessonLink(n) {
    var l = content.LESSONS[n - 1];
    return '<button type="button" class="link-btn" data-lesson-link="' + esc(l.id) + '">Lesson ' + n + ': ' + esc(l.title) + '</button>';
  }
  var HERO_CARDS = [
    { title: 'Read the odds', lines: ['Know what positive and negative odds mean.', 'See how odds show potential profit and risk.', 'Build confidence reading common odds formats.'], lesson: 1 },
    { title: 'Find implied probability', lines: ['Turn American odds into a probability.', 'See the real chance of an outcome in percent form.', 'Use probability to compare prices.'], lesson: 6 },
    { title: 'Understand risk', lines: ['Know how much to risk on a practice bet.', 'See how risk and reward work together.', 'Make more consistent, long-term decisions.'], lesson: 7 }
  ];
  function heroHtml() {
    var h = '<div class="odds-hero"><h3 class="hero-title">Understand the odds</h3><p class="hero-sub">Learn how odds, probability, and risk work.</p><ul class="hero-cards">';
    HERO_CARDS.forEach(function (c) {
      h += '<li class="hero-card"><h4>' + esc(c.title) + '</h4><ul>' + c.lines.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>' + lessonLink(c.lesson) + '</li>';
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
      '<p class="small">Short lessons for total beginners, in order. Done so far: <span class="num">' + done + '</span> of <span class="num">' + content.LESSONS.length + '</span>.</p></div>';
    h += '<ol class="lesson-list">';
    content.LESSONS.forEach(function (l, i) {
      var st = progress.get(l.id);
      h += '<li><button type="button" class="lesson-row" data-lesson-open="' + esc(l.id) + '">' +
        '<span class="lesson-n num">' + (i + 1) + '</span><span class="lesson-main"><b>' + esc(l.title) + '</b>' +
        '<span class="small"><span class="num">' + l.minutes + '</span> min' +
        (videoOf(l) ? ' <span class="chip chip-video"><span aria-hidden="true">▶</span> video</span>' : '') + '</span></span>' +
        '<span class="chip lesson-status ' + (st && st.done ? 'chip-look' : 'chip-wait') + '">' + esc(statusText(st)) + '</span></button></li>';
    });
    return h + '</ol><p class="small muted">Learning only. No lesson tells you what to bet.</p>';
  }

  // "A written-out lesson and then the video" (Nebula 2026-11-28): the video box sits after the rule, only when the lesson has one.
  // Files are separate (app/videos/, relative paths). If the file can't load, start() hides the whole box.
  function videoHtml(l) {
    var v = videoOf(l);
    if (!v) return '';
    return '<div class="lesson-video"><p class="eyebrow lesson-video-label">Watch the 1-minute video</p>' +
      '<div class="lesson-video-box"><video controls playsinline preload="none"' + (v.poster ? ' poster="' + esc(v.poster) + '"' : '') +
      ' src="' + esc(v.src) + '" aria-label="' + esc('Video: ' + l.title) + '"></video></div></div>';
  }

  // s = { done, saved } for the open lesson.
  function lessonHtml(l, s) {
    var i = content.LESSONS.indexOf(l), n = total();
    var h = '<button type="button" class="btn btn-ghost lesson-back" data-lesson-back>Back to Betting 101</button>';
    h += '<div class="lesson-progress"><p class="small" id="lp-label">Lesson <span class="num">' + (i + 1) + '</span> of <span class="num">' + n + '</span></p>' +
      '<div class="bar" role="progressbar" aria-labelledby="lp-label" aria-valuemin="0" aria-valuemax="' + n + '" aria-valuenow="' + (i + 1) + '">' +
      '<span style="width:' + Math.round((i + 1) / n * 100) + '%"></span></div></div>';
    h += '<h3 class="lesson-title" id="lesson-title" tabindex="-1">' + esc(l.title) + '</h3>';
    h += '<ul class="lesson-explain">' + l.explain.map(function (p) { return '<li>' + inline(p) + '</li>'; }).join('') + '</ul>';
    h += '<div class="card lesson-example"><p class="eyebrow">' + esc(l.example.label || 'Example — made-up prices') + '</p><p class="lesson-ex-title"><b>' + esc(l.example.title) + '</b></p>' +
      '<ul class="lesson-lines">' + l.example.lines.map(function (x) { return '<li>' + inline(x) + '</li>'; }).join('') + '</ul></div>';
    if (l.tool === 'ev') h += evToolHtml();
    if (l.tool === 'parlay-ladder') h += ladderHtml(LADDER_START);
    if (l.tool === 'estimate-first') h += estimateHtml();
    h += '<div class="lesson-rule"><p class="eyebrow">Rule to remember</p><p class="lesson-rule-text">' + inline(l.rule) + '</p></div>';
    h += videoHtml(l);
    if (l.quiz && l.quiz.length) h += '<section class="lesson-quiz" id="lesson-quiz" aria-labelledby="quiz-h">' + quizHtml(l, newQuiz(), s && s.quizBest) + '</section>';
    h += '<div class="lesson-end" id="lesson-end">' + endHtml(l, s) + '</div>';
    return h;
  }

  // ---- Quick quiz (optional, Nebula 2026-11-28). One question at a time; tap a choice to see right/wrong and the why. ----
  // q = { i: question index, answers: [chosen index per question], done: true after "See my score" }.
  // best = the saved { best, total } or null; saved = false when the browser isn't saving.
  function newQuiz() { return { i: 0, answers: [] }; }
  function quizHtml(l, q, best, saved) {
    var quiz = l.quiz, n = quiz.length;
    var h = '<h4 class="quiz-h" id="quiz-h">Quick quiz <span class="quiz-opt">(optional)</span></h4>' +
      '<p class="small muted quiz-note">' + n + ' questions. Skip it if you like: Mark as done works either way.' +
      (best ? ' Your best: <span class="num">' + best.best + '</span> of <span class="num">' + best.total + '</span>.' : '') + '</p>';
    if (q.done) {
      var score = quizScore(quiz, q.answers);
      h += '<div class="quiz-end"><p class="quiz-score" id="quiz-score" tabindex="-1">You got <span class="num">' + score + '</span> of <span class="num">' + n + '</span>.</p>' +
        '<p class="small muted">' + (saved === false ? 'Your browser isn\'t saving, so your best score lasts until you close the page.' : 'Best score saved on this device.') + '</p>' +
        '<button type="button" class="btn btn-secondary" data-quiz-again>Try again</button></div>';
      return h;
    }
    var item = quiz[q.i], picked = q.answers.length > q.i ? q.answers[q.i] : null, answered = picked !== null;
    h += '<p class="small quiz-count">Question <span class="num">' + (q.i + 1) + '</span> of <span class="num">' + n + '</span></p>' +
      '<p class="quiz-q" id="quiz-q">' + inline(item.q) + '</p><div class="quiz-choices" role="group" aria-labelledby="quiz-q">';
    item.choices.forEach(function (c, k) {
      var cls = '', tag = '';
      if (answered && k === item.answer) { cls = ' is-right'; tag = k === picked ? 'Your answer, right' : 'Right answer'; }
      else if (answered && k === picked) { cls = ' is-wrong'; tag = 'Your answer'; }
      h += '<button type="button" class="quiz-choice' + cls + '" data-quiz-pick="' + k + '"' + (answered ? ' disabled' : '') + '>' +
        '<span class="quiz-choice-text">' + inline(c) + '</span>' + (tag ? '<span class="quiz-tag">' + tag + '</span>' : '') + '</button>';
    });
    h += '</div><div class="quiz-feedback" id="quiz-feedback" aria-live="polite">';
    if (answered) {
      var right = picked === item.answer;
      h += '<p class="quiz-verdict ' + (right ? 'is-right' : 'is-wrong') + '"><b>' + (right ? 'Right.' : 'Not quite.') + '</b>' +
        (right ? '' : ' The answer is: ' + inline(item.choices[item.answer]) + '.') + '</p>' +
        render.learnBox('<ul class="quiz-why"><li>' + inline(item.why) + '</li></ul>', 'Why') +
        '<button type="button" class="btn btn-primary" data-quiz-next>' + (q.i + 1 < n ? 'Next question' : 'See my score') + '</button>';
    }
    return h + '</div>';
  }

  // Bottom of the lesson: Mark as done (or the Done note), then Next lesson / Back to Betting 101.
  function endHtml(l, s) {
    var next = content.LESSONS[content.LESSONS.indexOf(l) + 1], h = '';
    if (s && s.done) {
      h += '<p class="lesson-done" id="lesson-done" tabindex="-1"><b>Done.</b> ' + (s.saved === false ? 'Your browser isn\'t saving, so this lasts until you close the page.' : 'Saved on this device.') + '</p>';
    } else {
      h += '<button type="button" class="btn btn-secondary lesson-mark" data-lesson-done>Mark as done</button>';
    }
    h += '<div class="lesson-actions">' + (next ? '<button type="button" class="btn btn-primary" data-lesson-next="' + esc(next.id) + '">Next lesson</button>' : '') +
      '<button type="button" class="btn ' + (next ? 'btn-secondary' : 'btn-primary') + '" data-lesson-back>Back to Betting 101</button></div>';
    if (!next) h += '<p class="small muted">That\'s every lesson. Nice work.</p>';
    return h;
  }

  // ---- Expected value lesson: calculator + simulator (spec E3). Math in ev.js; pretend bets only. ----
  function evToolHtml() {
    var sims = ev.SIM_SIZES.map(function (n) {
      return '<button type="button" class="btn btn-secondary" data-ev-sim="' + n + '">Simulate ' + n.toLocaleString('en-US') + '</button>';
    }).join('');
    return '<div class="card ev-tool" id="ev-tool"><p class="eyebrow">Try it: EV calculator</p>' +
      '<div class="field"><label for="ev-odds">Odds</label><input id="ev-odds" type="text" inputmode="text" autocomplete="off" placeholder="-110"></div>' +
      '<div class="field"><label for="ev-stake">Stake ($)</label><input id="ev-stake" type="text" inputmode="decimal" autocomplete="off" value="100"></div>' +
      '<div class="field"><label for="ev-pct">Your estimated win %</label><input id="ev-pct" type="text" inputmode="decimal" autocomplete="off" placeholder="55" aria-describedby="ev-pct-note">' +
      '<p class="small muted" id="ev-pct-note">This is your guess, not a fact. It can be wrong.</p></div>' +
      '<div id="ev-out" aria-live="polite">' + evResultHtml(null) + '</div>' +
      '<p class="eyebrow">Simulate many bets</p><div class="ev-sims">' + sims + '</div>' +
      '<div id="ev-sim-out" aria-live="polite"></div>' +
      '<p class="small muted">Pretend money only. Nothing here places a bet.</p></div>';
  }

  // r = ev.calculate(...) result, or null before anything is typed.
  function evResultHtml(r) {
    if (!r) return '<p class="small muted">Type the odds and your estimated win % to see the EV.</p>';
    if (!r.ok) return '<p class="import-msg error">' + esc(r.error) + '</p>';
    return '<dl class="readout ev-readout"><div><dt>EV per bet</dt><dd>' + esc(ev.signedMoney(r.perBet)) + '</dd></div>' +
      '<div><dt>EV per 100 bets</dt><dd>' + esc(ev.signedMoney(r.per100)) + '</dd></div>' +
      '<div><dt>Break-even</dt><dd class="be">' + esc(formatPct(r.breakEven)) + '</dd></div></dl>' +
      '<p class="ev-verdict">' + inline(r.verdict) + '</p>' +
      '<p class="learn learn-line ev-uncertainty" role="note">🧠 ' + inline(r.uncertainty) + '</p>';
  }
  function formatPct(p) { return (p * 100).toFixed(1) + '%'; }

  // sim = ev.simulate(...) result; r = the calculator result it used.
  function evSimHtml(sim, r) {
    var pct = Math.round(r.p * 1000) / 10 + '%';
    return '<div class="ev-sim-result"><p><b>' + sim.bets.toLocaleString('en-US') + ' made-up bets</b> at ' + inline(oddsText(r.odds)) + ', ' +
      inline('$' + r.stake.toFixed(2)) + ' each, each winning ' + inline(pct) + ' of the time.</p>' +
      '<dl class="readout ev-readout"><div><dt>Final profit</dt><dd class="' + (sim.profit >= 0 ? 'win' : 'loss') + '">' + esc(ev.signedMoney(sim.profit)) + '</dd></div>' +
      '<div><dt>Win %</dt><dd>' + esc(formatPct(sim.winPct)) + '</dd></div>' +
      '<div><dt>Worst losing streak</dt><dd>' + sim.worstStreak + ' in a row</dd></div></dl>' +
      '<p class="learn learn-line" role="note">🧠 ' + inline('Your ' + pct + ' is a guess, not a fact. This simulation pretends it\'s exactly right; if the real chance is lower, real results would be worse.') + '</p>' +
      '<button type="button" class="btn btn-primary" data-ev-again="' + sim.bets + '">Run again</button>' +
      '<p class="small muted">Each run is a new random draw, so the result changes even with the same %. That swing is variance.</p></div>';
  }
  function oddsText(o) { return o < 0 ? '−' + Math.abs(o) : '+' + o; }

  // ---- Lesson 15 "Add a leg" demo (spec E15b): fixed made-up legs, math in parlay.legLadder. No typing, nothing saved. ----
  var LADDER_START = 3, LADDER_MAX = parlay.CLASSROOM_LEGS.length;
  function ladderPct(p) { return (Math.round(p * 1000) / 10) + '%'; } // 0.89 -> 89%, 0.2225 -> 22.3%
  function ladderPays(a) { return parlay.formatAmerican(a).replace(/\.(\d)$/, function (m, d) { return '.' + d + '0'; }); } // +2,689.5 -> +2,689.50
  function ladderHtml(n) {
    return '<div class="card ev-tool" id="ladder-tool"><p class="eyebrow">Try it: add a leg</p>' +
      '<p class="small muted">' + inline('Made-up [[leg|legs]] from different games. Chances are made up.') + '</p>' +
      '<ol class="lesson-lines" id="ladder-legs">' + ladderLegsHtml(n) + '</ol>' +
      '<div id="ladder-out" aria-live="polite">' + ladderResultHtml(n) + '</div>' +
      '<div class="ev-sims"><button type="button" class="btn btn-secondary" data-ladder-add' + (n >= LADDER_MAX ? ' disabled' : '') + '>Add a leg</button>' +
      '<button type="button" class="btn btn-secondary" data-ladder-remove' + (n <= 1 ? ' disabled' : '') + '>Remove a leg</button></div>' +
      '<p class="small muted">Pretend tickets only. Nothing here places a bet.</p></div>';
  }
  // n = how many of the fixed legs are on the ticket (1..6). Each price shows its break-even % (DESIGN.md: odds always come with their %).
  function ladderLegsHtml(n) {
    return parlay.CLASSROOM_LEGS.slice(0, n).map(function (l) {
      return '<li>' + inline(l.label + ' · ' + oddsText(l.odds)) + ' needs <span class="be">' + esc(ladderPct(1 / parlay.toDecimal(l.odds))) + '</span>' +
        ' · chance ' + inline(ladderPct(l.chance)) + '</li>';
    }).join('');
  }
  // The live part (read out after each tap): the result tiles and the average, not the leg list.
  function ladderResultHtml(n) {
    var st = parlay.legLadder(parlay.CLASSROOM_LEGS.slice(0, n)).steps[n - 1];
    return (n === 1 ? '<p class="small">1 leg = a single bet</p>' : '') +
      '<dl class="readout ev-readout ladder-readout"><div><dt>Chance all hit</dt><dd class="be">' + esc(ladderPct(st.chance)) + '</dd></div>' +
      '<div><dt>Pays</dt><dd>' + esc(ladderPays(st.american)) + '</dd></div>' +
      '<div><dt>' + inline('[[break-even|Needs]]') + '</dt><dd>' + esc(ladderPct(st.breakEven)) + '</dd></div></dl>' +
      '<p class="ev-verdict">Average <b class="num">' + esc(ev.signedMoney(st.avgPer100)) + '</b> per ' + inline('$100') + '</p>';
  }

  // ---- Lesson 24 "Try it: estimate first" (spec E18c): fixed made-up game, math in ev.estimateFirst. Nothing saved. ----
  // Step 1 has no price anywhere in its HTML; step 2 is drawn only after the button (estimateResultHtml).
  function estimateHtml() {
    return '<div class="card ev-tool" id="est-tool"><p class="eyebrow">Try it: estimate first</p>' +
      '<p class="small">Made-up game: Team C at home vs Team D. No price yet.</p>' +
      '<ul class="lesson-lines">' + ['Team C scores a little more per game. Team D gives up a little less.', 'A starting lineman for Team D may not play.',
        'Both teams have played 9 games.'].map(function (x) { return '<li>' + inline(x) + '</li>'; }).join('') + '</ul>' +
      '<div id="est-step">' + estimateFormHtml() + '</div>' +
      '<div id="est-out" aria-live="polite"></div></div>';
  }
  function estimateFormHtml() {
    return '<div class="field"><label for="est-pct">Your chance that Team C wins (%)</label>' +
      '<input id="est-pct" type="text" inputmode="numeric" autocomplete="off" aria-describedby="est-help">' +
      '<p class="small muted" id="est-help">This is your guess, not a fact.</p></div>' +
      '<div class="ev-sims"><button type="button" class="btn btn-primary" data-est-save>Save my number, show the price</button></div>';
  }
  // Gap in words, not "points" (Designer: reads like a football score): 6.5 under / 2.4 over / right at break-even.
  function gapText(g) { var r = Math.round(Math.abs(g) * 10) / 10; return r === 0 ? 'right at break-even' : r.toFixed(1) + (g < 0 ? ' under' : ' over') + ' break-even'; }
  // r = ev.estimateFirst(...) with ok: true.
  function estimateResultHtml(r) {
    var c = r.sides[0], d = r.sides[1];
    var verdict = r.above ? 'On paper, your number is above ' + r.above + '\'s [[break-even|break-even]]. That\'s your guess, not proof.'
      : 'At your number, neither side clears its [[break-even|break-even]]. Skipping is a fine answer.';
    return '<div id="est-result" tabindex="-1"><p class="ev-verdict" id="est-wrote"><b>You wrote: ' + inline(c.team + ' ' + c.pct + '%, ' + d.team + ' ' + d.pct + '%.') + '</b></p>' +
      '<ul class="lesson-lines est-rows">' + r.sides.map(function (x) {
        return '<li><b>' + esc(x.team) + '</b> ' + inline(oddsText(x.odds)) + ' needs <span class="be">' + esc(formatPct(x.breakEven)) + '</span>' +
          inline(' · your ' + x.pct + '% · ' + gapText(x.gap) + ' · [[ev|average]] ' + ev.signedMoney(x.avgPer100) + ' per $100') + '</li>';
      }).join('') + '</ul>' +
      '<p class="ev-verdict">' + inline(verdict) + '</p>' +
      '<p class="small">' + inline('With the [[juice|vig]] out, the prices say about ' + c.team + ' ' + Math.round(r.fair[0]) + '%, ' + d.team + ' ' + Math.round(r.fair[1]) + '%. If you\'re far from that, ask what you missed.') + '</p>' +
      '<p class="small muted">Made-up game, pretend money. Nothing here is saved or places a bet.</p></div>' +
      '<div class="ev-sims"><button type="button" class="btn btn-secondary" data-est-again>Start over</button></div>' +
      '<p class="small muted">You\'ve seen the price now, so a second try isn\'t a fresh guess.</p>';
  }

  // ---- DOM ----
  function start(doc, getStorage) {
    var body = doc.getElementById('start-body');
    if (!body) return null;
    var progress = createProgress(getStorage || function () { return window.localStorage; });
    var s = null; // the open lesson: { id, done, saved }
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
      var st = progress.get(id);
      ladderN = LADDER_START;
      s = { id: id, done: !!(st && st.done), saved: true, quizBest: (st && st.quiz) || null, quiz: newQuiz(), quizSaved: true };
      body.innerHTML = lessonHtml(l, s);
      var t = doc.getElementById('lesson-title');
      if (t) { t.focus(); t.scrollIntoView({ block: 'start' }); }
      watchVideo();
    }
    // A video (or its poster picture) that fails to load hides its whole box, so nothing broken shows
    // (e.g. when index.html was downloaded on its own, without the videos folder).
    function watchVideo() {
      var box = body.querySelector('.lesson-video'), video = box && box.querySelector('video');
      if (!video) return;
      function hide() { box.hidden = true; }
      video.addEventListener('error', hide);
      var poster = video.getAttribute('poster');
      if (poster && typeof Image === 'function') { var img = new Image(); img.onerror = hide; img.src = poster; }
    }
    // Redraws only the quiz box, then moves focus: to Next after an answer (the feedback is read out by aria-live),
    // to the score at the end, to the first choice on a new question.
    function drawQuiz(focus) {
      var box = doc.getElementById('lesson-quiz'), l = s && lessonById(s.id);
      if (!box || !l) return;
      box.innerHTML = quizHtml(l, s.quiz, s.quizBest, s.quizSaved);
      var el = box.querySelector(focus);
      if (el) el.focus();
    }
    function quizPick(k) {
      var q = s.quiz;
      if (q.answers.length !== q.i) return; // already answered
      q.answers.push(k);
      drawQuiz('[data-quiz-next]');
    }
    function quizNext() {
      var l = lessonById(s.id), q = s.quiz;
      if (q.answers.length <= q.i) return;
      if (q.i + 1 < l.quiz.length) { q.i++; return drawQuiz('[data-quiz-pick]'); }
      q.done = true;
      s.quizSaved = progress.saveQuiz(s.id, quizScore(l.quiz, q.answers), l.quiz.length);
      s.quizBest = progress.get(s.id).quiz;
      drawQuiz('#quiz-score');
    }
    function markDone() {
      if (!s || s.done) return;
      s.done = true;
      s.saved = progress.markDone(s.id);
    }
    // EV calculator: recalculates as you type. Simulations use a new seed each run, so "Run again" shows a different outcome.
    var seed = (Date.now() >>> 0) || 1, lastSim = null;
    // "Add a leg" demo: redraws the result only; the buttons stay, so keyboard focus stays (moves to the other one when disabled).
    var ladderN = LADDER_START;
    function ladderStep(d) {
      var out = doc.getElementById('ladder-out'), tool = doc.getElementById('ladder-tool');
      if (!out || !tool) return;
      var n = Math.max(1, Math.min(LADDER_MAX, ladderN + d));
      if (n === ladderN) return;
      ladderN = n;
      doc.getElementById('ladder-legs').innerHTML = ladderLegsHtml(n);
      out.innerHTML = ladderResultHtml(n);
      var add = tool.querySelector('[data-ladder-add]'), rem = tool.querySelector('[data-ladder-remove]');
      add.disabled = n >= LADDER_MAX; rem.disabled = n <= 1;
      if (add.disabled && doc.activeElement !== rem && (doc.activeElement === add || doc.activeElement === doc.body)) rem.focus();
      if (rem.disabled && doc.activeElement !== add && (doc.activeElement === rem || doc.activeElement === doc.body)) add.focus();
    }
    // "Estimate first": step 1 -> step 2 on the button (or Enter in the field); Start over -> step 1, empty. Nothing is stored.
    function estimateSave() {
      var step = doc.getElementById('est-step'), out = doc.getElementById('est-out'), input = doc.getElementById('est-pct');
      if (!step || !out || !input) return; // already on step 2
      var r = ev.estimateFirst(input.value);
      if (!r.ok) {
        input.setAttribute('aria-invalid', 'true');
        input.setAttribute('aria-describedby', 'est-help est-out');
        out.innerHTML = '<p class="import-msg error">' + esc(r.error) + '</p>';
        return;
      }
      step.innerHTML = '';
      out.innerHTML = estimateResultHtml(r);
      doc.getElementById('est-result').focus(); // the result is read out (aria-live) and keyboard users land on it
    }
    function estimateAgain() {
      var step = doc.getElementById('est-step'), out = doc.getElementById('est-out');
      if (!step || !out || doc.getElementById('est-pct')) return;
      out.innerHTML = '';
      step.innerHTML = estimateFormHtml();
      doc.getElementById('est-pct').focus();
    }
    doc.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && e.target && e.target.id === 'est-pct' && body.contains(e.target)) { e.preventDefault(); estimateSave(); }
    });
    function evInputs() {
      var v = function (id) { var el = doc.getElementById(id); return el ? el.value : ''; };
      return { odds: v('ev-odds'), stake: v('ev-stake'), pct: v('ev-pct') };
    }
    function evCalc() {
      var i = evInputs();
      return i.odds.trim() === '' && i.pct.trim() === '' ? null : ev.calculate(i.odds, i.stake, i.pct);
    }
    function runSim(n, again) {
      var out = doc.getElementById('ev-sim-out');
      if (!out) return;
      var i = evInputs(), r = ev.calculate(i.odds, i.stake, i.pct);
      if (!r.ok) { out.innerHTML = '<p class="import-msg error">' + esc(r.error) + '</p>'; return; }
      var sim;
      for (var k = 0; k < 20; k++) { // a new draw; skip one that looks identical to the last, so the change is visible
        seed = (seed + 1) >>> 0;
        sim = ev.simulate(r.odds, r.stake, r.p, n, seed);
        if (!lastSim || lastSim.bets !== n || lastSim.profit !== sim.profit || lastSim.worstStreak !== sim.worstStreak) break;
      }
      lastSim = sim;
      out.innerHTML = evSimHtml(sim, r);
      if (again) out.querySelector('[data-ev-again]').focus(); // the old button was replaced: keep keyboard focus here
    }
    doc.addEventListener('input', function (e) {
      if (!e.target || !/^ev-(odds|stake|pct)$/.test(e.target.id) || !body.contains(e.target)) return;
      doc.getElementById('ev-out').innerHTML = evResultHtml(evCalc());
      doc.getElementById('ev-sim-out').innerHTML = ''; // old simulation no longer matches the inputs
      lastSim = null;
    });
    doc.addEventListener('click', function (e) {
      var t = e.target.closest('[data-lesson-open], [data-lesson-link], [data-lesson-back], [data-lesson-done], [data-lesson-next], [data-ev-sim], [data-ev-again], [data-ladder-add], [data-ladder-remove], [data-est-save], [data-est-again], [data-quiz-pick], [data-quiz-next], [data-quiz-again]');
      if (!t || !body.contains(t)) return;
      // These buttons redraw in place, so the 2nd click of a double-click/double-tap would land on whatever is drawn
      // under the finger (e.g. answer the next question). Only the first click counts; keyboard clicks have detail 0.
      // Back to Betting 101 draws the list, so its 2nd click lands on a lesson row or lesson link (T23): ignore those too.
      // Add a leg / Remove a leg (E15b): one tap = one leg, so a double tap doesn't jump two steps.
      // Save my number / Start over (E18c): the other one is drawn under the finger, so a double tap does one step.
      if (e.detail > 1 && t.matches('[data-quiz-pick], [data-quiz-next], [data-quiz-again], [data-lesson-done], [data-lesson-next], [data-lesson-back], [data-lesson-open], [data-lesson-link], [data-ladder-add], [data-ladder-remove], [data-est-save], [data-est-again]')) return;
      if (t.hasAttribute('data-lesson-open')) return open(t.getAttribute('data-lesson-open'));
      if (t.hasAttribute('data-lesson-link')) return open(t.getAttribute('data-lesson-link')); // the "Understand the odds" cards
      if (t.hasAttribute('data-lesson-back')) return showList(s && s.id);
      if (t.hasAttribute('data-lesson-next')) { markDone(); return open(t.getAttribute('data-lesson-next')); } // reaching Next = finished this one
      if (t.hasAttribute('data-quiz-pick') && s) return quizPick(Number(t.getAttribute('data-quiz-pick')));
      if (t.hasAttribute('data-quiz-next') && s) return quizNext();
      if (t.hasAttribute('data-quiz-again') && s) { s.quiz = newQuiz(); return drawQuiz('[data-quiz-pick]'); }
      if (t.hasAttribute('data-ladder-add')) return ladderStep(1);
      if (t.hasAttribute('data-ladder-remove')) return ladderStep(-1);
      if (t.hasAttribute('data-est-save')) return estimateSave();
      if (t.hasAttribute('data-est-again')) return estimateAgain();
      if (t.hasAttribute('data-ev-sim') || t.hasAttribute('data-ev-again')) return runSim(Number(t.getAttribute('data-ev-sim') || t.getAttribute('data-ev-again')), t.hasAttribute('data-ev-again'));
      if (t.hasAttribute('data-lesson-done') && s) {
        markDone();
        var end = doc.getElementById('lesson-end');
        end.innerHTML = endHtml(lessonById(s.id), s);
        var d = doc.getElementById('lesson-done');
        if (d) d.focus();
      }
    });
    showList();
    return { open: open, showList: showList };
  }

  return { KEY: KEY, inline: inline, termsIn: termsIn, checkLesson: checkLesson, videoOf: videoOf, recordDone: recordDone, recordQuiz: recordQuiz,
    quizScore: quizScore, statusText: statusText, createProgress: createProgress, listHtml: listHtml, lessonHtml: lessonHtml, quizHtml: quizHtml, endHtml: endHtml, evResultHtml: evResultHtml, evSimHtml: evSimHtml, ladderHtml: ladderHtml, estimateHtml: estimateHtml, estimateResultHtml: estimateResultHtml, start: start };
});

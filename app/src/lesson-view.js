// Learn > Start here: the Betting 101 list and the one lesson screen every lesson uses (spec E1).
// Lesson content is plain data in lessons.js; this file checks, saves and draws it.
// Progress is per device in localStorage under 'bl.learn.v1', always inside try/catch:
// if the browser blocks storage, progress is kept in memory for this visit and nothing breaks.
// Education only: progress is just Done / Not started per lesson, never bets, stakes or wins.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./render.js'), require('./glossary.js'), require('./lessons.js'));
  else { root.BL = root.BL || {}; root.BL.lessonView = factory(root.BL.render, root.BL.glossary, root.BL.lessons); }
})(this, function (render, glossary, content) {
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
  // Shape (Nebula 2026-11-28: nine short lessons, no quizzes): id, title, minutes, explain[], example{title, lines[]}, rule, video.
  function checkLesson(l) {
    var e = [];
    if (!l || typeof l.id !== 'string' || !l.id) return ['missing id'];
    if (!l.title) e.push(l.id + ': missing title');
    if (!(l.minutes > 0)) e.push(l.id + ': minutes must be a number');
    if (!Array.isArray(l.explain) || !l.explain.length) e.push(l.id + ': explain needs paragraphs');
    if (!l.example || !l.example.title || !Array.isArray(l.example.lines) || !l.example.lines.length) e.push(l.id + ': example needs a title and lines');
    if (typeof l.rule !== 'string' || !l.rule) e.push(l.id + ': needs a one-line rule');
    if (l.video != null && !videoOf(l)) e.push(l.id + ': video needs a src (or null)');
    return e;
  }

  // A lesson's video as { src, poster }, or null when there isn't one. `video` may be a src string or { src, poster }.
  function videoOf(l) {
    var v = l && l.video;
    if (typeof v === 'string' && v) return { src: v, poster: '' };
    if (v && typeof v === 'object' && typeof v.src === 'string' && v.src) return { src: v.src, poster: typeof v.poster === 'string' ? v.poster : '' };
    return null;
  }

  // Marks a lesson Done. Returns a new progress object (other keys kept for later features).
  function recordDone(progress, id) {
    var p = normalize(JSON.parse(JSON.stringify(progress && typeof progress === 'object' ? progress : {})));
    p.lessons[id] = { done: true };
    return p;
  }

  // Older saves (when lessons had quizzes) stored { done, best, total }. Keep only Done; drop the scores.
  function normalize(p) {
    var out = p && typeof p === 'object' && !Array.isArray(p) ? p : {}, old = out.lessons, lessons = {};
    if (old && typeof old === 'object') Object.keys(old).forEach(function (id) { if (old[id] && old[id].done) lessons[id] = { done: true }; });
    out.lessons = lessons;
    return out;
  }

  function statusText(entry) {
    return entry && entry.done ? 'Done' : 'Not started';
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
      markDone: function (id) {
        mem = recordDone(mem, id);
        try { getStorage().setItem(KEY, JSON.stringify(mem)); return true; } catch (e) { return false; }
      }
    };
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
      '<p class="small">Nine short lessons for total beginners, in order. Done so far: <span class="num">' + done + '</span> of <span class="num">' + content.LESSONS.length + '</span>.</p></div>';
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
    h += '<div class="card lesson-example"><p class="eyebrow">Example — made-up prices</p><p class="lesson-ex-title"><b>' + esc(l.example.title) + '</b></p>' +
      '<ul class="lesson-lines">' + l.example.lines.map(function (x) { return '<li>' + inline(x) + '</li>'; }).join('') + '</ul></div>';
    h += '<div class="lesson-rule"><p class="eyebrow">Rule to remember</p><p class="lesson-rule-text">' + inline(l.rule) + '</p></div>';
    h += videoHtml(l);
    h += '<div class="lesson-end" id="lesson-end">' + endHtml(l, s) + '</div>';
    return h;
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
    if (!next) h += '<p class="small muted">That\'s all nine. Nice work.</p>';
    return h;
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
      s = { id: id, done: !!(st && st.done), saved: true };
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
    function markDone() {
      if (!s || s.done) return;
      s.done = true;
      s.saved = progress.markDone(s.id);
    }
    doc.addEventListener('click', function (e) {
      var t = e.target.closest('[data-lesson-open], [data-lesson-link], [data-lesson-back], [data-lesson-done], [data-lesson-next]');
      if (!t || !body.contains(t)) return;
      if (t.hasAttribute('data-lesson-open')) return open(t.getAttribute('data-lesson-open'));
      if (t.hasAttribute('data-lesson-link')) return open(t.getAttribute('data-lesson-link')); // the "Understand the odds" cards
      if (t.hasAttribute('data-lesson-back')) return showList(s && s.id);
      if (t.hasAttribute('data-lesson-next')) { markDone(); return open(t.getAttribute('data-lesson-next')); } // reaching Next = finished this one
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

  return { KEY: KEY, inline: inline, termsIn: termsIn, checkLesson: checkLesson, videoOf: videoOf, recordDone: recordDone, statusText: statusText,
    createProgress: createProgress, listHtml: listHtml, lessonHtml: lessonHtml, endHtml: endHtml, start: start };
});

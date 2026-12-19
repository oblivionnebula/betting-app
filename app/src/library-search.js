// One search for the learning library (spec E13): Betting 101 lessons + glossary words (+ myths once Mythbusters exists).
// Pure and offline: plain substring matching, no AI, no fuzzy, no network. ui.js draws the results.
// Myths plug in later (E13b) as an optional array already shaped { id, title, text: [strings] }.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./glossary.js'), require('./lesson-view.js'));
  else { root.BL = root.BL || {}; root.BL.librarySearch = factory(root.BL.glossary, root.BL.lessonView); }
})(this, function (glossary, lessonView) {
  'use strict';
  var MIN_LIBRARY = 2; // Lessons and Myths only from 2 characters (one letter matches nearly every lesson)
  var SNIP = 100;

  // Lowercase, every kind of minus/dash -> '-', collapse spaces. Keeps . + - $ so "-110", "49.5" and ".5" work.
  function normalize(s) {
    return String(s == null ? '' : s).toLowerCase().replace(/[−–—]/g, '-').replace(/\s+/g, ' ').trim();
  }
  function words(q) { var n = normalize(q); return n ? n.split(' ') : []; }
  function hasAll(text, ws) { var n = normalize(text); return ws.every(function (w) { return n.indexOf(w) >= 0; }); }
  function hasAny(text, ws) { var n = normalize(text); return ws.some(function (w) { return n.indexOf(w) >= 0; }); }

  // [[key|words]] -> words, [[key]] -> the word's name (same as lesson-view.js termName).
  function plain(text, terms) {
    return String(text).replace(/\[\[([a-z0-9-]+)(?:\|([^\]]+))?\]\]/g, function (m, key, shown) {
      if (shown) return shown;
      var t = terms && terms[key];
      return t ? t.term.replace(/\s*\(.*\)$/, '') : key;
    });
  }
  // Cut to 100 characters at a word boundary, with … when cut.
  function cut(s) {
    s = String(s).replace(/\s+/g, ' ').trim();
    if (s.length <= SNIP) return s;
    var c = s.slice(0, SNIP), sp = c.lastIndexOf(' ');
    return (sp > 40 ? c.slice(0, sp) : c).replace(/[\s,;:.–—-]+$/, '') + '…';
  }

  // Each lesson's searchable fields, in the order "where it matched" is picked. Built once per lessons array.
  var cache = { lessons: null, terms: null, index: null };
  function lessonIndex(lessons, terms) {
    if (cache.lessons === lessons && cache.terms === terms) return cache.index;
    var index = lessons.map(function (l, i) {
      var fields = [];
      // match = the words only (what gets searched); text = what is shown, with the "In the quiz: " label for quiz lines.
      // The label is never searched, so typing "in the quiz" can't pick a quiz line just because of the label (T32).
      function add(where, raw, prefix) {
        if (typeof raw !== 'string' || !raw) return;
        var match = plain(raw, terms);
        fields.push({ where: where, raw: raw, match: match, text: (prefix || '') + match });
      }
      add('rule', l.rule);
      (l.explain || []).forEach(function (x) { add('explain', x); });
      if (l.example) { add('example', l.example.title); (l.example.lines || []).forEach(function (x) { add('example', x); }); }
      (l.quiz || []).forEach(function (q) { add('quiz', q && q.q, 'In the quiz: '); add('quiz', q && q.why, 'In the quiz: '); });
      var links = lessonView && lessonView.termsIn ? lessonView.termsIn(l) : [];
      return { lesson: l, n: i + 1, title: plain(l.title, terms), fields: fields, links: links,
        all: [plain(l.title, terms)].concat(fields.map(function (f) { return f.match; })).join(' \n ') };
    });
    cache = { lessons: lessons, terms: terms, index: index };
    return index;
  }

  function search(query, src) {
    src = src || {};
    var terms = src.terms || {};
    var findTerm = src.findTerm || function () { return null; };
    var lessons = Array.isArray(src.lessons) ? src.lessons : [];
    var myths = Array.isArray(src.myths) ? src.myths : [];
    var ws = words(query);
    var library = normalize(query).length >= MIN_LIBRARY;

    // Words: today's fields (term + aliases + short), alphabetical by term.
    var keys = Object.keys(terms).sort(function (a, b) { return terms[a].term.localeCompare(terms[b].term); });
    var wordHits = keys.filter(function (k) {
      var t = terms[k];
      return hasAll(t.term + ' ' + (t.aliases || []).join(' ') + ' ' + t.short, ws);
    });

    var lessonHits = [], mythHits = [];
    if (library) {
      var linked = findTerm(query);
      // A linked word's names count as lesson text for that word only, so "juice" finds lessons that say [[juice|vig]],
      // while every query word must still appear somewhere ("vig zzzz" finds nothing).
      var lt = linked && terms[linked];
      var names = lt ? [lt.term, linked.replace(/-/g, ' ')].concat(lt.aliases || []).join(' \n ') : '';
      var titled = [], rest = [];
      lessonIndex(lessons, terms).forEach(function (e) {
        var base = { id: e.lesson.id, n: e.n, title: e.title, minutes: e.lesson.minutes };
        if (hasAll(e.title, ws)) return titled.push(Object.assign(base, { where: 'title', snippet: e.lesson.minutes + ' min' }));
        if (hasAll(e.all, ws)) {
          var f = e.fields.filter(function (x) { return hasAll(x.match, ws); })[0] || e.fields.filter(function (x) { return hasAny(x.match, ws); })[0];
          return rest.push(Object.assign(base, { where: f.where, snippet: cut(f.text) }));
        }
        if (linked && e.links.indexOf(linked) >= 0 && hasAll(e.all + ' \n ' + names, ws)) {
          var mark = '[[' + linked;
          var g = e.fields.filter(function (x) { return x.raw.indexOf(mark + '|') >= 0 || x.raw.indexOf(mark + ']') >= 0; })[0];
          rest.push(Object.assign(base, { where: 'link', snippet: g ? cut(g.text) : e.lesson.minutes + ' min' }));
        }
      });
      lessonHits = titled.concat(rest);

      myths.forEach(function (m) {
        if (!m || !m.id) return;
        var text = Array.isArray(m.text) ? m.text : [];
        if (!hasAll((m.title || '') + ' \n ' + text.join(' \n '), ws)) return;
        var hit = hasAll(m.title || '', ws) ? null : text.filter(function (x) { return hasAll(x, ws); })[0] || text.filter(function (x) { return hasAny(x, ws); })[0];
        mythHits.push({ id: m.id, title: m.title || '', snippet: hit ? cut(plain(hit, terms)) : 'Mythbusters' });
      });
    }
    return { lessons: lessonHits, words: wordHits, myths: mythHits, total: lessonHits.length + wordHits.length + mythHits.length };
  }

  return { normalize: normalize, search: search };
});

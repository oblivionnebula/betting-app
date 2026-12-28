// Browser wiring: state, tabs, import, cards, copy, help tooltip/sheet, calculator.
// Logic lives in the other modules; this file only connects them to the page.
(function () {
  'use strict';
  var BL = window.BL;
  var $ = function (sel, el) { return (el || document).querySelector(sel); };

  var state = { snapshot: null };

  // ---------- Snapshot loading ----------
  function show(snapshot, builtInDemo) {
    state.snapshot = snapshot;
    state.builtInDemo = builtInDemo;
    $('#real-props').hidden = true;
    $('#real-props').innerHTML = '';
    $('#btn-real').hidden = !(window.BL_DATA && window.BL_DATA.realProps);
    var cards = BL.cards.buildCards(snapshot, new Date(), { builtInDemo: builtInDemo });
    $('#status').innerHTML = BL.render.renderStatus(snapshot, { builtInDemo: builtInDemo });
    $('#cards').innerHTML = BL.render.renderCards(cards, snapshot);
  }

  function loadDemo() {
    var r = BL.schema.validateSnapshot(JSON.parse(JSON.stringify(window.BL_DEMO)));
    if (!r.ok) { showImportErrors(r.errors); return; } // only if the built-in demo was broken
    show(r.snapshot, true);
    setImportMessage('Demo loaded.', false);
  }

  // Default Props view: real props from the saved snapshot (window.BL_DATA.realProps), each with a learning box.
  function showReal() {
    state.snapshot = null;
    $('#status').innerHTML = '';
    $('#cards').innerHTML = '';
    $('#real-props').innerHTML = BL.propsReal.renderRealProps(window.BL_DATA.realProps);
    $('#real-props').hidden = false;
    $('#btn-real').hidden = true;
  }

  function setImportMessage(text, isError) {
    var box = $('#import-msg');
    box.className = 'import-msg' + (isError ? ' error' : '');
    box.textContent = text;
  }

  function showImportErrors(errors) {
    var extra = errors.length > 5 ? ' (and ' + (errors.length - 5) + ' more)' : '';
    setImportMessage('Not loaded. Your current data is unchanged. ' + errors.slice(0, 5).join(' · ') + extra, true);
  }

  function importPasted() {
    var res = BL.schema.importSnapshot(state.snapshot, $('#import-text').value);
    if (res.errors.length) { showImportErrors(res.errors); return; }
    show(res.snapshot, false);
    setImportMessage('Snapshot loaded.', false);
  }

  // ---------- Tabs: 4 groups, some with sub-tabs (segments) ----------
  // Old screen names (games, props, practice, results, backtest) still work as targets.
  var GROUPS = { learn: ['start', 'picks', 'games', 'props', 'news'], calculators: null, glossary: null, ufc: null, ourslip: null, lab: null, progress: ['results', 'backtest', 'tickets'] };
  var lastSeg = { learn: 'games', progress: 'results' };
  function groupOf(name) {
    if (GROUPS.hasOwnProperty(name)) return name;
    var sec = document.getElementById('screen-' + name);
    return sec ? sec.getAttribute('data-group') : 'learn';
  }
  function selectTab(name) {
    hideTip(); // its word is leaving the screen; a stranded box would cover the new screen's words (T29)
    var group = groupOf(name);
    var segs = GROUPS[group];
    var seg = segs ? (segs.indexOf(name) >= 0 ? name : lastSeg[group]) : null;
    if (seg) lastSeg[group] = seg;
    document.querySelectorAll('.tab').forEach(function (t) {
      if (t.getAttribute('data-tab') === group) t.setAttribute('aria-current', 'page'); else t.removeAttribute('aria-current');
    });
    document.querySelectorAll('.seg').forEach(function (t) {
      if (t.getAttribute('data-tab') === seg) t.setAttribute('aria-current', 'page'); else t.removeAttribute('aria-current');
    });
    document.querySelectorAll('.group-head').forEach(function (h) { h.hidden = h.getAttribute('data-group') !== group; });
    document.querySelectorAll('.screen').forEach(function (sc) {
      sc.hidden = sc.getAttribute('data-group') !== group || (seg !== null && sc.id !== 'screen-' + seg);
    });
    // The demo-data banner belongs to the Props screen only; everything else uses real data.
    $('#status').hidden = seg !== 'props';
    document.body.classList.toggle('is-wide', group === 'ourslip'); // Our Slip's two cards sit side by side on wide screens
    currentArea = seg || (group === 'calculators' ? 'calc' : group);
    window.scrollTo(0, 0);
  }

  // ---------- Menu (≡, top right): every area of the app, grouped. Slides in from the right. ----------
  // area = a screen/segment name for selectTab, plus 'calc' (Calculators) and 'parlay' (jumps to the parlay builder in Calculators).
  // showIf = an element that must be visible for the item to show (Our Picks, News and Lab appear only when their tab does).
  var currentArea = 'games';
  function icon(d) { return '<svg class="menu-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' + d + '</svg>'; }
  var MENU = [
    { title: 'Learn', items: [
      { area: 'start', label: 'Learning Center', sub: 'Understand the odds + Betting 101', main: true, icon: '<path d="M2 9.5 12 5l10 4.5-10 4.5z"/><path d="M6 11.5V16c3.5 2.5 8.5 2.5 12 0v-4.5"/><path d="M22 9.5v5"/>' },
      { area: 'glossary', label: 'Glossary', icon: '<path d="M5 4.5h11a3 3 0 0 1 3 3v12H8a3 3 0 0 1-3-3z"/><path d="M5 16.5a3 3 0 0 1 3-3h11"/>' },
      { area: 'ufc', label: 'UFC', sub: 'Fight cards \u00b7 market favorites', icon: '<path d="M7.5 13V8a4 4 0 0 1 4-4h2.5a4 4 0 0 1 4 4v5a3.5 3.5 0 0 1-3.5 3.5h-3.5A3.5 3.5 0 0 1 7.5 13z"/><path d="M7.5 11.5H6a2 2 0 0 1 0-4h1.5"/><path d="M11 9.5h4"/><path d="M9.5 16.5V20h7v-3.5"/>' }] },
    { title: 'Practice', items: [
      // Bet Slip opens the practice slip sheet (slip-ui.js); the badge is its number of legs (Nebula, 2026-11-28).
      { area: 'slip', label: 'Bet Slip', sub: 'Your picks · pretend money', count: true, icon: '<path d="M6 3.5h12v17l-2-1.5-2 1.5-2-1.5-2 1.5-2-1.5-2 1.5z"/><path d="M9 8.5h6M9 12h6M9 15.5h3"/>' },
      { area: 'tickets', label: 'My Practice Bets', sub: 'Tickets you saved', icon: '<path d="M3.5 6.5h17v3.5a2 2 0 0 0 0 4v3.5h-17V14a2 2 0 0 0 0-4z"/><path d="M14.5 7v2M14.5 11v2M14.5 15v2"/>' },
      { area: 'picks', label: 'Our Picks', showIf: '.seg[data-tab="picks"]', icon: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><path d="M12 12h.01" stroke-width="3"/>' },
      { area: 'games', label: 'Games', icon: '<rect x="3.5" y="5" width="17" height="14" rx="2"/><path d="M12 5v14"/><circle cx="12" cy="12" r="2.5"/>' },
      { area: 'props', label: 'Props', icon: '<circle cx="12" cy="8" r="3.5"/><path d="M5 20c1-4 3.8-6 7-6s6 2 7 6"/>' },
      { area: 'news', label: 'News', showIf: '.seg[data-tab="news"]', icon: '<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M8 9h8M8 13h8M8 17h5"/>' },
      { area: 'parlay', label: 'Parlay Builder', icon: '<circle cx="6" cy="6" r="2"/><circle cx="18" cy="12" r="2"/><circle cx="6" cy="18" r="2"/><path d="m7.8 7 8.4 4M16.2 13l-8.4 4"/>' },
      { area: 'calc', label: 'Odds Calculator', icon: '<path d="M18.5 5.5 5.5 18.5"/><circle cx="7.5" cy="7.5" r="2.5"/><circle cx="16.5" cy="16.5" r="2.5"/>' }] },
    { title: 'Track', items: [
      { area: 'ourslip', label: 'Our Slip', sub: 'Nebula\u2019s parlay \u00b7 team practice parlay', icon: '<path d="M3.5 6.5h17v3.5a2 2 0 0 0 0 4v3.5h-17V14a2 2 0 0 0 0-4z"/><path d="m8.5 12 2.2 2.2 4.8-4.7"/>' },
      { area: 'results', label: 'Results', icon: '<circle cx="12" cy="12" r="8.5"/><path d="m8.5 12.5 2.5 2.5 4.5-5.5"/>' },
      { area: 'backtest', label: 'Backtest', icon: '<path d="M3.5 12a8.5 8.5 0 1 0 2.5-6"/><path d="M3.5 4v4h4"/><path d="M12 8v4l3 2"/>' },
      { area: 'lab', label: 'Lab', showIf: '#tab-lab', icon: '<path d="M9 3h6M10 3v6l-5.5 9.5A1.6 1.6 0 0 0 5.9 21h12.2a1.6 1.6 0 0 0 1.4-2.5L14 9V3"/><path d="M7.5 15h9"/>' }] }
  ];
  // Planned learning areas (docs/specs/improvements-12.md). Shown, not clickable.
  var MENU_SOON = ['Expected Value Classroom', 'Mythbusters', 'Sportsbook Simulator', 'Bankroll Academy', 'Line Movement Academy'];
  var menuReturn = null;

  function menuHtml() {
    var h = MENU.map(function (g, gi) {
      return '<p class="menu-group" id="menu-g' + gi + '">' + g.title + '</p><ul class="menu-list" aria-labelledby="menu-g' + gi + '">' + g.items.map(function (it) {
        return '<li><button type="button" class="menu-item' + (it.main ? ' menu-main' : '') + '" data-menu-go="' + it.area + '">' + icon(it.icon) +
          '<span class="menu-text"><span class="menu-label">' + it.label + '</span>' + (it.sub ? '<span class="menu-sub">' + it.sub + '</span>' : '') + '</span>' +
          (it.count ? '<span class="menu-count num" data-menu-count></span>' : '') + '</button></li>';
      }).join('') + '</ul>';
    }).join('');
    return h + '<p class="menu-group" id="menu-gsoon">Coming soon</p><ul class="menu-list menu-soon-list" aria-labelledby="menu-gsoon">' + MENU_SOON.map(function (t) {
      return '<li class="menu-soon">' + icon('<circle cx="12" cy="12" r="8.5" stroke-dasharray="2.5 2.5"/>') + '<span class="menu-label">' + t + '</span><span class="menu-chip">Soon</span></li>';
    }).join('') + '</ul>';
  }
  function menuOpen() { return !$('#menu-backdrop').hidden; }
  function openMenu() {
    var nav = $('#menu-nav');
    if (!nav.innerHTML) nav.innerHTML = menuHtml();
    MENU.forEach(function (g) { g.items.forEach(function (it) {
      var b = $('[data-menu-go="' + it.area + '"]', nav), src = it.showIf && $(it.showIf);
      b.parentNode.hidden = !!it.showIf && (!src || src.hidden);
      if (it.area === currentArea) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
    }); });
    var n = BL.slipStore ? BL.slipStore.legs.length : 0, slipBtn = $('[data-menu-go="slip"]', nav);
    $('[data-menu-count]', nav).textContent = String(n);
    slipBtn.setAttribute('aria-label', 'Bet Slip, ' + n + (n === 1 ? ' practice leg' : ' practice legs'));
    hideTip();
    menuReturn = $('#menu-btn');
    $('#menu-backdrop').hidden = false;
    void $('#menu-panel').offsetWidth; // start the slide-in from off-screen
    $('#menu-backdrop').classList.add('is-open');
    $('#menu-btn').setAttribute('aria-expanded', 'true');
    document.body.classList.add('menu-open');
    $('#menu-panel').focus();
  }
  function closeMenu() {
    $('#menu-backdrop').classList.remove('is-open');
    $('#menu-backdrop').hidden = true;
    $('#menu-btn').setAttribute('aria-expanded', 'false');
    document.body.classList.remove('menu-open');
    if (menuReturn) menuReturn.focus();
  }
  function goArea(area) {
    closeMenu();
    if (area === 'slip') return openSheet({ type: 'slip' }, $('#menu-btn'));
    if (area === 'calc') return selectTab('calculators');
    selectTab(area === 'parlay' ? 'practice' : area);
    if (area === 'parlay') {
      currentArea = 'parlay';
      $('#screen-practice').scrollIntoView({ block: 'start' });
    }
  }

  // ---------- Calculators tab: odds and stake sliders ----------
  var SLIDER_ODDS = [];
  (function () { var o; for (o = -300; o <= -105; o += 5) SLIDER_ODDS.push(o); for (o = 100; o <= 300; o += 5) SLIDER_ODDS.push(o); })();
  var CHEAT = [-200, -150, -120, -115, -110, 100, 120, 150, 200];

  function fill(input) {
    var pct = (input.value - input.min) / (input.max - input.min) * 100;
    input.style.setProperty('--fill', pct + '%');
  }
  function updateSliders() {
    var oi = $('#sl-odds'), si = $('#sl-stake');
    if (!oi) return;
    var odds = SLIDER_ODDS[+oi.value], stake = +si.value;
    var r = BL.odds.calculate(String(odds), String(stake));
    var o = BL.odds.formatOdds(odds), st = '$' + stake;
    $('#ro-odds').textContent = o; $('#sl-odds-v').textContent = o; oi.setAttribute('aria-valuetext', o);
    $('#sl-stake-v').textContent = st; si.setAttribute('aria-valuetext', st);
    $('#ro-be').textContent = BL.odds.formatPct(r.breakEven);
    $('#ro-pay').textContent = BL.odds.formatMoney(r.total);
    $('#sl-sentence').textContent = r.sentence;
    fill(oi); fill(si);
    document.querySelectorAll('#be-table tr[data-odds]').forEach(function (tr) { tr.classList.toggle('on', +tr.getAttribute('data-odds') === odds); });
  }
  // Puts the odds slider on a given price (e.g. +150 from Learn's "Try the calculator"). Ignored if the slider has no such stop.
  function setSliderOdds(odds) {
    var oi = $('#sl-odds'), i = SLIDER_ODDS.indexOf(odds);
    if (!oi || i < 0) return;
    oi.value = i;
    updateSliders();
  }
  function initSliders() {
    var oi = $('#sl-odds');
    if (!oi) return;
    oi.max = SLIDER_ODDS.length - 1; oi.value = SLIDER_ODDS.indexOf(-110);
    $('#ro-odds-l').innerHTML = BL.render.term('odds', 'Odds');
    $('#ro-be-l').innerHTML = BL.render.term('break-even', 'Must win');
    $('#ro-pay-l').innerHTML = BL.render.term('payout', 'Payout');
    $('#be-table').innerHTML = '<thead><tr><th>' + BL.render.term('odds', 'Odds') + '</th><th>' + BL.render.term('break-even', 'Must win') + '</th><th>Profit on $100</th></tr></thead><tbody>' +
      CHEAT.map(function (x) {
        return '<tr data-odds="' + x + '"><td class="num">' + BL.odds.formatOdds(x) + '</td><td class="num be">' + BL.odds.formatPct(BL.odds.breakEven(x)) +
          '</td><td class="num">' + BL.odds.formatMoney(BL.odds.profit(x, 100)) + '</td></tr>';
      }).join('') + '</tbody>';
    updateSliders();
  }

  // ---------- Glossary tab: one search for lessons and words (spec E13; myths plug in later) ----------
  function plural(n, one) { return n + ' ' + one + (n === 1 ? '' : 's'); }
  function renderGlossary(query) {
    var esc = BL.render.esc;
    var q = String(query || '').trim();
    // Looked up here, not at load: ui.js loads before lessons.js and library-search.js.
    var r = BL.librarySearch.search(q, { terms: BL.glossary.TERMS, findTerm: BL.glossary.findTerm,
      lessons: BL.lessons ? BL.lessons.LESSONS : [], myths: BL.myths || [] });
    $('#lib-lessons').innerHTML = r.lessons.map(function (l) {
      return '<li><button type="button" class="lib-item" data-lib-lesson="' + esc(l.id) + '"><b>Lesson ' + l.n + ' · ' + esc(l.title) + '</b><span>' + esc(l.snippet) + '</span></button></li>';
    }).join('');
    $('#gloss-list').innerHTML = r.words.map(function (k) {
      var t = BL.glossary.TERMS[k];
      return '<li><button type="button" class="gloss-item" data-open-term="' + k + '"><b>' + esc(t.term) + '</b><span>' + esc(t.short) + '</span></button></li>';
    }).join('');
    $('#lib-myths').innerHTML = r.myths.map(function (m) {
      return '<li><button type="button" class="lib-item" data-lib-myth="' + esc(m.id) + '"><b>' + esc(m.title) + '</b><span>' + esc(m.snippet) + '</span></button></li>';
    }).join('');
    // Empty box = today's page: every word, no headings.
    $('#lib-lessons-head').textContent = 'Lessons (' + r.lessons.length + ')';
    $('#lib-words-head').textContent = 'Words (' + r.words.length + ')';
    $('#lib-myths-head').textContent = 'Myths (' + r.myths.length + ')';
    $('#lib-lessons-group').hidden = !q || !r.lessons.length;
    $('#lib-words-head').hidden = !q || !r.words.length;
    $('#lib-myths-group').hidden = !q || !r.myths.length;
    $('#gloss-empty').hidden = r.total > 0;
    var said = [];
    if (r.lessons.length) said.push(plural(r.lessons.length, 'lesson'));
    if (r.words.length) said.push(plural(r.words.length, 'word'));
    if (r.myths.length) said.push(plural(r.myths.length, 'myth'));
    $('#lib-status').textContent = !q ? '' : (said.length ? said.join(', ') : 'Nothing found');
  }

  // ---------- "What this page does" intros: Hide / Show intro, remembered per page ----------
  var INTRO_KEY = 'fts-intro-hidden-';
  function setIntro(box, open) {
    var btn = $('.intro-toggle', box);
    $('.page-intro-list', box).hidden = !open;
    box.classList.toggle('is-closed', !open);
    btn.setAttribute('aria-expanded', String(open));
    btn.textContent = open ? 'Hide' : 'Show intro';
  }
  function toggleIntro(btn) {
    var box = btn.closest('.page-intro');
    var open = btn.getAttribute('aria-expanded') !== 'true';
    setIntro(box, open);
    try { if (open) localStorage.removeItem(INTRO_KEY + box.getAttribute('data-intro')); else localStorage.setItem(INTRO_KEY + box.getAttribute('data-intro'), '1'); } catch (err) { /* file:// may block storage */ }
  }
  function initIntros() {
    document.querySelectorAll('.page-intro').forEach(function (box) {
      var hidden = false;
      try { hidden = localStorage.getItem(INTRO_KEY + box.getAttribute('data-intro')) === '1'; } catch (err) { hidden = false; }
      setIntro(box, !hidden);
    });
  }

  // ---------- Copy takeaway ----------
  function copyFrom(button) {
    var el = document.getElementById(button.getAttribute('data-copy'));
    var text = el.textContent;
    var status = button.parentNode.querySelector('.copied');
    function done() { status.textContent = 'Copied'; setTimeout(function () { status.textContent = ''; }, 2500); }
    function fallback() {
      var ta = document.createElement('textarea');
      ta.value = text; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      var ok = false;
      try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
      document.body.removeChild(ta);
      if (ok) return done();
      // Last resort: select the sentence so the user can copy it by hand.
      var range = document.createRange(); range.selectNodeContents(el);
      var sel = window.getSelection(); sel.removeAllRanges(); sel.addRange(range);
      status.textContent = 'Selected. Press Ctrl+C or Cmd+C (or long-press, then Copy).';
    }
    if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(text).then(done, fallback);
    else fallback();
  }

  // ---------- Bottom sheet (help, words, calculator) ----------
  var sheet = { history: [], returnFocus: null };
  var customSheets = {}; // other files add sheet views (slip-ui.js: the slip and the practice ticket)
  function registerSheet(type, fns) { customSheets[type] = fns; }
  function currentView() { return $('#sheet-backdrop').hidden ? null : sheet.history[sheet.history.length - 1] || null; }

  function openSheet(view, fromEl) {
    var backdrop = $('#sheet-backdrop');
    if (backdrop.hidden) { sheet.history = []; sheet.returnFocus = fromEl || document.activeElement; }
    sheet.history.push(view);
    renderSheet();
    backdrop.hidden = false;
    document.body.classList.add('sheet-open');
    $('#sheet').focus();
  }

  function renderSheet() {
    var view = sheet.history[sheet.history.length - 1];
    var body = '';
    if (view.type === 'term') body = BL.render.renderHelpEntry(view.key);
    else if (view.type === 'help') body = helpPanelHtml();
    else if (view.type === 'calc') body = calcHtml();
    else if (view.type === 'disclaimer') body = disclaimerHtml();
    else if (customSheets[view.type]) body = customSheets[view.type].html(view);
    $('#sheet-back').hidden = sheet.history.length < 2;
    $('#sheet-body').innerHTML = body;
    if (view.type === 'calc') updateCalc();
    if (customSheets[view.type] && customSheets[view.type].after) customSheets[view.type].after(view);
  }

  function closeSheet() {
    $('#sheet-backdrop').hidden = true;
    document.body.classList.remove('sheet-open');
    sheet.history = [];
    if (sheet.returnFocus && document.contains(sheet.returnFocus)) sheet.returnFocus.focus();
  }

  function helpPanelHtml() {
    return '<h2 class="sheet-title" id="sheet-title">Help</h2>' +
      '<form id="ask-form" class="ask"><label for="ask-input" class="eyebrow">Ask</label>' +
      '<div class="ask-row"><input id="ask-input" type="text" autocomplete="off" placeholder="e.g. what does over 62.5 mean?">' +
      '<button type="submit" class="btn btn-primary">Ask</button></div></form>' +
      '<div id="ask-answer" aria-live="polite"></div>' +
      '<button type="button" class="btn btn-secondary full" data-open-calc>Open the % odds calculator</button>' +
      '<h3 class="eyebrow">Words</h3>' + BL.render.renderWordsList();
  }

  // Full disclaimer: same text as the 21+ screen (#disclaimer-text), plus data credits.
  function disclaimerHtml() {
    return '<h2 class="sheet-title" id="sheet-title">Disclaimer</h2>' +
      '<div class="disclaimer-text small">' + $('#disclaimer-text').innerHTML + '</div>' +
      '<h3 class="eyebrow">Data</h3>' +
      '<p class="disclaimer-text small">Stats, schedules and game lines: nflverse (CC BY 4.0), ' +
      '<a href="https://github.com/nflverse" target="_blank" rel="noopener">https://github.com/nflverse</a>. ' +
      'Player prop prices: EndzoneAPI. ' +
      'Weather: <a href="https://open-meteo.com" target="_blank" rel="noopener">Open-Meteo</a>. ' +
      'Live scores on the public site: <a href="https://www.espn.com" target="_blank" rel="noopener">ESPN</a>.</p>';
  }

  function answerAsk(q) {
    var key = BL.glossary.findTerm(q);
    var box = $('#ask-answer');
    box.innerHTML = key
      ? '<div class="answer">' + BL.render.renderHelpEntry(key).replace('id="sheet-title"', '') + '</div>'
      : '<p class="answer">I don\'t have that word yet. Try a word from the list below, like "push" or "break-even".</p>';
  }

  // ---------- % odds calculator ----------
  function calcHtml() {
    return '<h2 class="sheet-title" id="sheet-title">Odds calculator</h2>' +
      '<div class="field"><span id="lbl-odds">' + BL.render.term('odds', 'Odds') + '</span>' +
      '<input id="calc-odds" aria-labelledby="lbl-odds" type="text" inputmode="text" autocomplete="off" value="-110"></div>' +
      '<div class="field"><span id="lbl-stake">' + BL.render.term('stake', 'Stake') + ' ($)</span>' +
      '<input id="calc-stake" aria-labelledby="lbl-stake" type="text" inputmode="decimal" autocomplete="off" value="100"></div>' +
      '<div id="calc-out" aria-live="polite"></div>';
  }

  function updateCalc() {
    var r = BL.odds.calculate($('#calc-odds').value, $('#calc-stake').value);
    var out = $('#calc-out');
    if (!r.ok) { out.innerHTML = '<p class="import-msg error">' + BL.render.esc(r.error) + '</p>'; return; }
    out.innerHTML = '<dl class="calc-results">' +
      '<div><dt>Must win ' + BL.render.helpQ('break-even') + '</dt><dd class="num be">' + BL.odds.formatPct(r.breakEven) + '</dd></div>' +
      '<div><dt>' + BL.render.term('payout', 'Profit if it hits') + '</dt><dd class="num">' + BL.odds.formatMoney(r.profit) + '</dd></div>' +
      '<div><dt>Total back</dt><dd class="num">' + BL.odds.formatMoney(r.total) + '</dd></div></dl>' +
      '<p>' + BL.render.esc(r.sentence) + '</p>';
  }

  // ---------- Tooltip for underlined words ----------
  var tip = { key: null, hideTimer: null, mutedAt: null, mouseAt: null, anchor: null };
  var lastPointer = 'mouse';

  function showTip(el) {
    clearTimeout(tip.hideTimer);
    var key = el.getAttribute('data-term');
    var t = BL.glossary.TERMS[key];
    if (!t) return;
    var box = $('#tooltip');
    box.innerHTML = '<b>' + BL.render.esc(t.term) + '</b> — ' + BL.render.esc(t.short) +
      ' <button type="button" class="tip-more" data-open-term="' + key + '">Tap for more</button>';
    box.hidden = false;
    box.style.maxHeight = ''; box.style.overflowY = ''; box.style.overscrollBehavior = ''; // a scroll-limited box never leaves the next one short (T44)
    if (tip.anchor && tip.anchor !== el) describeByTip(tip.anchor, false);
    describeByTip(el, true); // screen readers read the short meaning with the word (T45)
    tip.key = key; tip.anchor = el;
    var r = el.getBoundingClientRect();
    var w = Math.min(300, document.documentElement.clientWidth - 16);
    box.style.width = w + 'px';
    box.style.left = Math.max(8, Math.min(r.left, document.documentElement.clientWidth - w - 8)) + 'px';
    // On a computer (mouse), open above the word when it fits under the sticky top bar, so the box doesn't cover
    // the next line (T42); else below. Phones and touch (same test as the CSS mouse rule) prefer below, and go above
    // when below would run under the bottom bars (T44). If neither side fits, use the side with more room and scroll.
    var h = box.getBoundingClientRect().height; // measured after the text and width are set
    var bar = document.querySelector('.topbar');
    var barBottom = bar ? Math.max(0, bar.getBoundingClientRect().bottom) : 0;
    var roomAbove = r.top - 6 - barBottom, roomBelow = tipBottomLimit() - (r.bottom + 6);
    var canHover = (!window.matchMedia || window.matchMedia('(hover: hover) and (pointer: fine)').matches) && lastPointer !== 'touch';
    var above;
    if (canHover && h <= roomAbove) above = true;
    else if (h <= roomBelow) above = false;
    else if (h <= roomAbove) above = true;
    else {
      above = roomAbove > roomBelow;
      h = Math.max(0, above ? roomAbove : roomBelow);
      box.style.maxHeight = h + 'px'; box.style.overflowY = 'auto'; box.style.overscrollBehavior = 'contain'; // page behind stays put
    }
    box.style.top = ((above ? r.top - 6 - h : r.bottom + 6) + window.scrollY) + 'px';
  }

  // Bottom of the free band for the meaning box: the window's visible height, or the top of a fixed bottom bar
  // (tab bar, slip dock) that is showing, whichever is higher on screen (T44).
  function tipBottomLimit() {
    var limit = document.documentElement.clientHeight;
    ['.tabbar', '.slip-dock'].forEach(function (sel) {
      var el = document.querySelector(sel);
      if (!el || el.hidden) return;
      var br = el.getBoundingClientRect();
      if (br.height > 0) limit = Math.min(limit, br.top);
    });
    return limit;
  }

  function hideTipSoon() {
    clearTimeout(tip.hideTimer);
    tip.hideTimer = setTimeout(hideTip, 250);
  }

  function hideTip() {
    $('#tooltip').hidden = true; tip.key = null;
    if (tip.anchor) describeByTip(tip.anchor, false);
  }

  // Add or remove only the "tooltip" id in a word's aria-describedby, keeping any other ids it already had (T45).
  function describeByTip(el, on) {
    var ids = (el.getAttribute('aria-describedby') || '').split(/\s+/).filter(function (x) { return x && x !== 'tooltip'; });
    if (on) ids.push('tooltip');
    if (ids.length) el.setAttribute('aria-describedby', ids.join(' ')); else el.removeAttribute('aria-describedby');
  }

  // ---------- Events ----------
  var libOpened = false; // a Glossary search lesson row was just tapped (T32)
  var wordClicked = false; // the last click opened a word's sheet (T52)
  function onClick(e) {
    var afterWord = wordClicked;
    wordClicked = false;
    // The 2nd tap of a double tap on a lesson row lands on the opened lesson; its press would move focus off the
    // title (to the page or a word under the finger). Swallow it and put focus back on the title (T32).
    if (libOpened && e.detail > 1) {
      var title = document.getElementById('lesson-title');
      if (title) title.focus();
      return;
    }
    libOpened = false;
    var t = e.target.closest('button, [data-tab]');
    if (!t) { if (!e.target.closest('#tooltip')) hideTip(); return; }

    if (t.matches('.term, .q')) {
      // 2nd click of a double-click on a menu item or Back lands on a word on the new screen: ignore it. Quick taps
      // from one word to the next still open (T52).
      if (e.detail > 1 && !afterWord) return;
      wordClicked = true;
      var key = t.getAttribute('data-term');
      // On touch, the first tap shows the short tooltip; tapping again (or "Tap for more") opens the sheet.
      hideTip();
      if ($('#sheet-backdrop').hidden) openSheet({ type: 'term', key: key }, t);
      else { sheet.history.push({ type: 'term', key: key }); renderSheet(); }
      return;
    }
    if (t.matches('[data-lib-lesson]')) {
      if (e.detail > 1) return; // 2nd tap of a double tap would land on the lesson screen
      selectTab('start');
      if (BL.learnNav) BL.learnNav.open(t.getAttribute('data-lib-lesson'));
      libOpened = true;
      return;
    }
    if (t.matches('[data-open-term]')) {
      if (e.detail > 1) return; // 2nd tap of a double tap lands on the word in the same spot on the new sheet (T49)
      var k = t.getAttribute('data-open-term');
      var anchor = t.matches('.gloss-item, .word') ? t : tip.anchor;
      hideTip();
      if ($('#sheet-backdrop').hidden) openSheet({ type: 'term', key: k }, anchor);
      else { sheet.history.push({ type: 'term', key: k }); renderSheet(); $('#sheet').focus(); }
      return;
    }
    if (t.matches('[data-open-calc]')) {
      if (e.detail > 1) return; // 2nd click of a double-click on Back (from a word opened in Help) lands here at 390px (T53)
      sheet.history.push({ type: 'calc' }); renderSheet(); return;
    }
    if (t.id === 'menu-btn') return menuOpen() ? closeMenu() : openMenu();
    if (t.id === 'menu-close') {
      if (e.detail > 1) return; // 2nd click of a double-click on the menu button lands on the menu's close button at small widths (T51)
      return closeMenu();
    }
    if (t.matches('[data-menu-go]')) return goArea(t.getAttribute('data-menu-go'));
    if (t.matches('.more-btn')) return BL.render.toggleMore(t, document);
    if (t.matches('.intro-toggle')) return toggleIntro(t);
    if (t.matches('.tab, .seg')) return selectTab(t.getAttribute('data-tab'));
    if (t.matches('.brand-link')) return selectTab('learn');
    if (t.matches('[data-go-tab]')) {
      if (e.detail > 1) return; // 2nd tap of a double tap on "Back to Betting 101" lands here when the list redraws (T23)
      selectTab(t.getAttribute('data-go-tab'));
      if (t.hasAttribute('data-odds')) setSliderOdds(Number(t.getAttribute('data-odds')));
      return;
    }
    if (t.matches('.expand')) {
      var open = t.getAttribute('aria-expanded') === 'true';
      t.setAttribute('aria-expanded', String(!open));
      t.textContent = open ? 'Show price & evidence' : 'Hide price & evidence';
      document.getElementById(t.getAttribute('aria-controls')).hidden = open;
      return;
    }
    if (t.matches('.copy')) return copyFrom(t);
    if (t.id === 'btn-demo') return loadDemo();
    if (t.id === 'btn-real') { showReal(); setImportMessage('', false); return; }
    if (t.id === 'btn-paste') {
      var box = $('#import-box'); box.hidden = !box.hidden;
      t.setAttribute('aria-expanded', String(!box.hidden));
      if (!box.hidden) $('#import-text').focus();
      return;
    }
    if (t.id === 'btn-import') return importPasted();
    if (t.id === 'fab-help') return openSheet({ type: 'help' }, t);
    if (t.id === 'fab-calc') return openSheet({ type: 'calc' }, t);
    if (t.id === 'btn-disclaimer') return openSheet({ type: 'disclaimer' }, t);
    if (t.id === 'sheet-close') {
      if (e.detail > 1) return; // 2nd tap of a double tap on a word (e.g. "betting lines") lands on Close (T51)
      return closeSheet();
    }
    if (t.id === 'sheet-back') {
      if (e.detail > 1) return; // 2nd tap of a double tap on a word (e.g. "Odds" in the calculator) lands on Back (T50)
      sheet.history.pop(); renderSheet(); $('#sheet').focus(); return;
    }
    if (t.id === 'tip-ok') { $('#first-tip').hidden = true; try { localStorage.setItem('fts-tip-dismissed', '1'); } catch (err) { /* file:// may block storage */ } }
  }

  function onKeydown(e) {
    if (e.key === 'Escape') {
      // When the sheet goes away the browser re-sends "mouse over" for the word still under the pointer; keep the
      // hover box shut until the mouse really moves (T29).
      tip.mutedAt = tip.mouseAt;
      if (!$('#tooltip').hidden) { hideTip(); return; }
      if (menuOpen()) { closeMenu(); return; }
      // Focus goes back to the word, which would re-show its tooltip; Escape means "close", so keep it hidden (T29).
      if (!$('#sheet-backdrop').hidden) { closeSheet(); hideTip(); }
      return;
    }
    // Keep Tab focus inside the open menu or sheet.
    var box = menuOpen() ? $('#menu-panel') : !$('#sheet-backdrop').hidden ? $('#sheet') : null;
    if (e.key === 'Tab' && box) {
      var f = Array.prototype.filter.call(box.querySelectorAll('button, input, [tabindex="0"]'), function (x) { return !x.hidden && x.offsetParent !== null; });
      if (!f.length) return;
      var first = f[0], last = f[f.length - 1];
      if (e.shiftKey && (document.activeElement === first || document.activeElement === box)) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  }

  function init() {
    document.addEventListener('click', onClick);
    document.addEventListener('keydown', onKeydown);
    document.addEventListener('pointerdown', function (e) { lastPointer = e.pointerType || 'mouse'; }, true);
    document.addEventListener('mousemove', function (e) { tip.mouseAt = e.clientX + ',' + e.clientY; }, true);
    document.addEventListener('wheel', function () { tip.mutedAt = null; }, { capture: true, passive: true }); // scrolling is real movement too
    document.addEventListener('mouseover', function (e) {
      if (tip.mutedAt) { if (tip.mutedAt === e.clientX + ',' + e.clientY) return; tip.mutedAt = null; }
      var t = e.target.closest('.term'); if (t) showTip(t); else if (e.target.closest('#tooltip')) clearTimeout(tip.hideTimer);
    });
    document.addEventListener('mouseout', function (e) { if (e.target.closest('.term, #tooltip')) hideTipSoon(); });
    document.addEventListener('focusin', function (e) {
      if (e.target.matches('.term') && lastPointer !== 'touch') showTip(e.target);
      else if (!e.target.closest('#tooltip')) hideTip();
    });
    document.addEventListener('input', function (e) {
      if (e.target.id === 'calc-odds' || e.target.id === 'calc-stake') updateCalc();
      else if (e.target.id === 'sl-odds' || e.target.id === 'sl-stake') updateSliders();
      else if (e.target.id === 'gloss-search') renderGlossary(e.target.value);
    });
    document.addEventListener('submit', function (e) {
      if (e.target.id === 'ask-form') { e.preventDefault(); answerAsk($('#ask-input').value); }
    });
    // e.detail > 1: the 2nd click of a double-click on a word can land on the dimmed area round the new sheet (T50).
    $('#sheet-backdrop').addEventListener('click', function (e) { if (e.target.id === 'sheet-backdrop' && e.detail <= 1) closeSheet(); });
    // e.detail > 1: the 2nd click of a double-click on the menu button lands on the menu's dimmed area (T51).
    $('#menu-backdrop').addEventListener('click', function (e) { if (e.target.id === 'menu-backdrop' && e.detail <= 1) closeMenu(); });

    var dismissed = false;
    try { dismissed = localStorage.getItem('fts-tip-dismissed') === '1'; } catch (err) { dismissed = false; }
    $('#first-tip').hidden = dismissed;
    initIntros();
    if (window.BL_PUBLIC && window.BL_PUBLIC.prices === false) {
      // Public version without prices: no price cards on open. The tip, the made-up demo (button) and every word's meaning stay.
      var note = document.createElement('p');
      note.className = 'honest public-note';
      note.textContent = 'Prices aren\'t shown on the public version.';
      $('#cards').parentNode.insertBefore(note, $('#cards'));
    } else if (window.BL_DATA && window.BL_DATA.realProps) showReal();
    else loadDemo();
    setImportMessage('', false);
    initSliders();
    renderGlossary('');
    selectTab('learn');
  }

  BL.ui = { selectTab: selectTab, openSheet: openSheet, closeSheet: closeSheet, renderSheet: renderSheet, registerSheet: registerSheet, currentView: currentView };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();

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

  // ---------- Tabs ----------
  function selectTab(name) {
    document.querySelectorAll('.tab').forEach(function (t) {
      var on = t.getAttribute('data-tab') === name;
      if (on) t.setAttribute('aria-current', 'page'); else t.removeAttribute('aria-current');
    });
    document.querySelectorAll('.screen').forEach(function (s) { s.hidden = s.id !== 'screen-' + name; });
    window.scrollTo(0, 0);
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
    $('#sheet-back').hidden = sheet.history.length < 2;
    $('#sheet-body').innerHTML = body;
    if (view.type === 'calc') updateCalc();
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
  var tip = { key: null, hideTimer: null };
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
    tip.key = key; tip.anchor = el;
    var r = el.getBoundingClientRect();
    var w = Math.min(300, document.documentElement.clientWidth - 16);
    box.style.width = w + 'px';
    box.style.left = Math.max(8, Math.min(r.left, document.documentElement.clientWidth - w - 8)) + 'px';
    box.style.top = (r.bottom + window.scrollY + 6) + 'px';
  }

  function hideTipSoon() {
    clearTimeout(tip.hideTimer);
    tip.hideTimer = setTimeout(hideTip, 250);
  }

  function hideTip() { $('#tooltip').hidden = true; tip.key = null; }

  // ---------- Events ----------
  function onClick(e) {
    var t = e.target.closest('button, [data-tab]');
    if (!t) { if (!e.target.closest('#tooltip')) hideTip(); return; }

    if (t.matches('.term, .q')) {
      var key = t.getAttribute('data-term');
      // On touch, the first tap shows the short tooltip; tapping again (or "Tap for more") opens the sheet.
      if (t.matches('.term') && lastPointer === 'touch' && e.detail !== 0 && tip.key !== key) { showTip(t); return; }
      hideTip();
      if ($('#sheet-backdrop').hidden) openSheet({ type: 'term', key: key }, t);
      else { sheet.history.push({ type: 'term', key: key }); renderSheet(); }
      return;
    }
    if (t.matches('[data-open-term]')) {
      var k = t.getAttribute('data-open-term');
      var anchor = tip.anchor;
      hideTip();
      if ($('#sheet-backdrop').hidden) openSheet({ type: 'term', key: k }, anchor);
      else { sheet.history.push({ type: 'term', key: k }); renderSheet(); $('#sheet').focus(); }
      return;
    }
    if (t.matches('[data-open-calc]')) { sheet.history.push({ type: 'calc' }); renderSheet(); return; }
    if (t.matches('.tab')) return selectTab(t.getAttribute('data-tab'));
    if (t.matches('.expand')) {
      var open = t.getAttribute('aria-expanded') === 'true';
      t.setAttribute('aria-expanded', String(!open));
      t.textContent = open ? 'Show price & evidence' : 'Hide price & evidence';
      document.getElementById(t.getAttribute('aria-controls')).hidden = open;
      return;
    }
    if (t.matches('.copy')) return copyFrom(t);
    if (t.id === 'btn-demo') return loadDemo();
    if (t.id === 'btn-paste') {
      var box = $('#import-box'); box.hidden = !box.hidden;
      t.setAttribute('aria-expanded', String(!box.hidden));
      if (!box.hidden) $('#import-text').focus();
      return;
    }
    if (t.id === 'btn-import') return importPasted();
    if (t.id === 'fab-help') return openSheet({ type: 'help' }, t);
    if (t.id === 'fab-calc') return openSheet({ type: 'calc' }, t);
    if (t.id === 'sheet-close') return closeSheet();
    if (t.id === 'sheet-back') { sheet.history.pop(); renderSheet(); $('#sheet').focus(); return; }
    if (t.id === 'tip-ok') { $('#first-tip').hidden = true; try { localStorage.setItem('fts-tip-dismissed', '1'); } catch (err) { /* file:// may block storage */ } }
  }

  function onKeydown(e) {
    if (e.key === 'Escape') {
      if (!$('#tooltip').hidden) { hideTip(); return; }
      if (!$('#sheet-backdrop').hidden) closeSheet();
      return;
    }
    // Keep Tab focus inside the open sheet.
    if (e.key === 'Tab' && !$('#sheet-backdrop').hidden) {
      var f = Array.prototype.filter.call($('#sheet').querySelectorAll('button, input, [tabindex="0"]'), function (x) { return !x.hidden && x.offsetParent !== null; });
      if (!f.length) return;
      var first = f[0], last = f[f.length - 1];
      if (e.shiftKey && (document.activeElement === first || document.activeElement === $('#sheet'))) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  }

  function init() {
    document.addEventListener('click', onClick);
    document.addEventListener('keydown', onKeydown);
    document.addEventListener('pointerdown', function (e) { lastPointer = e.pointerType || 'mouse'; }, true);
    document.addEventListener('mouseover', function (e) { var t = e.target.closest('.term'); if (t) showTip(t); else if (e.target.closest('#tooltip')) clearTimeout(tip.hideTimer); });
    document.addEventListener('mouseout', function (e) { if (e.target.closest('.term, #tooltip')) hideTipSoon(); });
    document.addEventListener('focusin', function (e) {
      if (e.target.matches('.term') && lastPointer !== 'touch') showTip(e.target);
      else if (!e.target.closest('#tooltip')) hideTip();
    });
    document.addEventListener('input', function (e) { if (e.target.id === 'calc-odds' || e.target.id === 'calc-stake') updateCalc(); });
    document.addEventListener('submit', function (e) {
      if (e.target.id === 'ask-form') { e.preventDefault(); answerAsk($('#ask-input').value); }
    });
    $('#sheet-backdrop').addEventListener('click', function (e) { if (e.target.id === 'sheet-backdrop') closeSheet(); });

    var dismissed = false;
    try { dismissed = localStorage.getItem('fts-tip-dismissed') === '1'; } catch (err) { dismissed = false; }
    $('#first-tip').hidden = dismissed;
    loadDemo();
    setImportMessage('', false);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();

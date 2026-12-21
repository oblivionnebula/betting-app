// Browser wiring for the practice slip: "+" on game lines, the Slip pill and sheet, the practice ticket
// (on screen, as a picture, as text) and Progress → Tickets. Logic lives in slip.js.
// Practice only: no real bets, no money, no sportsbook. Text a user typed goes through esc(), textContent or canvas fillText.
(function () {
  'use strict';
  var BL = window.BL;
  var $ = function (sel, el) { return (el || document).querySelector(sel); };
  var S = BL.slip, store = BL.slipStore, esc = BL.render.esc, term = BL.render.term;
  var money = BL.parlay.formatMoney, pct = BL.odds.formatPct, fmtOdds = BL.odds.formatOdds;
  var STATUS = { pending: 'Pending', partial: 'Partly graded', won: 'Won', lost: 'Lost', push: 'Push' };

  // ---- Saved tickets: localStorage when the browser allows it, otherwise memory for this visit ----
  var storage = null;
  try { storage = window.localStorage; } catch (e) { storage = null; }
  var loaded = S.loadTickets(storage);
  var tickets = loaded.tickets, stored = loaded.ok, confirming = null;
  // Practice journal (T40/T41): what's typed in the two note boxes, kept here so a re-drawn slip doesn't lose it.
  var NOTE_KEYS = ['why', 'risk'], draft = { why: '', risk: '' };
  var listeners = [];
  // Every change to the saved list also tells Our Slip (our-slip.js), which shares this same array.
  function persist() {
    stored = S.saveTickets(storage, tickets);
    listeners.slice().forEach(function (fn) { try { fn(); } catch (e) { /* keep going */ } });
  }
  function findTicket(no) { for (var i = 0; i < tickets.length; i++) if (tickets[i].no === no) return tickets[i]; return null; }

  // ---- Games and final scores ----
  function allGames() { var d = window.BL_DATA || {}; return (d.upcoming || []).concat(d.lastweek || []); }
  function gameById(id) { var g = allGames(); for (var i = 0; i < g.length; i++) if (g[i].id === id) return g[i]; return null; }
  // Final score from the live feed (database or ESPN, status final only), else from the app's own data.
  function finalFor(id) {
    var f = BL.live && BL.live.finalScore ? BL.live.finalScore(id) : null;
    if (f) return f;
    var g = gameById(id);
    return g && g.final && typeof g.final.away === 'number' && typeof g.final.home === 'number' ? g.final : null;
  }

  function oddsWithPct(o) {
    return term(o < 0 ? 'minus-odds' : 'plus-odds', fmtOdds(o), 'num odds') + ' ' + term('break-even', pct(BL.odds.breakEven(o)), 'num be');
  }
  function plainOdds(o) { return '<span class="num">' + fmtOdds(o) + '</span> <span class="num be">' + pct(BL.odds.breakEven(o)) + '</span>'; }
  function signedMoney(n) { var r = Math.round(n * 100) / 100; return (r > 0 ? '+' : r < 0 ? '−' : '') + money(Math.abs(r)); }

  // ---- Pill + toast ----
  var toastTimer = null;
  // The dock (a band above the tab bar) only shows while there is a slip or a message.
  function updateDock() { $('#slip-dock').hidden = store.legs.length === 0 && !$('#slip-toast').textContent; }
  function toast(text, isError) {
    var el = $('#slip-toast');
    el.textContent = text;
    el.classList.toggle('error', !!isError);
    updateDock();
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.textContent = ''; updateDock(); }, 3500);
  }
  function updatePill() {
    var n = store.legs.length;
    $('#slip-pill').hidden = n === 0;
    $('#slip-count').textContent = String(n);
    $('#slip-pill').setAttribute('aria-label', 'Open slip: ' + n + (n === 1 ? ' leg' : ' legs'));
    document.body.classList.toggle('has-slip', n > 0);
    updateDock();
  }
  function addKey(b) { return b.getAttribute('data-slip-game') + '|' + b.getAttribute('data-slip-market') + '|' + b.getAttribute('data-slip-side'); }
  function syncAddButtons() {
    document.querySelectorAll('.slip-add').forEach(function (b) { b.classList.toggle('is-in', store.has(addKey(b))); });
  }
  function addLine(btn) {
    var g = gameById(btn.getAttribute('data-slip-game'));
    var leg = g ? S.lineLeg(g, btn.getAttribute('data-slip-market'), btn.getAttribute('data-slip-side')) : null;
    var err = store.add(leg);
    var n = store.legs.length;
    toast(err || 'Added ' + leg.label + '. ' + n + (n === 1 ? ' leg' : ' legs') + ' in your slip.', !!err);
  }

  // ---- Slip sheet ----
  function mode() { return store.legs.length < 2 ? 'singles' : store.mode; }

  // Plain view first ("Bet $100 → could win $X" + a chance word); combined odds, % and the math sit in "Show me more".
  function slipOutHtml() {
    var m = mode(), r = S.slipResult(store.legs, m, store.stake);
    if (!r.ok) return '<p class="import-msg error">' + esc(r.error) + '</p>';
    var top = m === 'parlay'
      ? '<p class="slip-plain">Bet <b class="num">' + esc(BL.plain.money(r.stake)) + '</b> \u2192 could win <b class="num">' + esc(BL.plain.money(r.profit)) + '</b></p>' +
        '<p class="slip-chance">Chance: <b>' + esc(BL.plain.chanceWord(r.breakEven)) + '</b> (all ' + store.legs.length + ' must win)</p>'
      : '<p class="slip-plain">Bet <b class="num">' + esc(BL.plain.money(r.stake)) + '</b> on each \u2192 could win <b class="num">' + esc(BL.plain.money(r.profit)) + '</b> if all win</p>';
    var legOdds = '<p class="small">Each leg\'s price:</p><ul class="plain small slip-leg-odds">' + store.legs.map(function (l) {
      return '<li>' + esc(l.label) + ': ' + oddsWithPct(l.odds) + '</li>';
    }).join('') + '</ul>';
    var warn = '';
    if (m === 'parlay' && r.sameGame.length) {
      warn = '<div class="warn-box" role="note"><p><b>' + term('correlation', 'Same-game legs') + '</b>: ' +
        r.sameGame.map(function (g) { return esc(g.game) + ' (' + g.count + ' legs)'; }).join(', ') + '</p>' +
        '<p>' + esc(BL.parlayView.CORRELATION_WARNING) + '</p></div>';
    }
    return top + warn + BL.render.moreHtml(BL.render.moreId('slip-details'), slipDetailHtml(m, r) + legOdds);
  }

  function slipDetailHtml(m, r) {
    var h = '';
    if (m === 'parlay') {
      h += '<dl class="calc-results slip-results">' +
        '<div><dt>' + term('combined-odds', 'Combined odds') + '</dt><dd class="num">' + BL.parlay.formatAmerican(r.american) + '</dd></div>' +
        '<div><dt>Needs to win ' + BL.render.helpQ('break-even') + '</dt><dd class="num be">' + pct(r.breakEven, 2) + '</dd></div>' +
        '<div><dt>' + term('payout', 'Payout') + '</dt><dd class="num">' + money(r.total) + '</dd></div>' +
        '<div><dt>Profit</dt><dd class="num">' + money(r.profit) + '</dd></div></dl>';
      h += '<p>All ' + store.legs.length + ' legs must win. Risk <span class="num">' + money(r.stake) + '</span> (pretend) to get back <span class="num">' +
        money(r.total) + '</span>. It needs to hit more than <span class="num">' + pct(r.breakEven, 2) + '</span> of the time to break even.</p>';
      return h;
    }
    h += '<ul class="slip-singles">' + store.legs.map(function (l, i) {
      return '<li><span>' + esc(l.label) + '</span><span class="num">+' + money(r.per[i].profit) + '</span></li>';
    }).join('') + '</ul>';
    h += '<dl class="calc-results slip-results">' +
      '<div><dt>Total ' + term('stake', 'stake') + '</dt><dd class="num">' + money(r.totalStake) + '</dd></div>' +
      '<div><dt>Profit if all win</dt><dd class="num">' + money(r.profit) + '</dd></div>' +
      '<div><dt>' + term('payout', 'Total back') + '</dt><dd class="num">' + money(r.total) + '</dd></div></dl>';
    h += '<p class="small">Each single is its own bet: <span class="num">' + money(r.stake) + '</span> on each, and each one only needs to beat its own % above.</p>';
    return h;
  }

  function slipHtml() {
    var legs = store.legs, n = legs.length, m = mode();
    var h = '<h2 class="sheet-title" id="sheet-title">Your practice slip</h2><p class="small">Simulated. No real bets, no money, no sportsbook.</p>';
    if (!n) return h + '<p class="empty slip-empty">Your slip is empty. Tap + on any game to add a practice pick.</p>';
    h += '<ol class="legs slip-legs">' + legs.map(function (l) {
      return '<li class="leg"><p class="leg-title">' + legLabel(l) + '</p>' + (l.game ? '<p class="small">' + esc(l.game) + '</p>' : '') +
        '<div class="slip-leg-row"><p class="price">$100 wins <b class="num">' + esc(BL.plain.winOn(l.odds)) + '</b> <span class="chance">' + esc(BL.plain.chanceOfOdds(l.odds)) + '</span></p>' +
        '<button type="button" class="btn btn-ghost slip-remove" data-leg="' + esc(l.id) + '" aria-label="Remove ' + esc(l.label) + '">Remove</button></div></li>';
    }).join('') + '</ol>';
    h += '<div class="seg-row" role="group" aria-label="Bet type">' +
      '<button type="button" class="mode-btn" data-mode="singles" aria-pressed="' + (m === 'singles') + '">Single bets</button>' +
      '<button type="button" class="mode-btn" data-mode="parlay" aria-pressed="' + (m === 'parlay') + '"' + (n < 2 ? ' disabled' : '') + '>' + 'Parlay</button></div>';
    if (n < 2) h += '<p class="small">A ' + term('parlay', 'parlay') + ' needs 2 or more legs.</p>';
    h += '<div class="field"><label for="slip-stake">' + (m === 'parlay' ? 'Stake' : 'Stake on each bet') + ' ($1–$1,000, pretend money)</label>' +
      '<input id="slip-stake" type="text" inputmode="decimal" autocomplete="off" value="' + esc(store.stake) + '"></div>';
    h += '<div id="slip-out" aria-live="polite">' + slipOutHtml() + '</div>';
    h += BL.render.learnBox('<p>' + esc(S.HONEST) + '</p>', 'What this means', 'slip-honest');
    h += noteFieldsHtml();
    h += '<div class="slip-actions"><button type="button" id="slip-make" class="btn btn-primary">Make my ticket</button>' +
      '<button type="button" id="slip-clear" class="btn btn-secondary">Clear</button></div>' +
      '<p id="slip-msg" class="import-msg" role="status" aria-live="polite"></p>';
    return h;
  }

  // Two optional note boxes (Why I like it at this price / What could go wrong), each with an "N/200" counter.
  function noteFieldsHtml() {
    return '<div class="slip-notes" role="group" aria-labelledby="slip-notes-title"><p class="eyebrow" id="slip-notes-title">Practice journal</p>' +
      '<p class="small" id="slip-notes-hint">Optional. Saved on the ticket so you can look back after the game. You can\'t change it later.</p>' +
      NOTE_KEYS.map(function (k) {
        var id = 'slip-note-' + k, v = draft[k];
        return '<div class="field"><label for="' + id + '">' + esc(S.NOTE_LABELS[k]) + '</label>' +
          '<textarea id="' + id + '" class="slip-note" data-note="' + k + '" rows="2" maxlength="' + S.NOTE_MAX + '" autocomplete="off" aria-describedby="slip-notes-hint ' + id + '-count">' +
          esc(v) + '</textarea><p class="small num note-count" id="' + id + '-count">' + noteCountText(v) + '</p></div>';
      }).join('') + '</div>';
  }
  // Counts the way cleanNote() does (string length, so an emoji counts as 2).
  function noteCountText(v) { return v.length + '/' + S.NOTE_MAX; }
  // One line only: line breaks (with the spaces/tabs around them) become one space.
  var BREAKS = /[ \t]*(\r\n?|\n)+[ \t]*/g;
  function oneLineNote(v) { return v.replace(BREAKS, ' '); }
  // Never past NOTE_MAX (counted like cleanNote()), never half an emoji (surrogate pair).
  function capNote(v) {
    v = oneLineNote(v);
    if (v.length <= S.NOTE_MAX) return v;
    v = v.slice(0, S.NOTE_MAX);
    return /[\uD800-\uDBFF]$/.test(v) ? v.slice(0, -1) : v;
  }
  function onNoteInput(el) {
    var v = capNote(el.value);
    if (v !== el.value) {
      // Keep the cursor where it was, moved back by whatever was taken out before it.
      var a = el.selectionStart, b = el.selectionEnd, raw = el.value;
      el.value = v;
      if (typeof a === 'number' && typeof b === 'number') {
        var at = function (i) { return Math.min(oneLineNote(raw.slice(0, i)).length, v.length); };
        try { el.setSelectionRange(at(a), at(b)); } catch (e) { /* not focused */ }
      }
    }
    draft[el.getAttribute('data-note')] = v;
    $('#' + el.id + '-count').textContent = noteCountText(v);
  }

  // "What I wrote": built only from noteLines() (cleaned, filled-in notes), each line escaped. '' when there's no note.
  function notesHtml(t) {
    var lines = S.noteLines(t);
    if (!lines.length) return '';
    return '<div class="tk-notes"><p class="tk-notes-title">' + esc(S.NOTE_HEADING) + '</p><ul>' + lines.map(function (line) {
      var label = '';
      NOTE_KEYS.forEach(function (k) { var p = S.NOTE_LABELS[k] + ': '; if (!label && line.indexOf(p) === 0) label = p; });
      return '<li>' + (label ? '<span class="tk-note-label">' + esc(label) + '</span>' + esc(line.slice(label.length)) : esc(line)) + '</li>';
    }).join('') + '</ul></div>';
  }

  // "DEN −4.5" with the team code as a team-color badge (same text). Labels without a team stay plain.
  function legLabel(l) {
    var t = typeof l.team === 'string' ? l.team : '', b = t && BL.teams ? BL.teams.badgeHtml(t, { text: true }) : '';
    return b && l.label.indexOf(t + ' ') === 0 ? b + esc(l.label.slice(t.length)) : esc(l.label);
  }

  // ---- The practice ticket (this app's own look; not any sportsbook's) ----
  function ticketHtml(t) {
    var h = '<article class="ticket" aria-label="Practice ticket ' + esc(t.no) + '">';
    h += '<div class="ticket-wm">' + esc(S.WATERMARK) + '</div>';
    h += '<p class="ticket-brand">' + esc(S.BRAND) + '</p><p class="ticket-kind">PRACTICE TICKET</p>';
    h += '<p class="ticket-meta"><span class="num">No. ' + esc(t.no) + '</span><br>' + esc(S.whenText(t.createdAt)) + '</p>';
    h += '<p class="ticket-type">' + esc(S.typeText(t)) + '</p>';
    h += '<ol class="ticket-legs">' + t.legs.map(function (l) {
      return '<li><span class="tl-label">' + legLabel(l) + '</span>' + (l.game ? '<span class="small">' + esc(l.game) + '</span>' : '') +
        '<span class="tl-odds">' + plainOdds(l.odds) + '</span></li>';
    }).join('') + '</ol>';
    h += notesHtml(t);
    h += '<dl class="ticket-sum">' +
      (t.type === 'parlay' ? '<div><dt>Combined odds</dt><dd class="num">' + BL.parlay.formatAmerican(t.american) + '</dd></div>' : '') +
      '<div><dt>Stake</dt><dd class="num">' + esc(S.stakeText(t)) + '</dd></div>' +
      '<div><dt>Potential payout</dt><dd class="num">' + money(t.payout) + '</dd></div>' +
      '<div><dt>Needs to win</dt><dd class="num be">' + esc(S.needsText(t)) + '</dd></div></dl>';
    h += '<p class="ticket-foot">' + esc(S.FOOTER) + '</p></article>';
    return h;
  }

  function ticketSheetHtml(view) {
    return '<h2 class="sheet-title" id="sheet-title">Your practice ticket</h2>' + ticketHtml(view.ticket) +
      '<div class="slip-actions">' +
      '<button type="button" id="tk-save" class="btn btn-primary"' + (view.saved ? ' disabled' : '') + '>' + (view.saved ? 'Saved to My Practice Bets' : 'Save to My Practice Bets') + '</button>' +
      '<button type="button" id="tk-image" class="btn btn-secondary">Save image</button>' +
      '<button type="button" id="tk-copy" class="btn btn-secondary">Copy as text</button></div>' +
      '<p id="tk-msg" class="import-msg" role="status" aria-live="polite"></p><div id="tk-image-box"></div>';
  }

  function makeTicket() {
    var r = S.makeTicket(store.legs, mode(), store.stake, new Date(), null, tickets.map(function (t) { return t.no; }), { why: draft.why, risk: draft.risk });
    if (!r.ok) { var m = $('#slip-msg'); m.className = 'import-msg error'; m.textContent = r.error; return; }
    BL.ui.openSheet({ type: 'ticket', ticket: r.ticket, saved: false });
  }

  function saveTicket(view) {
    if (view.saved) return;
    tickets.push(view.ticket);
    persist();
    view.saved = true;
    draft = { why: '', risk: '' }; // the notes now live on a saved ticket; the boxes start empty next time
    var b = $('#tk-save'); b.disabled = true; b.textContent = 'Saved to My Practice Bets';
    $('#tk-msg').textContent = stored ? 'Saved. Find it in the ≡ menu → My Practice Bets.' : 'Saved for this visit (this browser won\'t let the app keep it after you close the page). Find it in the ≡ menu → My Practice Bets.';
    renderTickets();
  }

  // ---- Picture: drawn on a <canvas> in the app's own colours, then saved as PNG ----
  function fit(x, s, max) {
    if (x.measureText(s).width <= max) return s;
    while (s.length > 1 && x.measureText(s + '…').width > max) s = s.slice(0, -1);
    return s + '…';
  }
  function drawTicket(c, t) {
    var W = 720, LEG = 84, H = 470 + t.legs.length * LEG + (t.type === 'parlay' ? 44 : 0), k = 2;
    c.width = W * k; c.height = H * k;
    var x = c.getContext('2d');
    x.scale(k, k);
    var WORD = "'Barlow Condensed', 'Arial Narrow', sans-serif", HEAD = "'Inter', sans-serif", BODY = "'Inter', sans-serif", MONO = "'Inter', sans-serif";
    x.fillStyle = '#0A0A0A'; x.fillRect(0, 0, W, H);
    x.fillStyle = '#161616'; x.strokeStyle = '#373737'; x.lineWidth = 1;
    x.beginPath();
    if (x.roundRect) x.roundRect(20.5, 20.5, W - 41, H - 41, 16); else x.rect(20.5, 20.5, W - 41, H - 41);
    x.fill(); x.stroke();
    var L = 52, R = W - 52, y = 74;
    function text(s, px, font, color, align) { x.font = font; x.fillStyle = color; x.textAlign = align || 'left'; x.fillText(s, px, y); }
    function rule() { x.fillStyle = '#373737'; x.fillRect(L, y, R - L, 1); }
    text(S.BRAND.toUpperCase(), L, '800 20px ' + WORD, '#A3FF12'); y += 44;
    text('PRACTICE TICKET', L, '800 34px ' + HEAD, '#F2F2F2'); y += 34;
    text('No. ' + t.no, L, '600 16px ' + MONO, '#B8B8BE'); y += 26;
    text(S.whenText(t.createdAt), L, '400 16px ' + BODY, '#B8B8BE'); y += 24;
    rule(); y += 36;
    text(S.typeText(t), L, '700 20px ' + HEAD, '#F2F2F2'); y += 18;
    t.legs.forEach(function (l) {
      y += 32;
      var o = fmtOdds(l.odds), p = pct(BL.odds.breakEven(l.odds));
      x.font = '800 18px ' + MONO; var ow = x.measureText(o + '  ' + p).width;
      x.font = '600 20px ' + BODY; text(fit(x, l.label, R - L - ow - 24), L, '600 20px ' + BODY, '#F2F2F2');
      text(p, R, '800 18px ' + MONO, '#A3FF12', 'right');
      x.font = '800 18px ' + MONO; text(o, R - x.measureText('  ' + p).width, '800 18px ' + MONO, '#F2F2F2', 'right');
      y += 26;
      x.font = '400 15px ' + BODY; text(fit(x, l.game || '', R - L), L, '400 15px ' + BODY, '#B8B8BE');
      y += 26; rule();
    });
    y += 40;
    function row(label, val, color) { text(label, L, '400 17px ' + BODY, '#B8B8BE'); text(val, R, '800 18px ' + MONO, color || '#F2F2F2', 'right'); y += 38; }
    if (t.type === 'parlay') row('Combined odds', BL.parlay.formatAmerican(t.american));
    row('Stake (pretend)', S.stakeText(t));
    row('Potential payout', money(t.payout));
    row('Needs to win', S.needsText(t), '#A3FF12');
    y += 6; rule(); y += 30;
    text(S.FOOTER, L, '400 14px ' + BODY, '#B8B8BE');
    // Watermark across the whole ticket.
    x.save();
    x.translate(W / 2, H / 2); x.rotate(-Math.atan2(H - 80, W - 80) * 0.75);
    x.font = '800 46px ' + HEAD; x.fillStyle = 'rgba(244, 63, 94, 0.22)'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText(S.WATERMARK, 0, 0);
    x.restore();
  }
  function inFrame() { try { return window.self !== window.top; } catch (e) { return true; } }
  function showPicture(dataUrl, t, downloaded) {
    $('#tk-image-box').innerHTML = '<p class="small">' + (downloaded
      ? 'Downloaded ' + esc(t.no) + '.png. Nothing saved? Press and hold to save the picture below (or right-click it).'
      : 'Downloads are blocked here. Press and hold to save the picture below (or right-click it, then Save image).') + '</p>' +
      '<img class="tk-img" alt="Picture of practice ticket ' + esc(t.no) + '" src="' + dataUrl + '">';
  }
  function pngBlob(dataUrl) {
    var bin = atob(dataUrl.split(',')[1]), bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new Blob([bytes], { type: 'image/png' });
  }
  // Inside the Claude link, the page can ask Claude to save the file (the viewer confirms). null = not available here.
  function claudeSave(dataUrl, t) {
    var cl = window.claude;
    if (!cl || typeof cl.use !== 'function') return null;
    return Promise.resolve().then(function () { return cl.use('downloads'); }).then(function (dl) {
      if (!dl || typeof dl.save !== 'function') throw { code: 'unavailable' };
      return dl.save({ filename: t.no + '.png', data: pngBlob(dataUrl) });
    });
  }
  function saveImage(t) {
    var c = document.createElement('canvas'), dataUrl;
    try { drawTicket(c, t); dataUrl = c.toDataURL('image/png'); } catch (e) { $('#tk-msg').textContent = 'Couldn\'t make the picture in this browser. Try Copy as text.'; return; }
    var viaClaude = claudeSave(dataUrl, t);
    if (viaClaude) {
      viaClaude.then(function () {
        $('#tk-image-box').innerHTML = '<p class="small">Saved ' + esc(t.no) + '.png.</p>';
      }, function () { showPicture(dataUrl, t, false); }); // declined, blocked or unavailable: press-and-hold picture
      return;
    }
    if (inFrame() || !c.toBlob || !window.URL || !URL.createObjectURL) return showPicture(dataUrl, t, false);
    c.toBlob(function (blob) {
      if (!blob) return showPicture(dataUrl, t, false);
      try {
        var url = URL.createObjectURL(blob), a = document.createElement('a');
        a.href = url; a.download = t.no + '.png'; a.hidden = true;
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(function () { URL.revokeObjectURL(url); }, 30000);
        showPicture(dataUrl, t, true);
      } catch (e) { showPicture(dataUrl, t, false); }
    }, 'image/png');
  }

  function copyText(text, msg) {
    function done() { msg.textContent = 'Copied. Paste it anywhere.'; }
    function fallback() {
      var ta = document.createElement('textarea');
      ta.value = text; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      var ok = false;
      try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
      document.body.removeChild(ta);
      if (ok) return done();
      // Last resort: show the text so it can be copied by hand.
      msg.textContent = 'Couldn\'t copy here. Select the text below and copy it.';
      var pre = document.createElement('pre'); pre.className = 'tk-text'; pre.textContent = text;
      $('#tk-image-box').textContent = ''; $('#tk-image-box').appendChild(pre);
    }
    if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(text).then(done, fallback);
    else fallback();
  }

  // ---- Progress → Tickets ----
  function regrade() {
    var changed = false;
    tickets.forEach(function (t) {
      t.legs.forEach(function (l) {
        var r = l.gameId ? S.gradeLeg(l, finalFor(l.gameId)) : null;
        if (r && l.result !== r) { l.result = r; changed = true; }
      });
    });
    if (changed) persist();
  }

  function tallyHtml(a) {
    var h = '<section class="card tally" aria-labelledby="tally-title"><h3 class="eyebrow" id="tally-title">Season tally · pretend money</h3>';
    h += '<dl class="tally-grid">' +
      '<div><dt>Tickets</dt><dd class="num">' + a.tickets + '</dd></div>' +
      '<div><dt>Record (won–lost–' + term('push', 'push') + ')</dt><dd class="num">' + a.won + '–' + a.lost + '–' + a.push + '</dd></div>' +
      '<div><dt>' + term('stake', 'Staked') + '</dt><dd class="num">' + money(a.staked) + '</dd></div>' +
      '<div><dt>Returned</dt><dd class="num">' + money(a.returned) + '</dd></div>' +
      '<div><dt>Net (pretend)</dt><dd class="num ' + (a.net > 0.004 ? 'hit' : a.net < -0.004 ? 'miss' : '') + '">' + signedMoney(a.net) + '</dd></div></dl>';
    h += '<p class="small">Staked, returned and net count finished tickets only.' +
      (a.open ? ' Still open: <span class="num">' + a.open + '</span> ticket(s), <span class="num">' + money(a.openStake) + '</span> pretend.' : '') + '</p>';
    var hi = a.budget.high, w = Math.min(100, Math.round(a.weekStake / hi * 100));
    h += '<h4 class="eyebrow">This week (Mon–Sun)</h4>' +
      '<p><span class="num">' + money(a.weekStake) + '</span> staked vs the <span class="num">$' + a.budget.low + '–$' + hi + '</span> weekly parlay ' +
      term('bankroll', 'budget') + ' idea (pretend money).</p>' +
      '<div class="bar" role="img" aria-label="' + w + '% of the $' + hi + ' weekly budget"><span style="width:' + w + '%"></span></div>';
    if (a.weekStake > hi) h += '<p class="warn">Over the weekly budget idea. In real life, this is the moment to stop.</p>';
    return h + '</section>';
  }

  function ticketItemHtml(t) {
    var g = S.gradeTicket(t, finalFor), no = esc(t.no);
    var h = '<article class="card my-ticket" data-ticket="' + no + '">';
    h += '<div class="card-top"><span class="num small">No. ' + no + '</span><span class="chip st-' + g.status + '">' + STATUS[g.status] + '</span></div>';
    h += '<p class="small">' + esc(S.whenText(t.createdAt)) + ' · ' + esc(S.typeText(t)) + '</p>';
    h += '<ol class="tk-legs">' + t.legs.map(function (l, i) {
      var r = g.results[i], manual = !l.gameId || l.market === 'prop';
      var li = '<li><div class="tk-leg-top"><span class="tk-leg-label">' + legLabel(l) + '</span><span class="chip st-' + r + '">' + STATUS[r] + '</span></div>' +
        '<p class="small">' + (l.game ? esc(l.game) + ' · ' : '') + plainOdds(l.odds) + '</p>';
      if (manual) {
        li += '<div class="tk-grade-row" role="group" aria-label="Result for ' + esc(l.label) + '">' + ['won', 'lost', 'push'].map(function (x) {
          return '<button type="button" class="btn btn-secondary tk-grade" data-ticket="' + no + '" data-leg="' + i + '" data-result="' + x + '" aria-pressed="' + (l.result === x) + '">' + STATUS[x] + '</button>';
        }).join('') + '</div>';
      } else if (r === 'pending') li += '<p class="small muted">Grades itself when the final score is in.</p>';
      return li + '</li>';
    }).join('') + '</ol>';
    h += notesHtml(t);
    h += '<dl class="tk-sum"><div><dt>Stake</dt><dd class="num">' + esc(S.stakeText(t)) + '</dd></div>' +
      (g.returned === null
        ? '<div><dt>Pays if it wins</dt><dd class="num">' + money(t.payout) + '</dd></div>'
        : '<div><dt>Returned</dt><dd class="num ' + (g.status === 'won' ? 'hit' : g.status === 'lost' ? 'miss' : '') + '">' + money(g.returned) + '</dd></div>') + '</dl>';
    if (t.type === 'parlay' && g.status === 'won' && g.results.indexOf('push') >= 0) {
      h += '<p class="small">A ' + term('push', 'push') + ' dropped out, so the odds were worked out again without it: <span class="num">' + fmtOdds(Math.round(g.american)) + '</span>.</p>';
    }
    h += confirming === t.no
      ? '<div class="tk-confirm" role="group" aria-label="Delete ticket ' + no + '?"><p>Delete this practice ticket for good?</p>' +
        '<button type="button" class="btn btn-secondary tk-del-yes" data-ticket="' + no + '">Yes, delete</button>' +
        '<button type="button" class="btn btn-ghost tk-del-no" data-ticket="' + no + '">Keep it</button></div>'
      : '<button type="button" class="btn btn-ghost tk-del" data-ticket="' + no + '" aria-label="Delete ticket ' + no + '">Delete</button>';
    return h + '</article>';
  }

  function renderTickets() {
    var box = $('#tickets-body');
    if (!box) return;
    regrade();
    var practice = S.practiceOnly(tickets); // Our Slip's weekly records are real bets, not pretend money: they stay off this screen
    var h = tallyHtml(S.tally(practice, finalFor, new Date()));
    if (!stored) h += '<p class="small">This browser won\'t let the app save, so tickets last until you close this page.</p>';
    if (!practice.length) h += '<p class="empty">No tickets yet. Tap + next to any line on Learn → Games, open your slip, then "Make my ticket" and "Save to My Practice Bets".</p>';
    h += S.newestFirst(practice).map(ticketItemHtml).join('');
    box.innerHTML = h;
  }
  // Shared with Our Slip (our-slip.js) so both screens use one list and one save (no double writes).
  BL.slipTickets = {
    list: function () { return tickets; },
    add: function (t) { tickets.push(t); persist(); renderTickets(); },
    remove: function (no) { tickets = tickets.filter(function (x) { return x.no !== no; }); persist(); renderTickets(); },
    // Taps Won / Lost / Push on a typed leg; tapping the same one again sets it back to pending.
    setResult: function (no, i, res) {
      var tk = findTicket(no), leg = tk && tk.legs[i];
      if (!leg) return;
      leg.result = leg.result === res ? 'pending' : res;
      persist(); renderTickets();
    },
    onChange: function (fn) { listeners.push(fn); },
    saved: function () { return stored; },
    finalFor: finalFor
  };

  function focusIn(sel) { var el = $(sel); if (el) el.focus(); }

  // ---- Events ----
  function onClick(e) {
    var t = e.target.closest('button');
    if (!t) return;
    var view = BL.ui.currentView();
    if (t.matches('.slip-add')) return addLine(t);
    if (t.id === 'slip-pill') return BL.ui.openSheet({ type: 'slip' }, t);
    if (t.matches('.slip-remove')) {
      var i = store.remove(t.getAttribute('data-leg'));
      var left = document.querySelectorAll('.slip-remove');
      (left[Math.min(i, left.length - 1)] || $('#sheet')).focus();
      return;
    }
    if (t.matches('.mode-btn')) { store.setMode(t.getAttribute('data-mode')); return focusIn('.mode-btn[data-mode="' + store.mode + '"]'); }
    if (t.id === 'slip-make') return makeTicket();
    if (t.id === 'slip-clear') { draft = { why: '', risk: '' }; store.clear(); toast('Slip cleared.'); return $('#sheet').focus(); }
    if (t.id === 'tk-save' && view && view.ticket) return saveTicket(view);
    if (t.id === 'tk-image' && view && view.ticket) return saveImage(view.ticket);
    if (t.id === 'tk-copy' && view && view.ticket) return copyText(S.ticketText(view.ticket), $('#tk-msg'));
    if (t.matches('[data-tab="tickets"]')) return renderTickets();
    var tk = t.getAttribute('data-ticket') ? findTicket(t.getAttribute('data-ticket')) : null;
    if (!tk) return;
    var sel = '[data-ticket="' + CSS.escape(tk.no) + '"]';
    if (t.matches('.tk-grade')) {
      var leg = tk.legs[+t.getAttribute('data-leg')], res = t.getAttribute('data-result');
      if (!leg) return;
      leg.result = leg.result === res ? 'pending' : res;
      persist(); renderTickets();
      return focusIn('.tk-grade' + sel + '[data-leg="' + t.getAttribute('data-leg') + '"][data-result="' + res + '"]');
    }
    if (t.matches('.tk-del')) { confirming = tk.no; renderTickets(); return focusIn('.tk-del-no' + sel); }
    if (t.matches('.tk-del-no')) { confirming = null; renderTickets(); return focusIn('.tk-del' + sel); }
    if (t.matches('.tk-del-yes')) {
      tickets = tickets.filter(function (x) { return x !== tk; });
      confirming = null; persist(); renderTickets();
      toast('Ticket deleted.');
      return focusIn('#tickets-title');
    }
  }

  function init() {
    BL.ui.registerSheet('slip', { html: slipHtml });
    BL.ui.registerSheet('ticket', { html: ticketSheetHtml });
    store.onChange(function () {
      updatePill(); syncAddButtons();
      if (store.legs.length === 0) draft = { why: '', risk: '' }; // an empty slip starts a new journal entry
      var v = BL.ui.currentView();
      if (v && v.type === 'slip') BL.ui.renderSheet();
    });
    document.addEventListener('click', onClick);
    document.addEventListener('input', function (e) {
      if (e.target.matches && e.target.matches('.slip-note')) { if (!e.isComposing) onNoteInput(e.target); return; }
      if (e.target.id !== 'slip-stake') return;
      store.setStake(e.target.value);
      $('#slip-out').innerHTML = slipOutHtml();
    });
    document.addEventListener('compositionend', function (e) { if (e.target.matches && e.target.matches('.slip-note')) onNoteInput(e.target); });
    document.addEventListener('bl-finals', renderTickets);
    $('#tickets-title').setAttribute('tabindex', '-1');
    updatePill();
    renderTickets();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();

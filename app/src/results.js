// Results and Backtest tabs: our real, honest track record and the rules we've tested.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./odds'), require('./render'), require('./teams'), require('./plain'));
  else { root.BL = root.BL || {}; root.BL.results = factory(root.BL.odds, root.BL.render, root.BL.teams, root.BL.plain); }
})(this, function (odds, render, teams, plain) {
  'use strict';
  var esc = render.esc, term = render.term;

  function oddsBit(o) {
    if (!o || !odds.isValidAmericanOdds(o)) return '';
    return ' ' + term(o < 0 ? 'minus-odds' : 'plus-odds', odds.formatOdds(o), 'num odds') + ' ' + term('break-even', odds.formatPct(odds.breakEven(o)), 'num be');
  }
  function sideWord(s) { return s === 'OVER' ? 'Over' : s === 'UNDER' ? 'Under' : s; }
  function chip(result) {
    var cls = result === 'Won' ? 'chip-look' : result === 'Lost' ? 'chip-pass' : 'chip-wait';
    return '<span class="chip ' + cls + '">' + esc(result) + '</span>';
  }

  // E17b: what kind of record this is, set in code per section. Nothing here is hypothetical (only explained on Results).
  var KINDS = { backtest: 'Backtest', paper: 'Live paper pick' };
  function kindHtml(kind) { return '<p class="kind-row"><span class="chip chip-kind" data-kind="' + kind + '">' + KINDS[kind] + '</span></p>'; }

  // T14: results of the picks saved before kickoff, merged in by build_app_data.py. No result yet = still waiting.
  function isGraded(p) { return p.status === 'graded'; }
  function actualHtml(p) {
    if (!isGraded(p) || typeof p.actual !== 'number') return ''; // void: he didn't play
    return ' · actual <strong class="num">' + p.actual + (p.actual === 1 ? ' yard' : ' yards') + '</strong>';
  }
  function dollars(n) { return '$' + Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 }); }
  // "We saved these 8 practice picks before kickoff: 4 won, 4 lost, up $20 if you'd risked $100 on each. ..."
  // The public version without prices has no profit (it can give a price away), so the money words are left out.
  function hasMoney(s) { return !!s && typeof s.profit === 'number'; }
  function forwardSummary(s) {
    var one = s.picks === 1, start = 'We saved ' + (one ? 'this practice pick' : 'these ' + s.picks + ' practice picks') + ' before kickoff';
    if (s.waiting === s.picks) return start + '. No results yet.';
    var bits = [s.won + ' won', s.lost + ' lost'], risked = 'risked ' + dollars(s.stake) + (one ? '' : ' on each');
    if (s.pushes) bits.push(s.pushes + (s.pushes === 1 ? ' push' : ' pushes') + ' (money back)');
    if (s.voids) bits.push(s.voids + ' void (no bet)');
    if (s.waiting) bits.push(s.waiting + ' still waiting');
    var money = s.profit ? (s.profit > 0 ? 'up ' : 'down ') + dollars(s.profit) : 'no money up or down';
    return start + ': ' + bits.join(', ') + (hasMoney(s) ? ', ' + money + (s.waiting ? ' so far' : '') + ' if you\'d ' + risked : '') + '. One game is too few to tell if the rule works.';
  }
  function forwardSummaryHtml(s) { return s ? '<p class="forward-summary">' + esc(forwardSummary(s)) + '</p>' : ''; }

  function renderResults(data) {
    var R = data.results, h = '';
    var lb = R.lookback, won = lb.filter(function (x) { return x.result === 'Won'; }).length;
    h += '<p class="lede">' + (R.forward.length ? 'Some picks were saved before kickoff; others were worked out after the games. The label on each card says which.' : 'These picks were worked out after the games.') + ' Practice only: no real money.</p>';
    h += render.learnBox('<ul><li>Backtest: a rule played on games that were already over.</li><li>Live paper pick: saved before kickoff. No money bet.</li>' +
      '<li>Hypothetical: made-up numbers, like lesson examples. None on this page.</li></ul>', 'What the labels mean', 'kind-key');

    if (R.forward.length) {
      h += '<h2 class="eyebrow">Locked before kickoff · ' + esc(R.forward[0].game) + '</h2>' + forwardSummaryHtml(R.forwardSummary);
      h += '<p class="small">Receiving yards, locked at 2:45am PT on Nov 27. The app\'s letter ' + term('evidence-score', 'grades') + ' are capped at B until the rule is proven.' +
        (R.forward.some(isGraded) && hasMoney(R.forwardSummary) ? ' Dollars use the prices saved then, not closing prices.' : '') + '</p>';
    }
    R.forward.forEach(function (p) {
      h += '<article class="card">' + kindHtml('paper') + '<div class="card-top"><span class="small">' + teams.badgeHtml(p.team) + esc(p.team ? teams.get(p.team).name : '') + '</span>' + chip(isGraded(p) ? p.result : 'Waiting for the final') + '</div>' +
        '<h3 class="pick-title">' + esc(p.player) + ': ' + term('over-under', sideWord(p.side)) + ' <span class="num">' + p.line + '</span>' + oddsBit(p.odds) + '</h3>' +
        '<p class="small">' + term('evidence-score', 'Grade ' + p.grade + ' · ' + p.score + '/100') + actualHtml(p) + '</p>' + (isGraded(p) && p.note ? '<p class="small">' + esc(p.note) + '</p>' : '') +
        '<p class="label">What we wrote before kickoff</p><ul class="why">' + p.why.map(function (w) { return '<li>' + esc(w) + '</li>'; }).join('') + '</ul>' +
        (p.watch.length ? '<ul class="watch">' + p.watch.map(function (w) { return '<li>' + esc(w) + '</li>'; }).join('') + '</ul>' : '') + '</article>';
    });

    h += '<h2 class="eyebrow">Look-back: Thanksgiving week games (Nov 25–26)</h2>';
    h += '<p class="small">Graded as if before kickoff (only earlier games used), then compared with what happened. Record: <strong class="num">' + won + '–' + (lb.length - won) + '</strong>.</p>';
    lb.forEach(function (p) {
      h += '<article class="card">' + kindHtml('backtest') + '<div class="card-top"><span class="small">' + esc(p.game) + '</span>' + chip(p.result) + '</div>' +
        '<h3 class="pick-title">' + teams.badgeHtml(teams.codeOf(p.team)) + esc(p.player) + ' (' + esc(p.team) + '): ' + term('over-under', sideWord(p.side)) + ' <span class="num">' + p.line + '</span>' + oddsBit(p.odds) + '</h3>' +
        '<p class="small">Grade ' + esc(p.grade) + ' · actual <strong class="num">' + p.actual + ' yards</strong></p><p class="small">' + esc(p.note) + '</p></article>';
    });

    // W2k: computed by build_app_data.py for the most recent week with every game final; always named by its week.
    var g = R.gamelines_lastweek;
    if (!g || !g.week) return h;
    var money = g.pnl > 0 ? 'Up <span class="num">$' + g.pnl + '</span>' : g.pnl < 0 ? 'Down <span class="num">$' + Math.abs(g.pnl) + '</span>' : 'Even';
    h += '<h2 class="eyebrow">Game lines: week ' + esc(String(g.week)) + '</h2><article class="card">' + kindHtml('backtest') + '<p class="small">Worked out after the games, using the ' + term('closing-line', 'closing lines') + '.</p><p>Our first game-line model on week ' + esc(String(g.week)) + ' games (' + esc(String(g.season)) + '): ' +
      term('spread', 'spread') + ' <strong class="num">' + esc(g.spread) + '</strong>, ' + term('total', 'total') + ' <strong class="num">' + esc(g.total) + '</strong>, ' +
      term('moneyline', 'moneyline') + ' <strong class="num">' + esc(g.moneyline) + '</strong>. ' + money + ' at $100 a bet.</p>' +
      render.learnBox('<p>Lesson: the line already knows about injuries and starting quarterbacks. A simple model that disagrees with it is usually wrong. See Backtest.</p>') + '</article>';
    return h;
  }

  // "Most likely (favorites)" (Nebula, 2026-11-29): how often the moneyline favorite won, by its price. Hit rate big, money small.
  function mostLikelyBlock(ml) {
    if (!ml || !ml.buckets || !ml.buckets.length) return '';
    return '<article class="card ml-backtest">' + kindHtml('backtest') + '<h3 class="pick-title">Most likely (favorites)</h3><p class="small">' + esc(ml.source) + '</p>' +
      ml.buckets.map(function (b) {
        var money = (b.per100 < 0 ? '−' : '+') + '$' + Math.abs(b.per100).toFixed(2);
        return '<div class="ml-bt-row"><span>' + esc(b.label) + '</span><span class="num big">' + b.winPct.toFixed(1) + '%</span>' +
          '<span class="small">Money: <span class="num">' + money + '</span> per $100 bet · <span class="num">' + b.games.toLocaleString() + '</span> games</span></div>';
      }).join('') + '</article>';
  }

  // T36: the likely range (win % ± 1.96 standard errors) only means something with at least 5 wins and 5 losses, the usual
  // rule of thumb for this formula. Below that (1 bet, all wins, no wins) it gives false precision like "100–100%".
  var MIN_EACH = 5;
  function likelyRange(won, lost) {
    if (Math.min(won, lost) < MIN_EACH) return null;
    var n = won + lost, p = won / n, se = Math.sqrt(p * (1 - p) / n);
    return { lo: Math.max(0, p - 1.96 * se), hi: Math.min(1, p + 1.96 * se) };
  }
  function rangeText(n, r) {
    if (!n) return 'No bets yet. ';
    var count = '<span class="num">' + n.toLocaleString() + '</span> ';
    if (!r) return count + (n === 1 ? 'bet' : 'bets') + ' so far: too few to give a likely true range. That takes at least ' + MIN_EACH + ' wins and ' + MIN_EACH + ' losses. ';
    return 'Likely true range: <span class="num">' + Math.round(r.lo * 100) + '–' + Math.round(r.hi * 100) + '%</span> over ' + count + 'bets. ';
  }

  function renderBacktests(data) {
    var h = '<p class="lede">Rules we\'ve tested, including ones that failed. A rule is only "proven" after ' +
      '<strong>55%+ over 200+ bets it has never seen</strong>.</p>';
    h += render.learnBox('<p>How to read it: ' + term('hit-rate', 'Win %') + ' has to beat ' + term('break-even', 'what the price needs') + '. ' + term('backtest', 'What is a backtest?') + '</p>' +
      '<p>Every record on this page is a Backtest: worked out after the games. No bets were made.' + (plain.MODEL_PROVEN ? '' : ' None has proven an edge.') + '</p>', 'What this means');
    h += mostLikelyBlock(data.mostLikely);
    data.backtests.forEach(function (b, i) {
      var n = b.won + b.lost, p = n ? b.won / n : 0, r = likelyRange(b.won, b.lost); // 0 bets: a dash and no range
      var good = b.verdict.indexOf('Promising') === 0;
      h += '<article class="card">' + kindHtml('backtest') + '<div class="card-top"><h3 class="pick-title">' + esc(b.name) + '</h3><span class="chip ' + (good ? 'chip-look' : 'chip-pass') + '">' + esc(b.verdict) + '</span></div>' +
        '<p class="small">' + esc(b.what) + '</p>' +
        '<div class="bt-stats"><div><span class="num big">' + b.won + '–' + b.lost + '</span><span class="small">won–lost</span></div>' +
        '<div><span class="num big">' + (n ? (p * 100).toFixed(1) + '%' : '—') + '</span><span class="small">won</span></div>' +
        '<div><span class="num big">' + (b.needed ? b.needed + '%' : '—') + '</span><span class="small">needed</span></div></div>' +
        (r ? '<div class="range" aria-hidden="true"><span class="range-band" style="left:' + (r.lo * 100).toFixed(1) + '%;width:' + ((r.hi - r.lo) * 100).toFixed(1) + '%"></span>' +
        (b.needed ? '<span class="range-need" style="left:' + b.needed + '%"></span>' : '') + '</div>' : '') +
        '<p class="small">' + rangeText(n, r) + esc(b.detail) + '</p></article>';
    });
    return h;
  }

  // Owner-only Lab: are we there yet?
  function renderLab(data) {
    var L = data.lab; if (!L) return '';
    var b = L.best, g = L.goal;
    var unseen = b.unseen > 0 && isFinite(b.unseen) ? Math.floor(Number(b.unseen)) : 0, r = likelyRange(b.won, b.lost); // T35: only bets on games the rule never saw count toward the goal; never b.bets
    // T37: more new bets than the record shows (e.g. 50 vs 40) can't be "50 of these 40", so just give the count.
    var newText = unseen > b.bets ? unseen + ' new ' + (unseen === 1 ? 'bet' : 'bets') + ' so far.' : unseen + ' of these ' + b.bets + ' bets ' + (unseen === 1 ? 'counts' : 'count') + ' as new.';
    var h = '<div class="card lab-goal"><p class="eyebrow" style="margin-top:0">The goal</p><p class="lab-big">' + esc(g.text) + '</p>' +
      kindHtml('backtest') + '<p class="eyebrow">Best so far (old games)</p><p><b>' + esc(b.name) + '</b>: <span class="num">' + b.won + '–' + b.lost + '</span> = <span class="num be">' + b.pct + '%</span> over <span class="num">' + b.bets + '</span> bets.</p>' +
      '<div class="meter"><div class="meter-row"><span>Win % on old games</span><span class="num">' + b.pct + '% / ' + g.pct + '%</span></div><div class="bar"><span style="width:' + Math.min(100, b.pct / g.pct * 100).toFixed(1) + '%"></span></div></div>' +
      '<div class="meter"><div class="meter-row"><span>New bets</span><span class="num">' + unseen + ' / ' + g.bets + '</span></div><div class="bar"><span style="width:' + Math.min(100, unseen / g.bets * 100).toFixed(1) + '%"></span></div></div>' +
      '<p class="small">Not there yet. ' + (unseen ? newText :
        'These ' + b.bets + ' bets reused games we had already looked at, so they don\'t count toward the ' + g.bets + '.') +
      (r ? (unseen ? ' ' : ' Even on those, ') + b.pct + '% could easily be luck: the likely true range is about ' + Math.round(r.lo * 100) + '–' + Math.round(r.hi * 100) + '%.' : '') + '</p></div>';
    h += '<h3 class="eyebrow">Rules we\'ve tested</h3><div class="card">' + kindHtml('backtest') + '<table class="lab-table"><thead><tr><th>Test</th><th>W–L</th><th>Win %</th><th>Needs</th></tr></thead><tbody>' +
      data.backtests.map(function (t) {
        var n = t.won + t.lost, p = n ? t.won / n * 100 : 0, ok = t.needed && p >= t.needed; // 0 bets: a dash, no win/loss color
        return '<tr><td>' + esc(t.name) + '<span class="small">' + esc(t.verdict) + '</span></td><td class="num">' + t.won + '–' + t.lost + '</td><td class="num' + (n ? ok ? ' hit' : ' miss' : '') + '">' + (n ? p.toFixed(1) + '%' : '—') + '</td><td class="num">' + (t.needed ? t.needed + '%' : '—') + '</td></tr>';
      }).join('') + '</tbody></table></div>';
    var names = { spread: 'Spread', total: 'Total', ml: 'Moneyline' };
    h += '<h3 class="eyebrow">Game-line model by season</h3><div class="card">' + kindHtml('backtest') + '<table class="lab-table"><thead><tr><th>Season</th><th>Spread</th><th>Total</th><th>Moneyline</th></tr></thead><tbody>' +
      L.gamelines.spread.map(function (r, i) {
        function cell(k) { var x = L.gamelines[k][i]; var n = x.won + x.lost; return '<td class="num ' + (x.roi > 0 ? 'hit' : 'miss') + '">' + x.won + '–' + x.lost + '<span class="small num">' + (n ? (x.won / n * 100).toFixed(0) + '% · ' : '') + (x.roi > 0 ? '+' : '') + x.roi + '% ROI</span></td>'; }
        return '<tr' + (r.season === 'All' ? ' class="total-row"' : '') + '><td class="num">' + esc(String(r.season)) + '</td>' + cell('spread') + cell('total') + cell('ml') + '</tr>';
      }).join('') + '</tbody></table><p class="small">' + term('roi', 'ROI') + ' = profit per $100 bet. Green = made money that season. Only 2024 spreads and 2025 moneylines were green, and one good season out of four is what luck looks like.</p></div>';
    h += '<h3 class="eyebrow">What we test next</h3><ol class="lab-next">' + L.next.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ol>';
    h += '<button type="button" class="btn btn-secondary full" id="lab-hide">Hide the Lab on this device</button>';
    return h;
  }

  return { forwardSummary: forwardSummary, renderResults: renderResults, renderBacktests: renderBacktests, renderLab: renderLab };
});

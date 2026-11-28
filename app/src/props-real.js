// Learn > Props: real props from the saved Broncos @ Steelers snapshot (window.BL_DATA.realProps),
// each with a 🧠 learning box in Nebula's format (plain English · the price · why .5 · one-line rule).
// Every sentence is generated from the card's own data. Pure functions (no DOM), so tests can check the words.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('./odds.js'), require('./render.js'), require('./plain.js'), require('./teams.js'));
  } else {
    root.BL = root.BL || {};
    root.BL.propsReal = factory(root.BL.odds, root.BL.render, root.BL.plain, root.BL.teams);
  }
})(this, function (odds, render, plain, teams) {
  'use strict';
  var esc = render.esc, term = render.term;

  // Prop types we can explain. ask(name, line) = the plain-English question.
  var TYPES = {
    player_pass_yds: { term: 'passing-yards', label: 'Passing yards', half: 'yard', ask: function (n, l) { return 'Will ' + n + ' throw for MORE than ' + l + ' yards in this game?'; } },
    player_rush_yds: { term: 'rushing-yards', label: 'Rushing yards', half: 'yard', ask: function (n, l) { return 'Will ' + n + ' run for MORE than ' + l + ' yards in this game?'; } },
    player_reception_yds: { term: 'receiving-yards', label: 'Receiving yards', half: 'yard', ask: function (n, l) { return 'Will ' + n + ' gain MORE than ' + l + ' yards on his catches in this game?'; } },
    player_receptions: { term: 'receptions', label: 'Receptions', half: 'catch', ask: function (n, l) { return 'Will ' + n + ' catch MORE than ' + l + ' passes in this game?'; } },
    player_anytime_td: { term: 'anytime-td', label: 'Anytime touchdown', yesNo: true, ask: function (n) { return 'Will ' + n + ' score a touchdown at any point in the game? Yes or no.'; } }
  };

  var RULE = 'A prop is a bet on one player\'s stat, not on who wins the game.';
  var WHAT_IS = {
    story: 'It\'s like betting your friend that she\'ll text you back in under 10 minutes — it\'s about one person doing one thing, not the whole night.',
    app: 'Each card is one player and one stat: the number in the middle is the line, Over/Under is your side, the price is what it costs.',
    rule: 'Props = one player, one stat, over or under a number.'
  };

  function money(n) {
    n = Math.round(n * 100) / 100;
    return '$' + (n % 1 === 0 ? String(n) : n.toFixed(2));
  }

  // "−115 means you'd risk $115 to win $100 (or $11.50 to win $10). To come out even over time, this needs to hit 53.5% of the time."
  function priceSentence(o, lead) {
    var risk = o < 0 ? -o : 100, win = o < 0 ? 100 : o;
    return (lead ? lead + ' at ' : '') + odds.formatOdds(o) + ' means you\'d risk ' + money(risk) + ' to win ' + money(win) +
      ' (or ' + money(risk / 10) + ' to win ' + money(win / 10) + '). To come out even over time, this needs to hit ' +
      odds.formatPct(odds.breakEven(o)) + ' of the time.';
  }

  // The 3-part breakdown (+ "Why .5?" on the first card only). Returns null for a prop type we can't explain.
  function sentences(p, first) {
    var t = TYPES[p.market];
    if (!t) return null;
    var s = {};
    if (t.yesNo) {
      s.plain = t.ask(p.player);
      s.price = p.over === null || p.over === undefined ? 'No price for this one in the snapshot.' : priceSentence(p.over, 'Betting Yes');
    } else {
      s.plain = t.ask(p.player, p.line) + ' Betting the Over = yes. Betting the Under = no.';
      if (p.over !== null && p.over !== undefined) s.price = priceSentence(p.over, 'Betting the Over');
      else if (p.under !== null && p.under !== undefined) s.price = priceSentence(p.under, 'Betting the Under');
      else s.price = 'No price for this one in the snapshot.';
      if (first && p.line % 1 !== 0) s.half = 'The half ' + t.half + ' means there are no ties — he either goes over or under.';
    }
    s.rule = RULE;
    return s;
  }

  // Numbers (odds, $, %, lines) in mono, like everywhere else in the app.
  function withNums(text) {
    return String(text).split(/([−+]?\$?\d[\d,]*(?:\.\d+)?%?)/).map(function (part, i) {
      return i % 2 ? '<span class="num">' + esc(part) + '</span>' : esc(part);
    }).join('');
  }

  function breakdownHtml(s) {
    var h = '<p><b>In plain English:</b> ' + withNums(s.plain) + '</p><p><b>The price:</b> ' + withNums(s.price) + '</p>';
    if (s.half) h += '<p><b>Why .5?:</b> ' + withNums(s.half) + '</p>';
    return render.learnBox(h + '<p><b>One-line rule:</b> ' + esc(s.rule) + '</p>', 'What this means', 'prop-learn');
  }

  function whatIsHtml() {
    return render.learnBox('<p class="learn-title">What\'s a ' + term('prop', 'prop') + '?</p>' +
      '<p><b>The story:</b> ' + withNums(WHAT_IS.story) + '</p><p><b>In the app:</b> ' + esc(WHAT_IS.app) + '</p>' +
      '<p class="rule">' + esc(WHAT_IS.rule) + '</p>', 'Learning moment', 'what-is-prop');
  }

  function sidePrice(word, o) {
    if (o === null || o === undefined) return '';
    return '<span class="side-price">' + term('over-under', word) + ' ' + render.priceHtml(o, odds.breakEven(o)) + '</span>';
  }

  // Collapsed card: "YES → bet $100, win $83.33" + a chance word. Odds and % stay in Show me more.
  function sideRow(word, o) {
    var win = plain.winOn(o);
    if (!win) return '';
    return '<p class="yn-row"><span class="yn-side">' + word + ' \u2192</span> <span>bet $100, win <b class="num">' + esc(win) + '</b></span>' +
      '<span class="chance">' + esc(plain.chanceOfOdds(o)) + '</span></p>';
  }

  // Everything the card showed before (price, %, grade, why/watch-out, the 🧠 breakdown), now behind "Show me more".
  function detailHtml(p, i, rp) {
    var t = TYPES[p.market], s = sentences(p, i === 0), g = p.graded;
    var chip = g
      ? '<span class="chip chip-look">' + term('evidence-score', 'Grade ' + g.grade + (g.score !== null && g.score !== undefined ? ' · ' + g.score + '/100' : ''), 'on-chip') + '</span>'
      : '<span class="chip chip-wait">Learning example — not graded</span>';
    var h = '<div class="card-top"><span class="small">' + esc(rp.game) + ' · ' + esc(rp.day) + '</span>' + chip + '</div>';
    h += '<p class="player">' + teams.badgeHtml(p.team) + esc(p.player) + '</p>';
    h += '<p class="market">' + term(t.term, t.label) + (t.yesNo ? '' : ' · ' + term('line', String(p.line), 'num big')) + '</p>';
    h += '<div class="price">' + (t.yesNo ? sidePrice('Yes', p.over) : sidePrice('Over', p.over) + sidePrice('Under', p.under)) +
      ' <span class="book">' + term('sportsbook', p.book) + '</span></div>';
    if (g) {
      h += '<p class="small">Our grader leans ' + term('over-under', g.side === 'OVER' ? 'Over' : 'Under') + ' <span class="num">' + esc(p.line) + '</span>.</p>';
      h += '<ul class="why">' + g.why.map(function (w) { return '<li>' + esc(w) + '</li>'; }).join('') + '</ul>';
      if (g.watch && g.watch.length) h += '<ul class="watch">' + g.watch.map(function (w) { return '<li>' + esc(w) + '</li>'; }).join('') + '</ul>';
      if (g.tested) h += '<p class="small">' + esc(g.tested) + '</p>';
    }
    return h + breakdownHtml(s);
  }

  function cardHtml(p, i, rp) {
    var t = TYPES[p.market], id = 'rp-' + i;
    var h = '<article class="card prop-real" id="' + id + '" aria-labelledby="' + id + '-name">';
    // Who: initials avatar + team badge in his team's colors (no photos). Both drawn by CSS, with names for screen readers,
    // so the card still reads as the question first.
    h += '<p class="prop-who">' + teams.avatarHtml(p.player, p.team) + teams.badgeHtml(p.team) + '</p>';
    h += '<h2 class="plain-q" id="' + id + '-name">' + esc(plain.propQuestion(p.market, p.player, p.line)) + '</h2>';
    var rows = sideRow('YES', p.over) + (t.yesNo ? '' : sideRow('NO', p.under));
    h += rows || '<p class="small muted">No price for this one yet.</p>';
    if (i === 0) h += '<p class="learn learn-line" role="note">\uD83E\uDDE0 ' + esc(FIRST_TIP) + '</p>';
    return h + render.moreHtml(render.moreId(id), detailHtml(p, i, rp)) + '</article>';
  }
  var FIRST_TIP = 'Bet YES or NO on one player\'s number.';

  // rp = window.BL_DATA.realProps
  function renderRealProps(rp) {
    var shown = rp.props.filter(function (p) { return TYPES[p.market]; });
    var h = '<p class="real-head">Real players from ' + esc(rp.game) + ' (' + esc(rp.day) + '). Practice only.</p>';
    var more = '<p class="small">BetMGM prices captured <span class="num">' + esc(render.formatWhen(rp.captured, 'America/New_York')) + '</span>. ' +
      'Prices are a snapshot from before kickoff and may have changed since. Real players, real prices, no bets.</p>' + whatIsHtml();
    h += render.moreHtml(render.moreId('rp-head'), more);
    return h + shown.map(function (p, i) { return cardHtml(p, i, rp); }).join('');
  }

  return { TYPES: TYPES, RULE: RULE, FIRST_TIP: FIRST_TIP, WHAT_IS: WHAT_IS, priceSentence: priceSentence, sentences: sentences, renderRealProps: renderRealProps };
});

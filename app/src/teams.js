// Team colors and original team badges (no logos, no player photos: trademark and photo rights).
// Colors: nflverse teams_colors_logos.csv (free, open data), columns team_color and team_color2 only,
// fetched 2026-11-27 from github.com/nflverse/nflverse-data/releases/download/teams/teams_colors_logos.csv.
// Logo/wordmark image columns in that file are never used or downloaded by the app.
// Badge = a rounded square in the team's first color with a ring in its second color, and the team code on it.
// Player avatar = a circle with the player's initials, same colors. Text is white or black, whichever reads better (always 4.5:1+).
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else { root.BL = root.BL || {}; root.BL.teams = factory(); }
})(this, function () {
  'use strict';
  // code: [full name, primary color, secondary color]. Codes match nflverse (LA = Rams).
  var TEAMS = {
    ARI: ['Arizona Cardinals', '#97233F', '#000000'], ATL: ['Atlanta Falcons', '#A71930', '#000000'],
    BAL: ['Baltimore Ravens', '#241773', '#9E7C0C'], BUF: ['Buffalo Bills', '#00338D', '#C60C30'],
    CAR: ['Carolina Panthers', '#0085CA', '#000000'], CHI: ['Chicago Bears', '#0B162A', '#E64100'],
    CIN: ['Cincinnati Bengals', '#FB4F14', '#000000'], CLE: ['Cleveland Browns', '#FF3C00', '#311D00'],
    DAL: ['Dallas Cowboys', '#002244', '#B0B7BC'], DEN: ['Denver Broncos', '#002244', '#FB4F14'],
    DET: ['Detroit Lions', '#0076B6', '#B0B7BC'], GB: ['Green Bay Packers', '#203731', '#FFB612'],
    HOU: ['Houston Texans', '#03202F', '#A71930'], IND: ['Indianapolis Colts', '#002C5F', '#A5ACAF'],
    JAX: ['Jacksonville Jaguars', '#006778', '#000000'], KC: ['Kansas City Chiefs', '#E31837', '#FFB612'],
    LA: ['Los Angeles Rams', '#003594', '#FFD100'], LAC: ['Los Angeles Chargers', '#007BC7', '#FFC20E'],
    LV: ['Las Vegas Raiders', '#000000', '#A5ACAF'], MIA: ['Miami Dolphins', '#008E97', '#F58220'],
    MIN: ['Minnesota Vikings', '#4F2683', '#FFC62F'], NE: ['New England Patriots', '#002244', '#C60C30'],
    NO: ['New Orleans Saints', '#D3BC8D', '#000000'], NYG: ['New York Giants', '#0B2265', '#A71930'],
    NYJ: ['New York Jets', '#003F2D', '#000000'], PHI: ['Philadelphia Eagles', '#004C54', '#A5ACAF'],
    PIT: ['Pittsburgh Steelers', '#000000', '#FFB612'], SEA: ['Seattle Seahawks', '#002244', '#69BE28'],
    SF: ['San Francisco 49ers', '#AA0000', '#B3995D'], TB: ['Tampa Bay Buccaneers', '#A71930', '#322F2B'],
    TEN: ['Tennessee Titans', '#4495D2', '#D50A0A'], WAS: ['Washington Commanders', '#5A1414', '#FFB612']
  };
  var NEUTRAL = ['', '#1C2331', '#64748B']; // unknown code: plain grey badge, code still readable
  var SURFACE = '#141923'; // card background (DESIGN.md --bg-surface)
  var BY_NAME = {};
  Object.keys(TEAMS).forEach(function (c) { BY_NAME[TEAMS[c][0].toLowerCase()] = c; });

  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function norm(code) { var c = String(code || '').trim().toUpperCase(); return /^[A-Z]{2,3}$/.test(c) ? c : ''; }
  // { code, name, c1, c2 }. Unknown codes get the neutral colors and the code as the name.
  function get(code) {
    var c = norm(code), t = TEAMS[c] || NEUTRAL;
    return { code: c, name: t[0] || c, c1: t[1], c2: t[2], known: !!TEAMS[c] };
  }
  // "Green Bay Packers" -> "GB" ('' if not a team name).
  function codeOf(fullName) { return BY_NAME[String(fullName || '').trim().toLowerCase()] || ''; }

  // WCAG 2 contrast ratio between two #RRGGBB colors.
  function lum(hex) {
    var n = parseInt(hex.slice(1), 16);
    return [n >> 16, (n >> 8) & 255, n & 255].map(function (v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); })
      .reduce(function (s, v, i) { return s + v * [0.2126, 0.7152, 0.0722][i]; }, 0);
  }
  function contrast(a, b) { var x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); }
  function textOn(bg) { return contrast(bg, '#FFFFFF') >= contrast(bg, '#000000') ? '#FFFFFF' : '#000000'; }
  // The team color that stands out more on a dark card (for the thin accent edge): Broncos orange, Steelers gold.
  function accent(code) { var t = get(code); return contrast(t.c1, SURFACE) >= contrast(t.c2, SURFACE) ? t.c1 : t.c2; }
  function style(t) { return 'background-color:' + t.c1 + ';border-color:' + t.c2 + ';color:' + textOn(t.c1); }

  // "Bo Nix" -> "BN", "Amon-Ra St. Brown" -> "AB", "DK Metcalf" -> "DM".
  function initials(name) {
    var w = String(name || '').replace(/[^A-Za-z\s'-]/g, ' ').trim().split(/\s+/).filter(function (x) { return /[A-Za-z]/.test(x); });
    if (!w.length) return '?';
    var f = w[0].charAt(0), l = w.length > 1 ? w[w.length - 1].charAt(0) : '';
    return (f + l).toUpperCase();
  }

  // Badge as HTML. Default: the code is drawn by CSS (data-code), so it sits next to a team name without
  // repeating it in the page text; screen readers hear the team name (aria-label).
  // opts.text: the code is real text inside the badge (for spots that show only the code: chips, scores).
  function badgeHtml(code, opts) {
    var t = get(code);
    if (!t.code) return '';
    var tag = opts && opts.text;
    return '<span class="tbadge" role="img" aria-label="' + esc(t.name) + '"' + (tag ? '' : ' data-code="' + esc(t.code) + '"') +
      ' style="' + style(t) + '">' + (tag ? esc(t.code) : '') + '</span>';
  }
  // Same as badgeHtml, as a DOM element (news.js and live.js build with the DOM).
  function badgeEl(doc, code, opts) {
    var t = get(code), e = doc.createElement('span');
    if (!t.code) return null;
    e.className = 'tbadge';
    e.setAttribute('role', 'img');
    e.setAttribute('aria-label', t.name);
    e.setAttribute('style', style(t));
    if (opts && opts.text) e.textContent = t.code; else e.setAttribute('data-code', t.code);
    return e;
  }
  // Player avatar: initials (drawn by CSS, like the badge) in his team's colors.
  function avatarHtml(name, code) {
    var t = get(code);
    return '<span class="pavatar" role="img" aria-label="' + esc(String(name || '') + (t.known ? ', ' + t.name : '')) + '" data-initials="' + esc(initials(name)) +
      '" style="' + style(t) + '"></span>';
  }
  function avatarEl(doc, name, code) {
    var t = get(code), e = doc.createElement('span');
    e.className = 'pavatar';
    e.setAttribute('role', 'img');
    e.setAttribute('aria-label', String(name || '') + (t.known ? ', ' + t.name : ''));
    e.setAttribute('data-initials', initials(name));
    e.setAttribute('style', style(t));
    return e;
  }
  // Small two-color dot for filter buttons that already say the code (decorative: the button has the name).
  function dotEl(doc, code) {
    var t = get(code), e = doc.createElement('span');
    e.className = 'tdot';
    e.setAttribute('aria-hidden', 'true');
    e.setAttribute('style', 'background-color:' + t.c1 + ';border-color:' + t.c2);
    return e;
  }
  // Thin two-color edge on top of a game card: away team on the left, home team on the right.
  function edgeHtml(away, home) {
    return '<span class="team-edge" aria-hidden="true"><i style="background-color:' + accent(away) + '"></i><i style="background-color:' + accent(home) + '"></i></span>';
  }

  return { TEAMS: TEAMS, get: get, codeOf: codeOf, contrast: contrast, textOn: textOn, accent: accent, initials: initials,
    badgeHtml: badgeHtml, badgeEl: badgeEl, avatarHtml: avatarHtml, avatarEl: avatarEl, dotEl: dotEl, edgeHtml: edgeHtml };
});

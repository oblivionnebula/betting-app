#!/usr/bin/env node
// Builds app/index.html: one self-contained file (inline CSS, JS and demo data)
// that works when downloaded and double-clicked. Node built-ins only.
// Usage: node app/build.js                          -> app/index.html
//        node app/build.js --public                 -> dist/public/index.html, real sportsbook prop prices removed
//        node app/build.js --public --with-prices   -> dist/public/index.html, prices kept
// Lesson videos stay separate files (app/videos/, never inlined); --public copies them to dist/public/videos/.
'use strict';
const fs = require('fs');
const path = require('path');

const SRC = path.join(__dirname, 'src');
const OUT = path.join(__dirname, 'index.html');
const DEMO = path.join(__dirname, 'samples', 'demo-snapshot.json');
const DATA = path.join(__dirname, 'samples', 'app-data.json');
const PUBLIC_OUT = path.join(__dirname, '..', 'dist', 'public', 'index.html');
const VIDEOS = path.join(__dirname, 'videos');

// Order matters: each module may use the ones before it via window.BL.
const SCRIPTS = ['odds.js', 'teams.js', 'plain.js', 'grading.js', 'sportsbook.js', 'freshness.js', 'schema.js', 'glossary.js', 'cards.js', 'render.js', 'props-real.js', 'parlay.js', 'parlay-view.js', 'slip.js', 'ui.js', 'practice.js', 'games.js', 'live.js', 'news.js', 'picks.js', 'lessons.js', 'ev.js', 'compare.js', 'lesson-view.js', 'results.js', 'slip-ui.js', 'screens.js'];

function read(file) { return fs.readFileSync(file, 'utf8'); }

// Keeps "</script>" or "<!--" inside data from ending the inline script early.
function safeInline(s) { return s.replace(/</g, '\\u003c'); }

// Bundled fonts (SIL Open Font License, see fonts/OFL.txt): inlined so the app needs no internet.
const FONTS = [
  ['Inter', 400, 'inter-latin-400-normal.woff2'], ['Inter', 600, 'inter-latin-600-normal.woff2'],
  ['Inter', 700, 'inter-latin-700-normal.woff2'], ['Inter', 800, 'inter-latin-800-normal.woff2'],
  ['Barlow Condensed', 600, 'barlow-condensed-latin-600-normal.woff2'], ['Barlow Condensed', 700, 'barlow-condensed-latin-700-normal.woff2'],
  ['Barlow Condensed', 800, 'barlow-condensed-latin-800-normal.woff2'],
];
function fontFaces() {
  return FONTS.map(([family, weight, file]) => "@font-face{font-family:'" + family + "';font-style:normal;font-weight:" + weight +
    ";font-display:swap;src:url(data:font/woff2;base64," + fs.readFileSync(path.join(__dirname, 'fonts', file)).toString('base64') + ") format('woff2');}").join('\n');
}

// Public version without prices: drop the real sportsbook prop prices (EndzoneAPI snapshots) from our picks.
// Lines, grades and reasons stay; only the odds go (and the reason line that repeats the price).
function withoutPrices(data) {
  const out = JSON.parse(JSON.stringify(data));
  const R = out.results || {};
  ['forward', 'lookback'].forEach((k) => (R[k] || []).forEach((p) => {
    delete p.odds;
    if (Array.isArray(p.why)) p.why = p.why.filter((w) => !/^Price\b/i.test(w));
  }));
  delete out.realProps; // Learn > Props real cards are built around their prices, so they're left out entirely
  return out;
}

// opts: { public: true } for the public site; { public: true, prices: true } keeps the prices.
// opts.dataFile: use another app-data JSON (tests use a frozen copy so a data refresh doesn't break them).
function buildHtml(opts) {
  opts = opts || {};
  const demo = JSON.parse(read(DEMO)); // fails loudly if the sample is broken JSON
  let data = JSON.parse(read(opts.dataFile || DATA)); // real games/results/backtests (scripts/build_app_data.py)
  if (opts.public && !opts.prices) data = withoutPrices(data);
  const parts = ['// Demo snapshot (from app/samples/demo-snapshot.json)\nwindow.BL_DEMO = ' + safeInline(JSON.stringify(demo)) + ';',
    '// Real data (from app/samples/app-data.json)\nwindow.BL_DATA = ' + safeInline(JSON.stringify(data)) + ';'];
  if (opts.public) parts.push('// Public version\nwindow.BL_PUBLIC = ' + JSON.stringify({ prices: !!opts.prices }) + ';');
  SCRIPTS.forEach((name) => {
    const code = read(path.join(SRC, name));
    if (/<\/script/i.test(code)) throw new Error(name + ' contains "</script", which would break inlining');
    parts.push('// ---- ' + name + ' ----\n' + code.trim());
  });
  return read(path.join(SRC, 'index.template.html'))
    .replace('/*@@STYLES@@*/', () => fontFaces() + '\n' + read(path.join(SRC, 'styles.css')).trim())
    .replace('/*@@SCRIPTS@@*/', () => parts.join('\n\n'));
}

if (require.main === module) {
  const args = process.argv.slice(2);
  const isPublic = args.includes('--public');
  const out = isPublic ? PUBLIC_OUT : OUT;
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, buildHtml({ public: isPublic, prices: args.includes('--with-prices') }));
  // The private build keeps app/index.html and app/videos/ side by side; the public site gets its own copy.
  if (isPublic && fs.existsSync(VIDEOS)) fs.cpSync(VIDEOS, path.join(path.dirname(out), 'videos'), { recursive: true });
  console.log('Built ' + path.relative(process.cwd(), out) + (isPublic ? (args.includes('--with-prices') ? ' (public, with prices)' : ' (public, without prices)') : ''));
}

module.exports = { buildHtml, withoutPrices, OUT, PUBLIC_OUT, VIDEOS };

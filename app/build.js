#!/usr/bin/env node
// Builds app/index.html: one self-contained file (inline CSS, JS and demo data)
// that works when downloaded and double-clicked. Node built-ins only.
// Usage: node app/build.js
'use strict';
const fs = require('fs');
const path = require('path');

const SRC = path.join(__dirname, 'src');
const OUT = path.join(__dirname, 'index.html');
const DEMO = path.join(__dirname, 'samples', 'demo-snapshot.json');
const DATA = path.join(__dirname, 'samples', 'app-data.json');

// Order matters: each module may use the ones before it via window.BL.
const SCRIPTS = ['odds.js', 'grading.js', 'sportsbook.js', 'freshness.js', 'schema.js', 'glossary.js', 'cards.js', 'render.js', 'parlay.js', 'parlay-view.js', 'ui.js', 'practice.js', 'games.js', 'live.js', 'news.js', 'results.js', 'screens.js'];

function read(file) { return fs.readFileSync(file, 'utf8'); }

// Keeps "</script>" or "<!--" inside data from ending the inline script early.
function safeInline(s) { return s.replace(/</g, '\\u003c'); }

// Bundled fonts (SIL Open Font License, see fonts/OFL.txt): inlined so the app needs no internet.
const FONTS = [
  ['Inter', 400, 'inter-latin-400-normal.woff2'], ['Inter', 500, 'inter-latin-500-normal.woff2'], ['Inter', 600, 'inter-latin-600-normal.woff2'],
  ['JetBrains Mono', 500, 'jetbrains-mono-latin-500-normal.woff2'], ['JetBrains Mono', 600, 'jetbrains-mono-latin-600-normal.woff2'], ['JetBrains Mono', 700, 'jetbrains-mono-latin-700-normal.woff2'],
  ['Plus Jakarta Sans', 600, 'plus-jakarta-sans-latin-600-normal.woff2'], ['Plus Jakarta Sans', 700, 'plus-jakarta-sans-latin-700-normal.woff2'], ['Plus Jakarta Sans', 800, 'plus-jakarta-sans-latin-800-normal.woff2'],
];
function fontFaces() {
  return FONTS.map(([family, weight, file]) => "@font-face{font-family:'" + family + "';font-style:normal;font-weight:" + weight +
    ";font-display:swap;src:url(data:font/woff2;base64," + fs.readFileSync(path.join(__dirname, 'fonts', file)).toString('base64') + ") format('woff2');}").join('\n');
}

function buildHtml() {
  const demo = JSON.parse(read(DEMO)); // fails loudly if the sample is broken JSON
  const data = JSON.parse(read(DATA)); // real games/results/backtests (scripts/build_app_data.py)
  const parts = ['// Demo snapshot (from app/samples/demo-snapshot.json)\nwindow.BL_DEMO = ' + safeInline(JSON.stringify(demo)) + ';',
    '// Real data (from app/samples/app-data.json)\nwindow.BL_DATA = ' + safeInline(JSON.stringify(data)) + ';'];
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
  fs.writeFileSync(OUT, buildHtml());
  console.log('Built ' + path.relative(process.cwd(), OUT));
}

module.exports = { buildHtml, OUT };

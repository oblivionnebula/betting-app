#!/usr/bin/env node
// Builds design/concepts/index.html: ONE self-contained file (no network requests).
// Plain Node, no packages. Run: node design/concepts/build.js
'use strict';
const fs = require('fs');
const path = require('path');

// The concepts, in gallery order. To add one: drop src/NN-slug.js (+ optional src/NN-slug.css) in and list it here.
const CONCEPTS = [
  '01-calm-glass',
  '02-night-neon',
  '03-editorial',
  '04-terminal',
  '05-arcade',
  '06-street-poster',
  '07-soft-clay',
  '08-one-lime',
  '09-swipe-deck',
  '10-cinematic',
];

const SRC = path.join(__dirname, 'src');
const APP = path.join(__dirname, '..', '..', 'app');
const read = (p) => fs.readFileSync(p, 'utf8');

// Bundled fonts (SIL Open Font License, app/fonts/OFL.txt), same set as the app.
const FONTS = [
  ['Inter', 400, 'inter-latin-400-normal.woff2'], ['Inter', 600, 'inter-latin-600-normal.woff2'],
  ['Inter', 700, 'inter-latin-700-normal.woff2'], ['Inter', 800, 'inter-latin-800-normal.woff2'],
  ['Barlow Condensed', 800, 'barlow-condensed-latin-800-normal.woff2'],
];
const fontFaces = () => FONTS.map(([family, weight, file]) =>
  "@font-face{font-family:'" + family + "';font-style:normal;font-weight:" + weight + ';font-display:block;src:url(data:font/woff2;base64,' +
  fs.readFileSync(path.join(APP, 'fonts', file)).toString('base64') + ") format('woff2');}").join('\n');

// The FTS flask, copied exactly from the app's header (app/src/index.template.html).
function flask() {
  const tpl = read(path.join(APP, 'src', 'index.template.html'));
  const m = tpl.match(/<svg class="lab-brand-icon"[\s\S]*?<\/svg>/);
  if (!m) throw new Error('Flask SVG not found in app/src/index.template.html');
  return m[0].replace('class="lab-brand-icon"', 'class="flask"');
}

let css = '', js = '';
for (const name of CONCEPTS) {
  const cssFile = path.join(SRC, name + '.css'), jsFile = path.join(SRC, name + '.js');
  if (!fs.existsSync(jsFile)) throw new Error('Missing ' + jsFile);
  if (fs.existsSync(cssFile)) css += '/* ' + name + ' */\n' + read(cssFile).trim() + '\n';
  js += '/* ' + name + ' */\n' + read(jsFile).trim() + '\n';
}

const out = read(path.join(SRC, 'shell.html'))
  .replace('/*@@FONTS@@*/', () => fontFaces())
  .replace('@@FLASK@@', () => flask())
  .replace('/*@@CONCEPT_CSS@@*/', () => css.trim())
  .replace('/*@@CONCEPT_JS@@*/', () => js.trim());

// Guard: nothing in the file may load from the network.
const net = out.match(/(?:src|href)\s*=\s*["']?(?:https?:)?\/\/|url\(\s*["']?(?:https?:)?\/\/|@import/i);
if (net) throw new Error('Network reference found in output: ' + net[0]);

const dest = path.join(__dirname, 'index.html');
fs.writeFileSync(dest, out);
console.log('Wrote ' + path.relative(process.cwd(), dest) + ' (' + Math.round(out.length / 1024) + ' KB, ' + CONCEPTS.length + ' concepts)');

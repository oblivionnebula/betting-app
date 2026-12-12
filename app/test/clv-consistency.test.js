// The CLV numbers in the glossary and in lesson 11 must match, so they can't drift apart. Run: node --test
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const glossary = require('../src/glossary.js');
const { LESSONS } = require('../src/lessons.js');

test('CLV: glossary technical text has 52.4%, 54.3% and 1.9 points', () => {
  const t = glossary.TERMS.clv.technical;
  ['52.4%', '54.3%', '1.9 points'].forEach((s) => assert.ok(t.includes(s), 'glossary clv missing ' + s));
});

test('CLV: lesson 11 has the same 54.3% and 1.9 points', () => {
  const lesson = LESSONS.find((l) => l.id === 'closing-line-value');
  assert.ok(lesson, 'lesson closing-line-value');
  const text = JSON.stringify(lesson);
  ['54.3%', '1.9 points'].forEach((s) => assert.ok(text.includes(s), 'lesson 11 missing ' + s));
});

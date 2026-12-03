// W2l Tester edge cases: plain.bannedIn skips only exact real QB names; promise words are still caught.
// Same cases as scripts/test_banned_in_edges.py so the JS and Python rules stay in step.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const P = require('../src/plain.js');
const C = require('./fixtures/w2l-banned-cases.json');

test('W2l edges: punctuation around a real name is fine; spacing, case, extra promise words are caught', () => {
  C.allowed.forEach((t) => assert.equal(P.bannedIn(t, C.real_names), null, JSON.stringify(t)));
  C.caught.forEach((t) => assert.ok(P.bannedIn(t, C.real_names), JSON.stringify(t)));
});

test('W2l edges: regex characters in names are literal, not patterns', () => {
  C.special_allowed.forEach((t) => assert.equal(P.bannedIn(t, C.special_names), null, JSON.stringify(t)));
  C.special_caught.forEach((t) => assert.ok(P.bannedIn(t, C.special_names), JSON.stringify(t)));
});

test('W2l edges: empty, missing or junk name lists exempt nothing; odd text does not throw', () => {
  [[], null, undefined, new Set(), [null, 5, '']].forEach((names) => {
    assert.equal(P.bannedIn('Drew Lock starts', names), 'Lock');
    assert.equal(P.bannedIn('guaranteed', names), 'guaranteed');
  });
  [null, undefined, 12345, ''].forEach((t) => assert.equal(P.bannedIn(t, C.real_names), null));
});

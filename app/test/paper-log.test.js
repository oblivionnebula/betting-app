// W2c paper log integrity (spec docs/specs/w2-football-picks.md §4 check 5). The real files written by
// scripts/paper_log.py: every football pick was saved BEFORE kickoff, and nothing already saved was changed
// (compared with the version in git HEAD, when there is one). Practice only. Run: node --test
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const ROOT = path.join(__dirname, '..', '..');
const PICKS = 'data/paper/football-picks.json';
const GRADES = 'data/paper/football-grades.json';
const read = (rel) => (fs.existsSync(path.join(ROOT, rel)) ? JSON.parse(fs.readFileSync(path.join(ROOT, rel), 'utf8')) : null);
function atHead(rel) {
  try {
    return JSON.parse(execFileSync('git', ['show', `HEAD:${rel}`], { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }));
  } catch (e) {
    return null; // not committed yet
  }
}
const key = (e) => `${e.game_id}|${e.market}`;

test('every paper pick was logged before kickoff', () => {
  const book = read(PICKS);
  if (!book) return;
  for (const e of book.entries) {
    assert.match(e.logged_at, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/, key(e));
    assert.match(e.kickoff, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/, key(e));
    assert.ok(Date.parse(e.logged_at) < Date.parse(e.kickoff), `${key(e)} logged at ${e.logged_at}, kickoff ${e.kickoff}`);
    assert.equal(e.label, 'Practice', key(e));
  }
});

test('one entry per game and market', () => {
  for (const [rel, list] of [[PICKS, 'entries'], [GRADES, 'grades']]) {
    const f = read(rel);
    if (!f) continue;
    const keys = f[list].map(key);
    assert.equal(new Set(keys).size, keys.length, `${rel} has a duplicate game + market`);
  }
});

test('nothing already saved was changed or removed (append-only vs git HEAD)', () => {
  for (const [rel, list] of [[PICKS, 'entries'], [GRADES, 'grades']]) {
    const old = atHead(rel);
    if (!old) continue;
    const now = read(rel);
    assert.ok(now, `${rel} was deleted`);
    assert.ok(now[list].length >= old[list].length, `${rel} lost entries`);
    old[list].forEach((e, i) => assert.deepEqual(now[list][i], e, `${rel} entry ${i} (${key(e)}) was changed`));
  }
});

test('grades point to logged picks and never come before kickoff', () => {
  const book = read(PICKS);
  const grades = read(GRADES);
  if (!book || !grades) return;
  const byKey = new Map(book.entries.map((e) => [key(e), e]));
  for (const g of grades.grades) {
    const e = byKey.get(key(g));
    assert.ok(e, `grade ${key(g)} has no logged pick`);
    assert.equal(g.logged_at, e.logged_at, key(g));
    assert.ok(['won', 'lost', 'push'].includes(g.result), key(g));
    assert.ok(Date.parse(g.graded_at) > Date.parse(e.kickoff), `${key(g)} graded before kickoff`);
  }
});

// W2c paper log integrity (spec docs/specs/w2-football-picks.md §4 check 5). The real files written by
// scripts/paper_log.py: every football pick was saved BEFORE kickoff, and nothing already saved was changed
// (compared with every committed version since the branch left main: the merge-base with main plus each commit on
// this branch that touched the file, so an edit that was already committed is caught too). Practice only.
// Run: node --test
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { execFileSync } = require('child_process');

const ROOT = path.join(__dirname, '..', '..');
const PICKS = 'data/paper/football-picks.json';
const GRADES = 'data/paper/football-grades.json';
const read = (rel) => (fs.existsSync(path.join(ROOT, rel)) ? JSON.parse(fs.readFileSync(path.join(ROOT, rel), 'utf8')) : null);
const git = (cwd, args) =>
  execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 1 << 28 });
function showAt(cwd, rev, rel) {
  try {
    return JSON.parse(git(cwd, ['show', `${rev}:${rel}`]));
  } catch (e) {
    return null; // the file isn't in that commit
  }
}
// Every earlier version of `rel` to check against: the merge-base with main (if main has the file), then each commit
// from there to HEAD that changed it, oldest first (so if main doesn't have it yet, the first one is the commit that
// added it), then HEAD. null = no git history here (then the test skips and says why).
function earlierVersions(cwd, rel) {
  try {
    git(cwd, ['rev-parse', 'HEAD']);
  } catch (e) {
    return null;
  }
  let base = null;
  for (const ref of ['origin/main', 'main']) {
    try {
      base = git(cwd, ['merge-base', 'HEAD', ref]).trim();
      break;
    } catch (e) { /* that ref doesn't exist here */ }
  }
  const out = [];
  if (base) {
    const o = showAt(cwd, base, rel);
    if (o) out.push({ at: `merge-base with main ${base.slice(0, 7)}`, obj: o });
  }
  const commits = git(cwd, ['log', '--format=%H', '--reverse', base ? `${base}..HEAD` : 'HEAD', '--', rel]).split('\n').filter(Boolean);
  for (const c of [...commits, 'HEAD']) {
    const o = showAt(cwd, c, rel);
    if (o) out.push({ at: c === 'HEAD' ? 'HEAD' : `commit ${c.slice(0, 7)}`, obj: o });
  }
  return out;
}
// Problems if any entry (or run record) in an earlier version is missing or different in `now`.
function appendOnlyProblems(versions, now, lists) {
  const problems = [];
  for (const { at, obj } of versions) {
    for (const list of lists) {
      const old = obj[list] || [];
      const cur = (now && now[list]) || [];
      if (cur.length < old.length) problems.push(`${list}: ${old.length - cur.length} removed since ${at}`);
      old.forEach((e, i) => {
        try {
          assert.deepEqual(cur[i], e);
        } catch (err) {
          problems.push(`${list} #${i} (${e.game_id ? key(e) : e.logged_at}) changed since ${at}`);
        }
      });
    }
  }
  return problems;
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

const FILES = [[PICKS, ['entries', 'runs']], [GRADES, ['grades']]];

test('nothing already saved was changed or removed (append-only vs merge-base with main and every commit since)', (t) => {
  for (const [rel, lists] of FILES) {
    const versions = earlierVersions(ROOT, rel);
    if (versions === null) {
      t.skip('no git history here, so earlier versions of the paper log cannot be compared');
      return;
    }
    if (!versions.length) continue; // never committed yet
    const now = read(rel);
    assert.ok(now, `${rel} was deleted`);
    assert.deepEqual(appendOnlyProblems(versions, now, lists), [], rel);
  }
});

test('the append-only check catches an edit that was already committed on the branch', (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'paper-log-'));
  try {
    try {
      git(dir, ['init', '-q', '-b', 'main']);
    } catch (e) {
      t.skip('git is not available here');
      return;
    }
    const cfg = ['-c', 'user.name=test', '-c', 'user.email=test@example.com', '-c', 'commit.gpgsign=false'];
    const write = (obj) => fs.writeFileSync(path.join(dir, 'log.json'), JSON.stringify(obj));
    const commit = (msg) => { git(dir, ['add', '.']); git(dir, [...cfg, 'commit', '-q', '-m', msg]); };
    const e1 = { game_id: 'G1', market: 'spread', line: -1.5 };
    const e2 = { game_id: 'G2', market: 'total', line: 43.5 };
    fs.writeFileSync(path.join(dir, 'other.txt'), 'x');
    commit('main without the log'); // main doesn't have the file yet
    git(dir, ['checkout', '-q', '-b', 'night']);
    write({ entries: [e1] });
    commit('log G1');
    write({ entries: [e1, e2] });
    commit('log G2');
    const ok = JSON.parse(fs.readFileSync(path.join(dir, 'log.json'), 'utf8'));
    assert.deepEqual(appendOnlyProblems(earlierVersions(dir, 'log.json'), ok, ['entries']), []);
    write({ entries: [{ ...e1, line: -3 }, e2] }); // edit the first entry ...
    commit('quietly move G1'); // ... and commit it, so HEAD alone looks fine
    const now = JSON.parse(fs.readFileSync(path.join(dir, 'log.json'), 'utf8'));
    const v = earlierVersions(dir, 'log.json');
    assert.deepEqual(appendOnlyProblems(v.filter((x) => x.at === 'HEAD'), now, ['entries']), []); // HEAD-only misses it
    const problems = appendOnlyProblems(v, now, ['entries']);
    assert.ok(problems.some((p) => p.startsWith('entries #0 (G1|spread) changed')), problems.join('; '));
    write({ entries: [e2] }); // removal is caught too
    commit('drop G1');
    assert.ok(appendOnlyProblems(earlierVersions(dir, 'log.json'), { entries: [e2] }, ['entries']).length > 0);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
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

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { tmp, g, put } from './_init.helper.mjs';
import { statusLines } from '../src/minutes.mjs';

// keep-board-from-waiting AC5: what was read of the records' history is kept in .buddy/ and only the commits made since are read; whatever happened to the
// repository, the answer is the one a full reading gives. A full reading is the same function with nothing kept.
const KEPT = '.buddy/status-history.json';
const A = 'docs/buddy/backlog/2026-11-01-a/change.md', B = 'docs/buddy/backlog/2026-11-02-b/change.md', MOVED = 'docs/buddy/milestones/v1/2026-11-01-a/change.md';
const record = (status, n = 0) => `---\nstatus: ${status}\ncreated: 2026-11-01T08:00:00Z\n---\n# a\n\n${'Line of the record, the same before and after it moves.\n'.repeat(8)}${n}\n`;
let day = 1;
const commit = (d, msg, at = `2026-11-${String(++day).padStart(2, '0')}T10:00:00Z`) => { g(d, 'add -A docs'); process.env.GIT_COMMITTER_DATE = at; try { g(d, `commit -q --allow-empty -m ${msg} --date ${at}`); } finally { delete process.env.GIT_COMMITTER_DATE; } };
const set = (d, file, status, msg, at) => { put(d, { [file]: record(status) }); commit(d, msg, at); };
const repo = () => { day = 1; const d = tmp(); g(d, 'init -q -b main'); put(d, { '.gitignore': '.buddy/\n' }); g(d, 'add .gitignore'); set(d, A, 'refining', 'a'); set(d, B, 'refining', 'b'); set(d, A, 'building', 'a2'); return d; };
const lines = (d, files = [A, B, MOVED]) => { const of = statusLines(d); return files.map(file => of({ file, data: { status: 'accepted', created: '2026-11-01T08:00:00Z', updated: '2030-01-01T10:00:00Z' } })); };
const full = d => { const file = path.join(d, KEPT); const was = fs.existsSync(file) ? fs.readFileSync(file) : null; fs.rmSync(file, { force: true }); const r = lines(d); if (was) fs.writeFileSync(file, was); else fs.rmSync(file, { force: true }); return r; };
const kept = d => JSON.parse(fs.readFileSync(path.join(d, KEPT), 'utf8'));
// The kept reading is marked: a status no commit holds shows that what follows came from the file and not from reading the history again.
const mark = d => { const k = kept(d); k.commits[0].ops.push(['s', 'marker', 'ready']); fs.writeFileSync(path.join(d, KEPT), JSON.stringify(k)); };
const marked = d => kept(d).commits.some(c => c.ops.some(o => o[1] === 'marker'));
const same = (d, what) => { const seen = lines(d); assert.deepEqual(seen, full(d), what); return seen; };

test('the second reading reads only the new commits and says what a full reading says: a new state, a record moved, one not committed', () => {
  const d = repo(); lines(d); const head = kept(d).head; mark(d);
  lines(d); assert.equal(kept(d).head, head);
  set(d, A, 'delivered', 'a3');
  fs.mkdirSync(path.dirname(path.join(d, MOVED)), { recursive: true }); fs.renameSync(path.join(d, A), path.join(d, MOVED)); put(d, { [MOVED]: record('rework', 1) }); commit(d, 'moved');   // moved past what was kept
  put(d, { [B]: record('ready') });                                                                                                                             // not committed
  const [a, b, moved] = same(d);
  assert.ok(marked(d), 'what was kept was used'); assert.notEqual(kept(d).head, head);
  assert.deepEqual(moved.map(x => x[1]), ['refining', 'building', 'delivered', 'rework', 'accepted']); assert.equal(a.length, 1); assert.equal(b.at(-1)[1], 'accepted');
});

test('a merged branch whose commits are older than what was kept is read in its place', () => {
  const d = repo(); g(d, 'checkout -q -b side'); set(d, B, 'building', 'side', '2026-11-03T12:00:00Z'); g(d, 'checkout -q main'); set(d, A, 'delivered', 'later', '2026-11-28T10:00:00Z');
  lines(d); mark(d); g(d, 'merge -q --no-ff -m merge side');
  const [, b] = same(d); assert.ok(marked(d)); assert.deepEqual(b.map(x => x[1]), ['refining', 'building', 'accepted']);
});

test('history rewritten, or another line of work checked out: all is read again', () => {
  const d = repo(); lines(d); mark(d);
  put(d, { [A]: record('ready') }); g(d, 'add -A docs'); g(d, 'commit -q --amend -m rewritten');
  const [a] = same(d); assert.ok(!marked(d)); assert.deepEqual(a.map(x => x[1]), ['refining', 'ready', 'accepted']);
  mark(d); g(d, 'reset -q --hard HEAD~1'); same(d); assert.ok(!marked(d), 'the kept commit is ahead of the one checked out');
});

test('a damaged or half-written file is read over; a reading git could not make is not kept; a shallow clone whose cut moved is read again', () => {
  const d = repo(); const expect = lines(d);
  for (const broken of ['{', '{"schema":"buddy/status-history@1","head":"x"}', 'null', JSON.stringify({ ...kept(d), head: '0'.repeat(40) })]) {
    fs.writeFileSync(path.join(d, KEPT), broken); assert.deepEqual(lines(d), expect, broken); assert.equal(kept(d).commits.length >= 3, true);
  }
  const s = path.join(tmp(), 'shallow'); g(tmp(), `clone -q --depth 1 "file://${d.replaceAll('\\', '/')}" "${s}"`);
  lines(s); assert.equal(kept(s).commits.length, 1);
  g(s, 'fetch -q --unshallow'); assert.deepEqual(same(s, 'deepened'), expect); assert.equal(kept(s).commits.length, 3);
  const empty = tmp(); g(empty, 'init -q'); assert.deepEqual(statusLines(empty)({ file: A, data: {} }), []); assert.equal(fs.existsSync(path.join(empty, KEPT)), false);
});

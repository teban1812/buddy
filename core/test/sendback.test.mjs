import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { startSlice, startMilestone, readSlice, moveSlice, stepAddTo, stepSetIn, stepsOf } from '../src/slicestore.mjs';
import { verify } from '../src/verify.mjs';
import { toReady, withWays } from './_ready.helper.mjs';

// A change being built goes back to definition only on the owner's word, keeping Dev's ticks (send-building-change-back-to-refining AC1),
// and is never marked delivered by hand: only the check does it (AC2).
const BUDDY = fileURLToPath(new URL('../bin/buddy.mjs', import.meta.url));
const repo = () => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'sb-')); fs.mkdirSync(path.join(d, 'docs')); return d; };
const run = (d, ...a) => spawnSync(process.execPath, [BUDDY, ...a, '--repo', d], { encoding: 'utf8' });
const building = d => {
  const s = startSlice({ repo: d, title: 'Save books', request: 'A list', criteria: ['Shows saved books'], excludes: ['Sharing the list'] });
  stepAddTo(d, s.id, 'First'); stepAddTo(d, s.id, 'Second');
  withWays(d, s.id); for (const to of ['ready', 'building']) moveSlice(d, s.id, to);
  stepSetIn(d, s.id, '1', true); return s.id;
};

test('AC1: on the owner\'s word a change being built goes back to definition in one move, and its finished steps stay ticked', () => {
  const d = repo(); const id = building(d);
  const r = run(d, 'move', id, 'refining', '--by', 'owner'); assert.equal(r.status, 0, r.stderr);
  const s = readSlice(d, id); assert.equal(s.data.status, 'refining');
  assert.deepEqual(stepsOf(s).map(x => [x.num, x.done]), [['1', true], ['2', false]]);
  assert.equal(run(d, 'criteria', 'edit', id, 'AC1', 'Shows saved books, newest first').status, 0);   // the criterion is corrected while it is defined again
  toReady(d, id); moveSlice(d, id, 'building'); assert.equal(stepsOf(readSlice(d, id))[0].done, true);
  assert.deepEqual(verify([path.join(d, 'docs')], { canonical: true }).problems, []);
});
test('AC1: the move back to definition is committed at once as the owner\'s decision', () => {
  const d = repo(); const git = (...a) => spawnSync('git', a, { cwd: d, encoding: 'utf8' });
  git('init', '-q'); git('config', 'user.email', 't@example.com'); git('config', 'user.name', 'T'); git('config', 'core.hooksPath', '.nohooks');
  const id = building(d); git('add', 'docs'); git('commit', '-q', '-m', 'chore: start');
  assert.equal(run(d, 'move', id, 'refining', '--by', 'owner').status, 0);
  assert.match(git('log', '-1', '--format=%s').stdout, /record the owner's decision to send save-books back to definition/);
  assert.equal(git('status', '--porcelain').stdout.trim(), '');
});
test('AC1: without the owner\'s word the move back to definition is refused and the change stays as it was', () => {
  const d = repo(); const id = building(d);
  const r = run(d, 'move', id, 'refining'); assert.equal(r.status, 1);
  assert.match(r.stderr, /only the Product Owner sends a change being built back to definition.*--by owner/);
  assert.equal(readSlice(d, id).data.status, 'building');
  assert.throws(() => moveSlice(d, id, 'refining', { by: 'buddy' }), /only the Product Owner/);
});
test('AC1: a milestone being built does not go back to refining (its goal is reworded instead)', () => {
  const d = repo(); startMilestone({ repo: d, title: 'First release', name: 'mvp', request: 'r', criteria: ['Works'], excludes: ['Nothing beyond the criteria above'] });
  for (const to of ['ready', 'building']) moveSlice(d, 'mvp', to);
  assert.throws(() => moveSlice(d, 'mvp', 'refining', { by: 'owner' }), /buddy milestone goal/);
});
test('AC2: a change being built is not marked delivered by hand; the refusal says to run the check or send it back to definition', () => {
  const d = repo(); const id = building(d);
  const r = run(d, 'move', id, 'delivered'); assert.equal(r.status, 1);
  assert.match(r.stderr, /only the check marks it delivered: run the checkpoint .*if its goal is wrong, send it back to definition on the owner's word \(buddy move save-books refining --by owner\)/);
  assert.equal(readSlice(d, id).data.status, 'building');
});
test('AC2: what the check does still delivers it, and a milestone is still delivered by hand', () => {
  const d = repo(); const id = building(d);
  moveSlice(d, id, 'delivered'); assert.equal(readSlice(d, id).data.status, 'delivered');   // the checkpoint's own move
  startMilestone({ repo: d, title: 'First release', name: 'mvp', request: 'r', criteria: ['Works'], excludes: ['Nothing beyond the criteria above'] });
  for (const to of ['ready', 'building']) moveSlice(d, 'mvp', to);
  const r = run(d, 'move', 'mvp', 'delivered'); assert.equal(r.status, 0, r.stderr); assert.equal(readSlice(d, 'mvp').data.status, 'delivered');
});

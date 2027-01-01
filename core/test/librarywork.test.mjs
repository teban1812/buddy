// R318: the reviewer sees the work a change does in the project's companion library (review-library-work).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { claudeReviewer, setLibraryFolder, libraryFolder, libraryWork } from '../src/checkpoint.mjs';
import { moveSlice } from '../src/slicestore.mjs';
import { setup, run, clean, G, commitAll } from './_checkpointslice.helper.mjs';

const CLAUDE_ONLY = (() => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'lw-')); fs.mkdirSync(path.join(d, 'bin')); fs.writeFileSync(path.join(d, 'bin/claude'), '#!/bin/sh\n'); fs.chmodSync(path.join(d, 'bin/claude'), 0o755); return { PATH: path.join(d, 'bin'), BUDDY_HOME: path.join(d, 'home'), CLAUDE_PLUGIN_ROOT: '/x' }; })();
const AGY = (() => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'lw-agy-')); fs.mkdirSync(path.join(d, 'bin')); fs.writeFileSync(path.join(d, 'bin/agy'), '#!/bin/sh\nprintf "gemini-4-neon-high\\tNeon\\n"\n'); fs.chmodSync(path.join(d, 'bin/agy'), 0o755); return { PATH: path.join(d, 'bin'), BUDDY_HOME: path.join(d, 'home'), BUDDY_TOOL: 'agy' }; })();
const VERDICT = JSON.stringify(clean());

// A library repository with one commit for `piece` and one for another piece.
function library(piece) {
  const l = fs.mkdtempSync(path.join(os.tmpdir(), 'lib-')); G(l, 'init', '-q', '-b', 'main');
  fs.writeFileSync(path.join(l, 'README.md'), 'library\n'); commitAll(l, 'base');
  fs.mkdirSync(path.join(l, 'standards')); fs.writeFileSync(path.join(l, 'standards/rule.md'), '# must: RULE-THIS-PIECE\n');
  G(l, 'add', '-A'); G(l, 'commit', '-qm', `feat: add a rule\n\nSlice: ${piece}`);
  fs.writeFileSync(path.join(l, 'standards/other.md'), '# must: RULE-OTHER-PIECE\n');
  G(l, 'add', '-A'); G(l, 'commit', '-qm', 'feat: add another rule\n\nSlice: some-other-piece');
  return l;
}
const capture = (env, onCall) => claudeReviewer({ env, spawn: (cmd, args, o) => { onCall({ cmd, args, o }); return env === AGY ? { status: 0, stdout: JSON.stringify({ event: 'result', result: { response: VERDICT } }), stderr: '' } : { status: 0, stdout: JSON.stringify({ type: 'result', result: VERDICT }), stderr: '' }; } });

test('AC2: the library folder is named once for the project, kept out of git, and refused when it is not a git repository', () => {
  const { d } = setup(); const l = library('x');
  assert.equal(libraryFolder(d), null);
  assert.throws(() => setLibraryFolder(d, path.join(l, 'nope')), /not a folder/);
  const plain = fs.mkdtempSync(path.join(os.tmpdir(), 'plain-')); assert.throws(() => setLibraryFolder(d, plain), /not a git repository/);
  assert.equal(setLibraryFolder(d, l), fs.realpathSync.native(l)); assert.equal(libraryFolder(d), fs.realpathSync.native(l));
  assert.equal(G(d, 'status', '--porcelain', '--untracked-files=all').split('\n').filter(x => /\.buddy|config/.test(x)).length, 0, 'nothing to commit');
});

test('AC1: the library commits trailered with the piece reach the reviewer\'s prompt and the claude reviewer may read that folder; another piece\'s do not', () => {
  const { d, id } = setup(); const l = library(id); setLibraryFolder(d, l);
  assert.deepEqual(libraryWork(d, [id]).commits.length, 1);
  let call; const r = run(d, id, { review: capture(CLAUDE_ONLY, c => { call = c; }) });
  assert.match(call.o.input, /## Work of this change in the companion library/); assert.match(call.o.input, /RULE-THIS-PIECE/);
  assert.doesNotMatch(call.o.input, /RULE-OTHER-PIECE/);
  const i = call.args.indexOf('--add-dir'); assert.ok(i >= 0, call.args.join(' ')); assert.equal(call.args[i + 1], fs.realpathSync.native(l));
  assert.ok(call.args[i + 2].startsWith('--'), 'the folder list ends before the next option');
  assert.equal(r.evidence.review_input.library.commits.length, 1);
});

test('AC1: in Antigravity the reviewer gets the folder too (--add-dir)', () => {
  const { d, id } = setup(); const l = library(id); setLibraryFolder(d, l);
  let call; run(d, id, { review: capture(AGY, c => { call = c; }) });
  const prompt = call.args.find(a => a.startsWith('-p=')); assert.match(prompt, /RULE-THIS-PIECE/);
  const i = call.args.indexOf('--add-dir'); assert.ok(i >= 0); assert.equal(call.args[i + 1], fs.realpathSync.native(l));
});

test('a library with no commit for the piece, or no folder named, changes nothing', () => {
  const { d, id } = setup(); const l = library('some-piece-not-this'); setLibraryFolder(d, l);
  let call; const r = run(d, id, { review: capture(CLAUDE_ONLY, c => { call = c; }) });
  assert.doesNotMatch(call.o.input, /companion library/); assert.ok(!call.args.includes('--add-dir')); assert.equal(r.evidence.review_input.library, undefined);
  const { d: d2, id: id2 } = setup(); library(id2);
  let call2; run(d2, id2, { review: capture(CLAUDE_ONLY, c => { call2 = c; }) });
  assert.doesNotMatch(call2.o.input, /companion library/); assert.ok(!call2.args.includes('--add-dir'));
});

test('a new library commit is new content: a different verdict is not taken for a contradiction of the reviewer', () => {
  const { d, id } = setup(); const l = library(id); setLibraryFolder(d, l); let asked = 0;
  const rv = p => { asked++; return /SAME content/.test(p) ? { cause: 'chance', holds: 'this', finding_holds: false, explanation: 'x' } : { ...clean(), ...(asked === 1 ? { criteria_not_met: ['AC1: x'] } : {}) }; }; rv.agent = true;
  run(d, id, { review: rv }); moveSlice(d, id, 'rework'); moveSlice(d, id, 'building');
  fs.writeFileSync(path.join(l, 'standards/rule.md'), '# must: RULE-FIXED\n'); G(l, 'add', '-A'); G(l, 'commit', '-qm', `feat: fix the rule\n\nSlice: ${id}`);
  const r = run(d, id, { review: rv, id: 'again' });
  assert.equal(asked, 2, 'no investigation was asked for'); assert.equal(r.evidence.consistency, undefined);
});

test('a library diff past the cap is cut and the prompt says so', () => {
  const { d, id } = setup(); const l = library('x'); setLibraryFolder(d, l);
  fs.writeFileSync(path.join(l, 'big.md'), 'line of the library\n'.repeat(4000)); G(l, 'add', '-A'); G(l, 'commit', '-qm', `docs: big\n\nSlice: ${id}`);
  let seen = ''; run(d, id, { review: p => { seen = p; return clean(); } });
  assert.match(seen, /library's diff is cut/);
});

test('buddy library --local names the folder and --show says it', () => {
  const { d } = setup(); const l = library('x'); const bin = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'bin', 'library.mjs');
  const out = execFileSync('node', [bin, '--local', l], { cwd: d, encoding: 'utf8', env: { ...process.env, HOME: fs.mkdtempSync(path.join(os.tmpdir(), 'h-')) } });
  assert.match(out, /companion library/); assert.equal(libraryFolder(d), fs.realpathSync.native(l));
  const show = execFileSync('node', [bin, '--show'], { cwd: d, encoding: 'utf8', env: { ...process.env, HOME: fs.mkdtempSync(path.join(os.tmpdir(), 'h-')) } });
  assert.ok(show.includes(`companion library, read by every checkpoint's reviewer: ${fs.realpathSync.native(l)}`), show);
});

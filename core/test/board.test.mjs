import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { startSlice, moveSlice, stepAddTo, stepSetIn, readSlice } from '../src/slicestore.mjs';
import { createBatch, writeBatchFile, assumeDefaults } from '../src/queue.mjs';
import { loadBoard, boardText, boardHtml, age, groupCounts, groupsText, stageCounts } from '../src/board.mjs';

const lang = h => h.replace(/<span lang="en">(.*?)<\/span>/g, '$1');   // the records' own text is marked with its language: out for what these tests read
const en = h => lang(h).replace(/<span data-l="es">.*?<\/span>/g, '').replace(/<span data-l="en">(.*?)<\/span>/g, '$1');   // the page in English: the Spanish copies out, the language wrappers off
const BIN = fileURLToPath(new URL('../bin/board.mjs', import.meta.url));
const EXAMPLES = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'docs', 'design', 'examples');
const WORKSHOP = { skip: fs.existsSync(EXAMPLES) ? false : 'the design examples (docs/design/examples) are a workshop fixture, not in the public copy' };
const NOW = '2026-10-31T18:00:00Z';
// A fixed clock that advances by one hour per call, so every record gets a known timestamp. Names come from the titles.
function fixture() {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'bd-')); fs.mkdirSync(path.join(d, 'docs')); let min = 0;   // the clock starts at 08:00:30 and moves one minute per call, so every record is 9 h old at NOW
  const now = () => new Date(Date.UTC(2026, 9, 31, 8, min++, 30));
  const epic = startSlice({ repo: d, title: 'Reading list', request: 'r', now });
  const a = startSlice({ repo: d, title: 'Save books', request: 'r', criteria: ['Works'], excludes: ['Nothing beyond the criteria above'], inChange: epic.id, now });
  stepAddTo(d, a.id, 'Storage', { now }); stepAddTo(d, a.id, 'Screen', { now });
  withWays(d, a.id); for (const to of ['ready', 'building']) moveSlice(d, a.id, to, { now });
  stepSetIn(d, a.id, '1', true, { now });
  const b = startSlice({ repo: d, title: 'Remove a book', request: 'r', criteria: ['Works'], excludes: ['Nothing beyond the criteria above'], now });
  withWays(d, b.id); for (const to of ['ready', 'building', 'delivered']) moveSlice(d, b.id, to, { now });
  const c = startSlice({ repo: d, title: 'Export the list', request: 'r', now });
  const batch = createBatch({ slice: c.id, questions: [{ situation: 'Which format?', blocking: true, options: [{ label: 'CSV', cost: 'none' }, { label: 'JSON', cost: 'none' }] }, { situation: 'File name?', options: [{ label: 'list.csv', cost: 'none' }, { label: 'books.csv', cost: 'none' }] }] }, { date: '2026-10-31', rand: (() => { let n = 0; return () => 'f00' + n++; })() });
  assumeDefaults(batch, { at: '2026-10-31' }); writeBatchFile(path.join(d, 'docs', 'questions.md'), batch);
  return { d, epic, a, b, c, batch };
}

test('age: whole units, no locale', () => {
  assert.equal(age('2026-10-31T17:30:00Z', NOW), '<1 h'); assert.equal(age('2026-10-31T13:00:00Z', NOW), '5 h'); assert.equal(age('2026-10-29T18:00:00Z', NOW), '2 d');
});
test('the board text matches the golden text byte for byte', () => {
  const { d, epic, a, b, c, batch } = fixture(); const text = boardText(loadBoard(d, NOW)); const QID = batch.questions[0].id;
  const golden = `BOARD  2026-10-31 18:00 UTC · records last changed 2026-10-31 08:15 UTC

Now: Save books [${a.id}] · step 2 of 2: Screen
Next: Export the list [${c.id}] · refining

Waiting for you (3)
  - answer (it stops the work): Which format? [${QID}] (for Export the list [${c.id}])  · <1 h
  - try and accept: Remove a book [${b.id}]  · 9 h
  - 1 assumed default(s) not confirmed

Delivered changes waiting to be tried: 1 of 5

refining (2)
  ${epic.id}  feat     Reading list  · 9 h  · in development for 9 h
  ${c.id}  feat     Export the list  · 9 h  · in specification for 9 h

building (1)
  ${a.id}  feat     Save books  <Reading list [${epic.id}]>  [1/2]  · 9 h  no Dev registered

delivered (1)
  ${b.id}  feat     Remove a book  · 9 h  · built, not accepted for 9 h
`;
  assert.equal(text.replace(/ +\n/g, '\n'), golden.replace(/ +\n/g, '\n'));
});
test('same files and same clock give the same bytes; a later clock changes only the ages', () => {
  const { d } = fixture();
  assert.equal(boardText(loadBoard(d, NOW)), boardText(loadBoard(d, NOW))); assert.equal(boardHtml(loadBoard(d, NOW)), boardHtml(loadBoard(d, NOW)));
  const later = boardText(loadBoard(d, '2026-11-02T18:00:00Z')); assert.match(later, /2 d/); assert.notEqual(later, boardText(loadBoard(d, NOW)));
});
test('the board never writes: the records are unchanged after rendering', () => {
  const { d, a } = fixture(); const before = fs.readFileSync(readSlice(d, a.id).file, 'utf8'); boardText(loadBoard(d, NOW)); boardHtml(loadBoard(d, NOW));
  assert.equal(fs.readFileSync(readSlice(d, a.id).file, 'utf8'), before);
});
test('an empty repository says so, and a risk appetite nobody confirmed is waiting for you', WORKSHOP, () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'bd-')); fs.mkdirSync(path.join(d, 'docs'));
  assert.match(boardText(loadBoard(d, NOW)), /^BOARD [^\n]+\n\nNow: nothing is being built\nNext: nothing queued\n\nNothing is waiting for you\.\n\n\(no slices\)/);
  fs.copyFileSync(path.join(EXAMPLES, 'context.md'), path.join(d, 'docs', 'context.md'));
  assert.match(boardText(loadBoard(d, NOW)), /risk appetite: 2 risk-appetite line\(s\) not confirmed/);
});
test('the page is self-contained, escapes content, says each state in the owner\'s words in two languages, and reads with no script', () => {
  const { d } = fixture(); const raw = boardHtml(loadBoard(d, NOW)); const html = en(raw);
  assert.ok(!/(src|href)="https?:/.test(raw)); assert.match(raw, /prefers-color-scheme:dark/); assert.match(html, /Waiting for you \(1\)/);
  assert.match(raw, /<html lang="en"/); assert.match(raw, /<span data-l="es">Espera por ti \(1\)<\/span>/); assert.match(raw, /localStorage/); assert.match(raw, /navigator\.language/);   // English shows with no script; Spanish and the selector are there
  assert.match(raw, /<span data-l="es">Espera por ti<\/span>/); assert.doesNotMatch(html, /0 of 0 steps/);
  for (const st of ['Being defined', 'Being built', 'Waiting for you']) assert.ok(html.includes(`>${st}</span>`), st);
  const e = fs.mkdtempSync(path.join(os.tmpdir(), 'bd-')); fs.mkdirSync(path.join(e, 'docs')); startSlice({ repo: e, title: '<script>x</script>', request: 'r' });
  assert.ok(!boardHtml(loadBoard(e, NOW)).includes('<script>x'));
});
const raw2 = b => boardHtml(b);
test('the page puts the milestones in a card each, an overall bar, and a change of pieces shows how many are accepted and delivered', () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'bd-')); fs.mkdirSync(path.join(d, 'docs'));
  const b = { now: NOW, current: [], next: null, waiting: [], requests: null, decisions: null, milestones: [{ id: 'm1', title: 'First', request: 'Ship the first reading list', status: 'building', rank: 1, changes: { accepted: 1, total: 2 } }, { id: 'm0', title: 'Zero', status: 'accepted', rank: 0, changes: { accepted: 1, total: 1 } }],
    slices: [['ch', 'Reading list', 'ready', null, 'm1', 0], ['p1', 'Piece one', 'accepted', 'ch', 'm1', 2], ['p2', 'Piece two', 'delivered', 'ch', 'm1', 3], ['p3', 'Piece three', 'refining', 'ch', 'm1', 0], ['p4', 'Piece four', 'building', 'ch', 'm1', 4], ['o', 'Other', 'accepted', null, 'm1', 1], ['z', 'Zed', 'accepted', null, 'm0', 1], ['l', 'Loose', 'refining', null, null, 0]]
      .map(([id, title, status, change, milestone, total]) => ({ id, title, kind: 'feat', status, change, milestone, updated: NOW, steps: { done: 0, total }, priority: null, waits_for: [], abandoned_deps: [], assurance: null, merge: null })) };
  const html = en(boardHtml(b));
  assert.match(html, /class="group owner"/); assert.match(html, /class="group agent"/); assert.match(html, /<details class="group done">/);
  assert.match(html, /2 of 4 delivered · 1 accepted/); assert.doesNotMatch(html, /0 of 0 steps|pieces accepted/);
  assert.match(html, /<b>Reading list<\/b><div class="row"><span class="chip agent">Being built/);   // its state comes from its pieces, not from its own record ("ready")
  assert.match(html, /<b>2\. Piece two<\/b><div class="row"><span class="chip define">Delivered, waits for the rest/); assert.doesNotMatch(html, /chip owner">Delivered|chip owner">Waiting for you<\/span><span class="meta">0 of 3/);
  assert.match(html, /<b>1\. Piece one<\/b><div class="row"><span class="chip done">Accepted<\/span><span class="meta">0 of 2 tasks/); assert.match(html, /See the 4 pieces/);
  assert.ok(html.indexOf('Reading list') < html.indexOf('2 of 4 delivered') && html.indexOf('2 of 4 delivered') < html.indexOf('Now: piece 4 of 4') && html.indexOf('Now: piece 4 of 4') < html.indexOf('See the 4 pieces'));
  assert.match(raw2(b), /Ver las 4 piezas/); assert.match(raw2(b), /Entregada, espera al resto/); assert.match(raw2(b), /pieza 4 de 4/); assert.match(raw2(b), /0 de 4 tareas/);
  const done = boardHtml({ ...b, slices: b.slices.map(r => (r.change === 'ch' ? { ...r, status: 'delivered' } : r)) });   // all pieces delivered: the change is the owner's turn
  assert.match(en(done), /<b>Reading list<\/b><div class="row"><span class="chip owner">Waiting for you/);
  assert.doesNotMatch(html, /\.wl\{[^}]*--owner/);   // a wait for another change is not the owner's turn: the owner's colour is only for what waits for the owner
  assert.doesNotMatch(html, /<b>\d+%<\/b>/);   // no percentage (show-three-stages-from-records AC1): the table says each milestone's stages as counts
  assert.match(html, /<tr><td class="name">First<\/td><td>Being built<\/td><\/tr><tr><td class="name">Zero<\/td><td>Done<\/td><\/tr>\n<tr><td class="name">Changes of no milestone<\/td><td>—<\/td><\/tr>/);   // a board with no stages has no cells
  assert.doesNotMatch(html, /Finished milestones/); assert.match(html, /<details class="fold">/); assert.equal(html.match(/<article class="ms">/g).length, 1);
  assert.match(html, /<p class="goal">Ship the first reading list<\/p>/); assert.doesNotMatch(html, /class="goal" title=/);   // the goal is whole in the text, not cut to a tooltip
  assert.match(html, /Now: piece 4 of 4 — Piece four<\/span><br><span class="meta">0 of 4 tasks<\/span>[^\n]*?<\/div><details class="pcs">/); assert.equal(html.match(/Piece four/g).length, 2);   // the Now line and the fold, never a third bare line; the piece in progress is on the Now line, not a bare line
  assert.match(html, /class="s-done"[^\n]*class="s-agent"/); assert.match(en(done), /class="s-done"[^\n]*class="s-owner"/); assert.match(html, /1 done<\/span>[^\n]*waiting for you|1 done<\/span><span><i class="dot agent">/);   // the bar and legend: done, your turn, in progress, to define
  assert.match(boardHtml(b), /<span data-l="es">Hito<\/span>/);
});
test('the CLI: text, --json, --out and a bad --now', () => {
  const { d } = fixture(); const run = (...x) => spawnSync(process.execPath, [BIN, '--repo', d, '--now', NOW, ...x], { encoding: 'utf8' });
  assert.match(run().stdout, /Waiting for you \(3\)/); assert.equal(JSON.parse(run('--json').stdout).waiting.length, 3);
  const out = path.join(d, 'board.html'); assert.equal(run('--out', out).status, 0); assert.ok(fs.statSync(out).size > 1000);
  assert.equal(spawnSync(process.execPath, [BIN, '--repo', d, '--now', 'yesterday'], { encoding: 'utf8' }).status, 2);
});
import { execFileSync } from 'node:child_process';
test('a branch is waiting to be merged when every slice on it is accepted and it is not in main yet (R62)', () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'bm-')); fs.mkdirSync(path.join(d, 'docs')); const G = (...a) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...a], { cwd: d, encoding: 'utf8', stdio: 'pipe' });
  G('init', '-q', '-b', 'main'); fs.writeFileSync(path.join(d, 'a.txt'), '1'); G('add', '-A'); G('commit', '-qm', 'base'); G('checkout', '-qb', 'feat/list'); fs.writeFileSync(path.join(d, 'b.txt'), '2'); G('add', '-A'); G('commit', '-qm', 'work'); G('checkout', '-q', 'main');
  const accept = id => { withWays(d, id); for (const to of ['ready', 'building', 'delivered']) moveSlice(d, id, to); moveSlice(d, id, 'accepted', { by: 'owner' }); };
  const a = startSlice({ repo: d, title: 'One', request: 'r', criteria: ['x'], excludes: ['Nothing beyond the criteria above'], branch: 'feat/list' }); const b = startSlice({ repo: d, title: 'Two', request: 'r', criteria: ['x'], excludes: ['Nothing beyond the criteria above'], branch: 'feat/list' });
  const text = () => boardText(loadBoard(d, NOW));
  accept(a.id); assert.doesNotMatch(text(), /merge branch/);                                             // one slice of the branch is still open: not yet
  accept(b.id); assert.match(text(), /merge branch feat\/list into main: 2 slices accepted/);
  const w = loadBoard(d, NOW).waiting; assert.deepEqual(w.map(x => x.kind), ['merge']);
  G('merge', '-q', '--no-ff', 'feat/list', '-m', 'merge'); assert.doesNotMatch(text(), /merge branch/);   // merged: no longer waiting
  G('branch', '-q', '-d', 'feat/list'); assert.doesNotMatch(text(), /merge branch/);                     // merged and deleted: nothing to say
  const e = startSlice({ repo: d, title: 'Three', request: 'r', criteria: ['x'], excludes: ['Nothing beyond the criteria above'], branch: 'feat/other' }); accept(e.id); assert.doesNotMatch(text(), /merge branch/);   // the branch does not exist here: the board does not guess
});
import { renderView, summaryText } from '../src/view.mjs';
import { loadStory } from '../src/story.mjs';
import { branchState } from '../src/proc.mjs';
test('each accepted slice says where its branch stands, read from git and never stored (R63)', () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'bs-')); fs.mkdirSync(path.join(d, 'docs')); const G = (...a) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...a], { cwd: d, encoding: 'utf8', stdio: 'pipe' });
  G('init', '-q', '-b', 'main'); fs.writeFileSync(path.join(d, 'a.txt'), '1'); G('add', '-A'); G('commit', '-qm', 'base'); G('checkout', '-qb', 'feat/x'); fs.writeFileSync(path.join(d, 'b.txt'), '2'); G('add', '-A'); G('commit', '-qm', 'work'); G('checkout', '-q', 'main');
  const s = startSlice({ repo: d, title: 'On a branch', request: 'r', criteria: ['x'], excludes: ['Nothing beyond the criteria above'], branch: 'feat/x' }); const n = startSlice({ repo: d, title: 'No branch', request: 'r', criteria: ['x'], excludes: ['Nothing beyond the criteria above'] });
  for (const id of [s.id, n.id]) { withWays(d, id); for (const to of ['ready', 'building', 'delivered']) moveSlice(d, id, to); moveSlice(d, id, 'accepted', { by: 'owner' }); }
  const text = () => boardText(loadBoard(d, NOW)); const file = readSlice(d, s.id).file; const before = fs.readFileSync(file, 'utf8');
  assert.match(text(), new RegExp(`${s.id}  On a branch  · accepted by you · waiting to merge into main`)); assert.match(text(), new RegExp(`${n.id}  No branch  · accepted by you\\n`));
  G('merge', '-q', '--no-ff', 'feat/x', '-m', 'merge'); assert.match(text(), /On a branch  · accepted by you · merged into main/);
  G('branch', '-q', '-d', 'feat/x'); assert.match(text(), /On a branch  · accepted by you · branch not found here/);
  assert.equal(fs.readFileSync(file, 'utf8'), before);                                               // nothing was written: the state is not stored
  assert.deepEqual(branchState(d, 'feat/x'), { state: 'unknown', trunk: 'main' }); assert.deepEqual(branchState(d, undefined), { state: 'none', trunk: null });
  const story = loadStory(path.join(d, 'docs'), { slice: s.id }); assert.match(summaryText(story, { merge: { state: 'merged', trunk: 'main' } }), /not signed\) · merged into main/);
  assert.match(renderView(story, { merge: { state: 'pending', trunk: 'main' } }), /waiting to merge into main/); assert.doesNotMatch(summaryText(story), /merged into/);
  G('checkout', '-qb', 'feat/x'); const v = spawnSync(process.execPath, [fileURLToPath(new URL('../bin/view.mjs', import.meta.url)), '--dir', path.join(d, 'docs'), '--slice', s.id, '--repo', d, '--text'], { encoding: 'utf8' });
  assert.match(v.stdout, /merged into main/);                                                          // the branch is back at main's tip: it counts as merged
});
test('the board asks git once per branch, not once per slice (every git call is a process)', { skip: process.platform === 'win32' && 'uses a shell wrapper around git' }, () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'bg-')); fs.mkdirSync(path.join(d, 'docs')); const G = (...a) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', '-c', 'commit.gpgsign=false', ...a], { cwd: d, encoding: 'utf8', stdio: 'pipe' });
  G('init', '-q', '-b', 'main'); fs.writeFileSync(path.join(d, 'a.txt'), '1'); G('add', 'a.txt'); G('commit', '-qm', 'base'); G('branch', 'feat/x');
  for (let i = 0; i < 6; i++) { const s = startSlice({ repo: d, title: `Slice ${i}`, request: 'r', criteria: ['x'], excludes: ['Nothing beyond the criteria above'], branch: 'feat/x' }); withWays(d, s.id); for (const to of ['ready', 'building', 'delivered']) moveSlice(d, s.id, to); moveSlice(d, s.id, 'accepted', { by: 'owner' }); }
  const real = execFileSync('which', ['git'], { encoding: 'utf8' }).trim(); const bin = fs.mkdtempSync(path.join(os.tmpdir(), 'spy-')); const log = path.join(bin, 'calls');
  fs.writeFileSync(path.join(bin, 'git'), `#!/bin/sh\necho "$@" >> "${log}"\nexec "${real}" "$@"\n`); fs.chmodSync(path.join(bin, 'git'), 0o755);
  const saved = process.env.PATH; process.env.PATH = `${bin}${path.delimiter}${saved}`;
  try { const b = loadBoard(d, NOW); assert.equal(b.slices.filter(s => s.status === 'accepted').length, 6); } finally { process.env.PATH = saved; }
  const calls = fs.existsSync(log) ? fs.readFileSync(log, 'utf8').trim().split('\n').length : 0;
  assert.ok(calls <= 5, `6 accepted slices on one branch took ${calls} git calls; it should be a handful, independent of the number of slices`);
});
import { pieceExceptions } from '../src/board.mjs';
// The owner accepts features, not pieces (R70, R83, R249): a piece never waits on its own, whatever its checkpoint found; its change is listed once, with how many notes the reviews left.
test('a delivered piece never waits for you on its own; the change is listed once when all its pieces are delivered, with how many notes the reviews left and none of their text (R249)', () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'bp-')); fs.mkdirSync(path.join(d, 'docs')); let min = 0; const now = () => new Date(Date.UTC(2026, 9, 31, 8, min++, 30));
  const ch = startSlice({ repo: d, title: 'Reading list', request: 'r', now });
  const piece = t => startSlice({ repo: d, title: t, request: 'r', criteria: ['Works'], excludes: ['Nothing beyond the criteria above'], inChange: ch.id, now }).id;
  const a = piece('Save books'), b = piece('Remove a book'), c = piece('Sort books');
  const ev = (slice, when, reasons) => { const dir = path.join(path.dirname(readSlice(d, ch.id).file), 'evidence'); fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(path.join(dir, `evidence-${when}Z-run.json`), JSON.stringify({ when, slice, reasons })); };
  const deliver = id => { withWays(d, id); for (const to of ['ready', 'building', 'delivered']) moveSlice(d, id, to, { now }); };
  const waiting = () => loadBoard(d, NOW).waiting.filter(w => w.kind === 'accept').map(w => w.text);
  ev(a, '2026-10-31T090000', ['validate failed']); ev(a, '2026-10-31T100000', []); deliver(a);       // the latest round is clean: it leaves no note
  assert.deepEqual(waiting(), []);
  ev(b, '2026-10-31T110000', ['no tests added', 'validate failed']); deliver(b);
  assert.deepEqual(waiting(), []);                                                                      // a piece with exceptions does not wait alone; c is still open: the change is not listed yet
  deliver(c);                                                                                          // no evidence: nothing says it passed, which is a note too
  assert.deepEqual(waiting(), [`try and accept: Reading list [${ch.id}] (the reviews left 3 notes)`]);   // two of b's and the one of c's, never their text
  assert.equal(loadBoard(d, NOW).waiting.find(x => x.text.startsWith('try and accept')).ref, ch.id);
  assert.doesNotMatch(boardText(loadBoard(d, NOW)), /no tests added|validate failed|no checkpoint evidence|look at:|a piece of/);
  moveSlice(d, c, 'abandoned', { now }); assert.deepEqual(waiting(), [`try and accept: Reading list [${ch.id}] (the reviews left 2 notes)`]);   // abandoned counts as finished, and leaves no note
  ev(b, '2026-10-31T120000', ['no tests added']); assert.match(waiting()[0], /\(the reviews left 1 note\)$/);   // the latest review of the piece counts: one note reads in the singular
  assert.match(boardText(loadBoard(d, NOW)), /try and accept: Reading list \[reading-list\]/);
  const page = boardHtml(loadBoard(d, NOW)); assert.match(en(page), /the reviews left 1 note/); assert.match(page, /las revisiones dejaron 1 nota/);
});
// What stops the work is the only thing of a piece that waits alone: a third round with findings still open, said in plain words and with none of the reviews' text.
test('a piece whose work stopped after several reviews is listed once, as a decision on its change, with no text from the reviews (R249)', () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'bp-')); fs.mkdirSync(path.join(d, 'docs')); let min = 0; const now = () => new Date(Date.UTC(2026, 9, 31, 8, min++, 30));
  const ch = startSlice({ repo: d, title: 'Reading list', request: 'r', now });
  const a = startSlice({ repo: d, title: 'Save books', request: 'r', criteria: ['Works'], excludes: ['Nothing beyond the criteria above'], inChange: ch.id, now }).id;
  const dir = path.join(path.dirname(readSlice(d, ch.id).file), 'evidence'); fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'evidence-2026-10-31T090000Z-run.json'), JSON.stringify({ when: '2026-10-31T09:00:00Z', slice: a, reasons: ['validate failed', 'round 3 with findings still open: do not try again by yourself; hand the matter to the owner'] }));
  withWays(d, a); for (const to of ['ready', 'building']) moveSlice(d, a, to, { now });
  const w = loadBoard(d, NOW).waiting; assert.deepEqual(w.map(x => x.text), [`decide: Reading list [${ch.id}]: the work stopped after several reviews and needs your decision`]);
  assert.doesNotMatch(JSON.stringify(w), /validate failed|do not try again/); assert.match(boardHtml(loadBoard(d, NOW)), /decide: <span lang="en">Reading list<\/span> \[reading-list\]: el trabajo se detuvo tras varias revisiones y necesita tu decisión/);
  moveSlice(d, a, 'delivered', { now }); assert.deepEqual(loadBoard(d, NOW).waiting.map(x => x.text), [`try and accept: Reading list [${ch.id}] (the reviews left 1 note)`]);   // delivered, it got through: it no longer stops the work, and the line that said so is no note
});
import { startMilestone } from '../src/slicestore.mjs';
import { digest, digestText } from '../src/digest.mjs';
import { buildIndex } from '../src/index.mjs';
import { toReady, withWays } from './_ready.helper.mjs';
// Now and Next (design/17 §3): read from the records in the index, nothing stored; Next is the first change by rank, in the milestone being
// worked on, not delivered, accepted, abandoned or being built, even when it waits, saying for what (R144).
test('the board, its page, its JSON and the digest say what is being built now, with its step, and what comes next', () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'bn-')); fs.mkdirSync(path.join(d, 'docs')); let min = 0; const now = () => new Date(Date.UTC(2026, 9, 31, 8, min++, 30));
  const goal = { request: 'r', criteria: ['Works'], excludes: ['Nothing beyond the criteria above'], now };
  startMilestone({ repo: d, title: 'First release', name: 'mvp', ...goal }); startMilestone({ repo: d, title: 'Second release', name: 'later', ...goal });
  const later = startSlice({ repo: d, title: 'Print the list', milestone: 'later', ...goal }); toReady(d, later.id, { now });   // first by rank, but not in the milestone being worked on
  const a = startSlice({ repo: d, title: 'Save books', milestone: 'mvp', ...goal }); for (const t of ['Storage', 'Screen', 'Tests']) stepAddTo(d, a.id, t, { now }); toReady(d, a.id, { now });
  const b = startSlice({ repo: d, title: 'Sort books', milestone: 'mvp', dependsOn: [a.id], ...goal });
  const c = startSlice({ repo: d, title: 'Share books', milestone: 'mvp', ...goal });
  let board = loadBoard(d, NOW); assert.deepEqual(board.current, []); assert.equal(board.next.kind, 'milestone'); assert.equal(board.next.id, 'mvp');   // no go-ahead yet: none of its changes is Next (R147)
  assert.throws(() => moveSlice(d, a.id, 'building', { now }), /Save books \[save-books\] belongs to the milestone First release \[mvp\], which is refining: a milestone starts only with the owner's go-ahead, recorded by moving it to building \(buddy move mvp building\)/);
  withWays(d, 'mvp'); for (const to of ['ready', 'building']) moveSlice(d, 'mvp', to, { now });                                 // the go-ahead
  board = loadBoard(d, NOW); assert.deepEqual(board.next, { id: a.id, title: 'Save books', status: 'ready', milestone: 'mvp', waits_for: [] });
  assert.match(boardText(board), /^BOARD [^\n]+\n\nNow: nothing is being built\nNext: Save books \[save-books\] · ready\n\nNothing is waiting/);
  moveSlice(d, a.id, 'building', { now }); stepSetIn(d, a.id, '1', true, { now }); board = loadBoard(d, NOW);
  assert.deepEqual(board.current, [{ id: a.id, title: 'Save books', change: null, step: { n: 2, total: 3, text: 'Screen' } }]);
  assert.equal(board.next.id, b.id); assert.deepEqual(board.next.waits_for, [{ id: a.id, title: 'Save books', status: 'building' }]);   // Sort books is next, and says it waits
  const text = boardText(board); assert.match(text, /\n\nNow: Save books \[save-books\] · step 2 of 3: Screen\nNext: Sort books \[sort-books\] · waits for Save books \[save-books\]\n\n/);
  assert.ok(text.indexOf('Now:') < text.indexOf('aiting for you'));
  const html = en(boardHtml(board)); assert.match(html, /<h2>Now<\/h2><ul><li>Save books \[save-books\] · step 2 of 3: Screen<\/li><\/ul><h2[^>]*>Next<\/h2><p>Sort books \[sort-books\] · waits for Save books \[save-books\]<\/p>/); assert.ok(html.indexOf('aiting for you') < html.indexOf('<h2>Now</h2>'));   // the owner's turn comes first, then now and next
  const run = spawnSync(process.execPath, [BIN, '--repo', d, '--now', NOW, '--json'], { encoding: 'utf8' }); const json = JSON.parse(run.stdout);
  assert.equal(json.current[0].step.text, 'Screen'); assert.equal(json.next.id, b.id);
  const dg = digestText(digest(d, NOW)); assert.match(dg, /^DIGEST [^\n]+\n\nNow: Save books \[save-books\] · step 2 of 3: Screen\nNext: Sort books \[sort-books\] · waits for Save books \[save-books\]\n\n/);
  toReady(d, c.id, { now }); moveSlice(d, c.id, 'building', { now }); board = loadBoard(d, NOW);   // two at once: a list; Sort books still next, still waiting
  assert.match(boardText(board), /\n\nNow \(2\)\n  - Save books \[save-books\] · step 2 of 3: Screen\n  - Share books \[share-books\]\nNext: Sort books \[sort-books\] · waits for Save books \[save-books\]\n/);
  assert.match(digestText(digest(d, NOW)), /\nNow: Save books \[save-books\] · step 2 of 3: Screen \| Share books \[share-books\]\nNext: Sort books \[sort-books\] · waits for Save books \[save-books\]\n/);
  moveSlice(d, a.id, 'delivered', { now }); assert.match(boardText(loadBoard(d, NOW)), /\nNext: Sort books \[sort-books\] · refining\n/);   // delivered: no longer waited for (R115)
  toReady(d, b.id, { now }); moveSlice(d, b.id, 'building', { now }); assert.match(boardText(loadBoard(d, NOW)), /\nNext: nothing queued\n/);   // nothing left in the milestone
  const x = buildIndex(d); assert.deepEqual(x.now.map(r => r.id).sort(), [b.id, c.id].sort()); assert.equal(x.next, null);   // computed once, in the index
  const files = fs.readdirSync(path.join(d, 'docs', 'buddy'), { recursive: true }).sort(); loadBoard(d, NOW); assert.deepEqual(fs.readdirSync(path.join(d, 'docs', 'buddy'), { recursive: true }).sort(), files);   // nothing new is stored
});
// A finished milestone (every change delivered, accepted or abandoned) with another one open: Next is that milestone, waiting for the
// owner's go-ahead (R147).
test('when the milestone being worked on is finished and another is open, Next names it and says it waits for the go-ahead', () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'bm-')); fs.mkdirSync(path.join(d, 'docs')); let min = 0; const now = () => new Date(Date.UTC(2026, 9, 31, 8, min++, 30));
  const goal = { request: 'r', criteria: ['Works'], excludes: ['Nothing beyond the criteria above'], now };
  startMilestone({ repo: d, title: 'First release', name: 'mvp', ...goal }); startMilestone({ repo: d, title: 'Second release', name: 'later', ...goal });
  startMilestone({ repo: d, title: 'Third release', name: 'last', ...goal });
  const a = startSlice({ repo: d, title: 'Save books', milestone: 'mvp', ...goal }); const b = startSlice({ repo: d, title: 'Sort books', milestone: 'mvp', ...goal });
  const old = startSlice({ repo: d, title: 'Old idea', milestone: 'mvp', ...goal }); moveSlice(d, old.id, 'abandoned', { now });
  startSlice({ repo: d, title: 'Print the list', milestone: 'later', ...goal }); startSlice({ repo: d, title: 'Export it', milestone: 'last', ...goal });
  const go = (id, to) => { for (const s of ['ready', 'building', 'delivered', 'accepted'].slice(0, ['ready', 'building', 'delivered', 'accepted'].indexOf(to) + 1)) moveSlice(d, id, s, { now, ...(s === 'accepted' ? { by: 'owner' } : {}) }); };
  withWays(d, 'mvp'); for (const to of ['ready', 'building']) moveSlice(d, 'mvp', to, { now });                               // the owner's go-ahead for the first
  go(a.id, 'accepted'); go(b.id, 'building');
  assert.match(boardText(loadBoard(d, NOW)), /\nNext: nothing queued\n/);                                // still building in it: not finished
  moveSlice(d, b.id, 'delivered', { now }); const board = loadBoard(d, NOW);                            // delivered, accepted and abandoned: finished
  assert.deepEqual(board.next, { kind: 'milestone', id: 'later', title: 'Second release', status: 'refining', milestone: 'later', waits_for: [], go_ahead: true });
  const line = 'Next: milestone Second release [later] · waits for your go-ahead';
  assert.ok(boardText(board).includes(`\n${line}\n`)); assert.ok(digestText(digest(d, NOW)).includes(`\n${line}\n`));
  assert.ok(en(boardHtml(board)).includes('Next</h2><p>milestone Second release [later] · waits for your go-ahead</p>'));
  const json = JSON.parse(spawnSync(process.execPath, [BIN, '--repo', d, '--now', NOW, '--json'], { encoding: 'utf8' }).stdout); assert.equal(json.next.kind, 'milestone'); assert.equal(json.next.go_ahead, true);
  assert.equal(buildIndex(d).next.id, 'later');                                                         // computed in the index
  // accepting the finished one changes nothing: the next one still waits, refining or ready, and none of its changes starts or is Next
  moveSlice(d, b.id, 'accepted', { now, by: 'owner' }); moveSlice(d, 'mvp', 'delivered', { now }); moveSlice(d, 'mvp', 'accepted', { now, by: 'owner' });
  const print = buildIndex(d).changes.find(r => r.title === 'Print the list'); toReady(d, print.id, { now });
  assert.equal(buildIndex(d).next.id, 'later'); toReady(d, 'later', { now }); assert.deepEqual([buildIndex(d).next.id, buildIndex(d).next.go_ahead], ['later', true]);
  assert.throws(() => moveSlice(d, print.id, 'building', { now }), /which is ready: a milestone starts only with the owner's go-ahead/);
  moveSlice(d, 'later', 'building', { now }); assert.match(boardText(loadBoard(d, NOW)), /\nNext: Print the list \[print-the-list\] · ready\n/);   // the go-ahead: its changes come next
  moveSlice(d, print.id, 'building', { now }); assert.match(boardText(loadBoard(d, NOW)), /\nNext: nothing queued\n/);
});
test('a finished milestone with no other open names nothing; one not planned yet is named; an empty one being worked on is not finished', () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'bm-')); fs.mkdirSync(path.join(d, 'docs')); let min = 0; const now = () => new Date(Date.UTC(2026, 9, 31, 8, min++, 30));
  const goal = { request: 'r', criteria: ['Works'], excludes: ['Nothing beyond the criteria above'], now };
  startMilestone({ repo: d, title: 'First release', name: 'mvp', ...goal }); startSlice({ repo: d, title: 'Loose fix', ...goal });
  assert.equal(buildIndex(d).next.id, 'mvp');                                                           // not started: it waits for the go-ahead; the backlog is not Next while it is open
  withWays(d, 'mvp'); for (const to of ['ready', 'building']) moveSlice(d, 'mvp', to, { now }); assert.equal(buildIndex(d).next, null);   // started, nothing planned in it yet: not finished
  const a = startSlice({ repo: d, title: 'Save books', milestone: 'mvp', ...goal }); withWays(d, a.id); for (const s of ['ready', 'building', 'delivered']) moveSlice(d, a.id, s, { now });
  assert.equal(buildIndex(d).next, null); assert.match(boardText(loadBoard(d, NOW)), /\nNext: nothing queued\n/);
  startMilestone({ repo: d, title: 'Second release', name: 'later', ...goal });                        // later milestones are planned when they start
  assert.match(boardText(loadBoard(d, NOW)), /\nNext: milestone Second release \[later\] · waits for your go-ahead\n/);
});
test('a change with a piece being built is in Now, not in Next', () => {
  const { d, epic } = fixture(); const board = loadBoard(d, NOW);
  assert.equal(board.current[0].change, epic.id); assert.notEqual(board.next.id, epic.id);
});
test('the exceptions of a piece: the reasons of its latest checkpoint and the departures to decide; none when clean', () => {
  assert.deepEqual(pieceExceptions({ departures: 0 }, { reasons: [] }), []);
  assert.deepEqual(pieceExceptions({ departures: 2 }, { reasons: [] }), ['2 departures from the prototype to decide']);
  assert.deepEqual(pieceExceptions({ departures: 1 }, { reasons: ['validate failed'] }), ['validate failed', '1 departure from the prototype to decide']);
  assert.deepEqual(pieceExceptions({ departures: 0 }, null), ['no checkpoint evidence was kept for it']);
});
// show-unrun-checks-honestly (R76): a check that did not run is never shown as clean; the board lists it as waiting.
test('a delivered piece whose evidence has a check not run counts as a note on its change, which waits for the owner once its pieces are delivered', () => {
  const ev = { reasons: [], checks: { validate: 'passed', scan: 'passed', acceptance_guard: 'passed', reviewer: 'not run', prototype_departures: 'not applicable' } };
  assert.deepEqual(pieceExceptions({ departures: 0 }, ev), ['the reviewer did not run']);
  assert.deepEqual(pieceExceptions({ departures: 0 }, { ...ev, checks: { ...ev.checks, reviewer: 'passed' } }), []);
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'bu-')); fs.mkdirSync(path.join(d, 'docs')); let min = 0; const now = () => new Date(Date.UTC(2026, 9, 31, 8, min++, 30));
  const ch = startSlice({ repo: d, title: 'Reading list', request: 'r', now });
  const a = startSlice({ repo: d, title: 'Save books', request: 'r', criteria: ['Works'], excludes: ['Nothing beyond the criteria above'], inChange: ch.id, now }).id;
  const b = startSlice({ repo: d, title: 'Sort books', request: 'r', criteria: ['Works'], excludes: ['Nothing beyond the criteria above'], inChange: ch.id, now }).id;
  const dir = path.join(path.dirname(readSlice(d, ch.id).file), 'evidence'); fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'evidence-2026-10-31T090000Z-run.json'), JSON.stringify({ when: '2026-10-31T09:00:00Z', slice: a, ...ev }));
  withWays(d, a); for (const to of ['ready', 'building', 'delivered']) moveSlice(d, a, to, { now });
  const accept = () => loadBoard(d, NOW).waiting.filter(w => w.kind === 'accept').map(w => w.text);
  assert.deepEqual(accept(), []);                                                                     // the piece does not wait alone (R249), and Sort books is still open
  fs.writeFileSync(path.join(dir, 'evidence-2026-10-31T091000Z-run.json'), JSON.stringify({ when: '2026-10-31T09:10:00Z', slice: b, reasons: [], checks: { ...ev.checks, reviewer: 'passed' } }));
  withWays(d, b); for (const to of ['ready', 'building', 'delivered']) moveSlice(d, b, to, { now });
  assert.deepEqual(accept(), [`try and accept: Reading list [${ch.id}] (the reviews left 1 note)`]);   // the check that did not run is one note on the change, never named here
});
// A change built in pieces (R156): while some piece is building, delivered or accepted and some is still refining or ready, Next is its next
// piece by rank, with the change named, before any other change; with none of its pieces left, Next looks at the other changes again.
test('while a change is built in pieces, Next names its next piece and the change, before any other change', () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'bp-')); fs.mkdirSync(path.join(d, 'docs')); let min = 0; const now = () => new Date(Date.UTC(2026, 9, 31, 8, min++, 30));
  const goal = { request: 'r', criteria: ['Works'], excludes: ['Nothing beyond the criteria above'], now };
  const loose = startSlice({ repo: d, title: 'Loose fix', ...goal }); toReady(d, loose.id, { now });   // first by rank
  const ch = startSlice({ repo: d, title: 'Reading list', ...goal });
  const a = startSlice({ repo: d, title: 'Save books', inChange: ch.id, ...goal }); const b = startSlice({ repo: d, title: 'Sort books', inChange: ch.id, ...goal });
  const c = startSlice({ repo: d, title: 'Share books', inChange: ch.id, ...goal }); toReady(d, c.id, { now });
  assert.equal(buildIndex(d).next.id, loose.id);                                                        // no piece started yet: the change waits its turn
  withWays(d, a.id); for (const to of ['ready', 'building']) moveSlice(d, a.id, to, { now });
  let board = loadBoard(d, NOW); assert.deepEqual(board.next, { id: b.id, title: 'Sort books', status: 'refining', milestone: null, waits_for: [], change: { id: ch.id, title: 'Reading list' } });
  const line = 'Next: Sort books [sort-books], a piece of Reading list [reading-list] · refining';
  assert.ok(boardText(board).includes(`\n${line}\n`)); assert.ok(digestText(digest(d, NOW)).includes(`\n${line}\n`));
  assert.ok(en(boardHtml(board)).includes('Next</h2><p>Sort books [sort-books], a piece of Reading list [reading-list] · Being defined</p>'));
  moveSlice(d, a.id, 'delivered', { now }); assert.equal(buildIndex(d).next.id, b.id);                // one delivered, none building: still its next piece
  withWays(d, b.id); for (const to of ['ready', 'building']) moveSlice(d, b.id, to, { now }); assert.match(boardText(loadBoard(d, NOW)), /\nNext: Share books \[share-books\], a piece of Reading list \[reading-list\] · ready\n/);
  moveSlice(d, c.id, 'building', { now }); assert.match(boardText(loadBoard(d, NOW)), /\nNext: Loose fix \[loose-fix\] · ready\n/);   // no piece left: the other changes
});
test('the page has no summary line of what was asked and no count of decisions (R245), and no risks or third-party waits (R246)', () => {
  const b = { now: NOW, current: [], next: null, waiting: [], milestones: [], slices: [], decisions: { decided: 265, not_built_yet: 44, partly: 25 },
    requests: { total: 4, covered: 4, excluded: 0, deferred: 0, waiting: 0, must: [], nobody: [] } };
  const html = en(boardHtml(b)); assert.doesNotMatch(html, /Decisions: |What you asked for \(|Everything you asked for|265|destination/); assert.doesNotMatch(html, /[Rr]isk|third part/);
});
test('the page reloads itself every 10 seconds and keeps the scroll, the open folds and the language (live-board)', () => {
  const { d } = fixture(); const raw = boardHtml(loadBoard(d, NOW));
  assert.match(raw, /setInterval\([\s\S]*location\.reload\(\)[\s\S]*,10000\)/); assert.match(raw, /sessionStorage/); assert.match(raw, /scrollTo\(/); assert.match(raw, /\.open/); assert.match(raw, /buddy-lang/);
  assert.ok(!/(src|href)="https?:/.test(raw)); assert.match(en(raw), /Waiting for you \(1\)/);   // still reads with scripts off, still self-contained
});
test('a command that changes a record rewrites an existing .buddy/board.html, writes none when there is none, and never fails for it', () => {
  const { d, a } = fixture(); const page = path.join(d, '.buddy', 'board.html');
  stepSetIn(d, a.id, '2', true); assert.ok(!fs.existsSync(page));                              // no page asked for: nothing written
  fs.mkdirSync(path.dirname(page), { recursive: true }); fs.writeFileSync(page, 'old');
  stepSetIn(d, a.id, '2', false); assert.match(fs.readFileSync(page, 'utf8'), /<!doctype html>/);   // a record changed: the page follows it
  const SLICE = fileURLToPath(new URL('../bin/slice.mjs', import.meta.url)); fs.writeFileSync(page, 'old');
  assert.equal(spawnSync(process.execPath, [SLICE, '--repo', d, 'step', 'done', a.id, '2'], { encoding: 'utf8', cwd: d }).status ?? 0, 0);
  fs.rmSync(page); fs.mkdirSync(page);                                                          // a page that cannot be written (a folder there): the command still succeeds
  stepSetIn(d, a.id, '2', true); assert.ok(fs.statSync(page).isDirectory());
});
test('writing a question batch rewrites an existing .buddy/board.html, found from the batch file\'s path (live-board)', () => {
  const { d, batch } = fixture(); const page = path.join(d, '.buddy', 'board.html'); const file = path.join(d, 'docs', 'questions.md');
  writeBatchFile(file, batch); assert.ok(!fs.existsSync(page));
  fs.mkdirSync(path.dirname(page), { recursive: true }); fs.writeFileSync(page, 'old');
  writeBatchFile(file, batch); assert.match(fs.readFileSync(page, 'utf8'), /<!doctype html>/);
});

// build-and-test-the-prototype, AC3 (R261): while nothing is being built the board says the stage of discovering the product, from docs/discovery/ and the prototype only.
test('the board shows the discovery\'s stage while nothing is being built, and nothing once the prototype is confirmed', () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'bd-disc-')); const w = (f, t = 'x') => { fs.mkdirSync(path.dirname(path.join(d, f)), { recursive: true }); fs.writeFileSync(path.join(d, f), t); };
  assert.equal(loadBoard(d, NOW).discovery, null); assert.match(boardText(loadBoard(d, NOW)), /Now: nothing is being built/);
  w('docs/discovery/research.md'); assert.equal(loadBoard(d, NOW).discovery, 1);
  assert.match(boardText(loadBoard(d, NOW)), /Now: Discovering the product: stage 1 of 3 \(research and brief\)/);
  w('docs/discovery/flows.md'); assert.equal(loadBoard(d, NOW).discovery, 2);
  assert.match(en(boardHtml(loadBoard(d, NOW))), /Discovering the product: stage 2 of 3 \(flows and wireframes\)/);
  w('docs/inputs/prototype/home.html', '<html><body><a href="x.html">x</a></body></html>'); assert.equal(loadBoard(d, NOW).discovery, 3);
  assert.match(boardText(loadBoard(d, NOW)), /stage 3 of 3 \(prototype and its test\)/);
  assert.ok(!boardText(loadBoard(fixture().d, NOW)).includes('Discovering'));
  const { d: busy } = fixture(); w.call(null, 'x'); fs.mkdirSync(path.join(busy, 'docs', 'discovery'), { recursive: true });
  assert.equal(loadBoard(busy, NOW).discovery, null, 'a change is being built: no stage');
});

// R276 step 3: a handed-over prototype audited without discovery has only ux-audit.md (and screenshots) in docs/discovery/, so the board shows no discovery stage.
test('the board ignores a docs/discovery/ holding only the prototype usability audit report', () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'bd-ux-')); const w = (f, t = 'x') => { fs.mkdirSync(path.dirname(path.join(d, f)), { recursive: true }); fs.writeFileSync(path.join(d, f), t); };
  w('docs/inputs/prototype/home.html', '<html><body><h1>Home</h1></body></html>');
  w('docs/discovery/ux-audit.md', '# Audit\n');
  assert.equal(loadBoard(d, NOW).discovery, null, 'only ux-audit.md: no discovery stage');
  w('docs/discovery/home.png', 'png');
  assert.equal(loadBoard(d, NOW).discovery, null, 'ux-audit.md and a screenshot beside it: still no discovery stage');
  w('docs/discovery/brief.md', '# Brief\n');
  assert.equal(loadBoard(d, NOW).discovery, 3, 'once a real discovery file is there alongside the prototype, stage 3 shows');
});

// R285 (show-milestone-progress-in-panel, AC3): a milestone's counts by group are the board's own, and the page's bar and `buddy board` say the same.
test('a milestone counts its changes in the groups of its page\'s bar, and the page and the text board say the same counts', () => {
  const row = ([id, status, change = null]) => ({ id, title: id, kind: 'feat', status, change, milestone: 'm1', updated: NOW, steps: { done: 0, total: 0 }, priority: null, waits_for: [], abandoned_deps: [], assurance: null, merge: null });
  const slices = [['a', 'accepted'], ['b', 'delivered'], ['c', 'building'], ['d', 'ready'], ['e', 'refining'], ['f', 'abandoned'], ['g', 'ready'], ['g1', 'delivered', 'g'], ['g2', 'delivered', 'g']].map(row);
  const groups = groupCounts(slices, slices.filter(r => !r.change));
  assert.deepEqual(groups, { done: 2, owner: 2, agent: 2, define: 1 });   // the abandoned one sits with the done ones, as on the page; a change whose pieces are all delivered is the owner's turn
  assert.equal(groupsText(groups), '2 done · 2 waiting for you · 2 in progress · 1 to define');
  const b = { now: NOW, current: [], next: null, waiting: [], requests: null, decisions: null, slices, milestones: [{ id: 'm1', title: 'First', status: 'building', rank: 1, changes: { accepted: 1, total: 7 }, groups }] };
  const legend = en(boardHtml(b)).match(/<div class="legend">(.*?)<\/div>/)[1].replace(/<[^>]+>/g, '').replace(/(\d+ [a-z ]+?)(?=\d|$)/g, '$1 · ').replace(/ · $/, '');
  assert.equal(legend, groupsText(groups));
  // the text board says the milestone's four stages (show-three-stages-from-records), where a ready change is still in specification and the abandoned one is not counted
  assert.match(boardText({ ...b, milestones: [{ ...b.milestones[0], stages: stageCounts(slices, slices.filter(r => !r.change)) }] }), /MILESTONE  m1  First  · building\n  2 of 6 in specification · 1 of 6 in development · 2 of 6 built, not accepted · 1 of 6 in verification or done\n/);
});

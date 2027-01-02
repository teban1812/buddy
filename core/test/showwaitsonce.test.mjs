// show-what-waits-once: what waits for the owner is listed once and in order, and what he answered is not asked again.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { startSlice, startMilestone, moveSlice, readSlice, howtoSet } from '../src/slicestore.mjs';
import { createBatch, writeBatchFile, answerQuestion, loadBatchFile } from '../src/queue.mjs';
import { loadBoard, boardText, boardHtml } from '../src/board.mjs';
import { digest, digestText } from '../src/digest.mjs';
import { milestoneReview } from '../src/review.mjs';
import { reviewerPrompt, checkpoint } from '../src/checkpoint.mjs';
import { waitsOf, es } from '../../panel/claude/hooks/words.js';
import { withWays } from './_ready.helper.mjs';

const BUDDY = fileURLToPath(new URL('../bin/buddy.mjs', import.meta.url));
const NOW = '2026-11-05T18:00:00Z';
const ESCALATED = 'round 3 with findings still open: do not try again by yourself; hand the matter to the owner';
const run = (d, ...a) => spawnSync(process.execPath, [BUDDY, ...a], { cwd: d, encoding: 'utf8' });
const git = (d, at, ...a) => { const r = spawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', '-c', 'commit.gpgsign=false', '-c', 'core.hooksPath=', ...a], { cwd: d, encoding: 'utf8', env: { ...process.env, GIT_AUTHOR_DATE: at, GIT_COMMITTER_DATE: at } }); assert.equal(r.status, 0, r.stderr); };
const commit = (d, at) => { git(d, at, 'add', '-A'); git(d, at, 'commit', '-q', '-m', 'r'); };

function project() {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'wo-')); fs.mkdirSync(path.join(d, 'docs')); let min = 0;
  const now = () => new Date(Date.UTC(2026, 10, 3, 8, min++, 30));
  const make = (title, states = ['ready', 'building'], opts = {}) => {
    const s = startSlice({ repo: d, title, request: 'r', criteria: ['Works'], excludes: ['Nothing beyond the criteria above'], now, ...opts });
    withWays(d, s.id); for (const to of states) moveSlice(d, s.id, to, { now }); return s.id;
  };
  return { d, now, make };
}
const dirOf = (d, id) => path.dirname(readSlice(d, id).file);
function evidence(d, id, when, { reasons = [], decisions = [] } = {}) {
  const dir = path.join(dirOf(d, id), 'evidence'); fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, `evidence-${when.replace(/:/g, '')}-${id.slice(0, 8)}.json`), JSON.stringify({ slice: id, when, decision: 'NEEDS_HUMAN', reasons, checks: {}, review: { unspecified_decisions: decisions.map(text => ({ text, costly: true })) } }));
}
let seq = 0;
function ask(d, id, situation, { blocking = false, at = '2026-11-03T09:00:00Z', n = 1 } = {}) {
  const batch = createBatch({ slice: id, questions: [{ situation, blocking, recommended: 'a', options: [{ label: 'One way', cost: 'none' }, { label: 'Another way', cost: 'a day' }] }] }, { now: new Date(at), rand: () => (seq++).toString(16).padStart(4, '0') });
  const file = path.join(dirOf(d, id), `questions-${n}.md`); writeBatchFile(file, batch); return { file, id: batch.questions[0].id, batch };
}

test('AC1: a question that stops the work goes before the others and says so, on the board, the page and the panel', () => {
  const { d, make } = project(); const a = make('Save books'); const b = make('Remove a book');
  make('Try me', ['ready', 'building', 'delivered']);
  for (let n = 1; n <= 3; n++) ask(d, a, `Which colour ${n}?`, { n });
  const stop = ask(d, b, 'Which database?', { blocking: true });
  const board = loadBoard(d, NOW);
  assert.equal(board.waiting[0].ref, stop.id);
  assert.match(boardText(board), /Waiting for you \(5\)\n  - answer \(it stops the work\): Which database\?/);
  assert.equal(es(board.waiting[0].text).startsWith('responde (detiene el trabajo): '), true);
  assert.match(boardHtml(board), /<span class="do">[^\n]*it stops the work/);
  assert.equal(waitsOf(board).first[0].ref, stop.id, 'the panel puts it first, with its button, without unfolding');
});

test('AC2: a decision that names an open question is listed only as that question; one that names none still is', () => {
  const { d, make } = project(); const a = make('Correct an answer');
  const q = ask(d, a, 'Can it be removed?');
  evidence(d, a, '2026-11-04T09:00:00Z', { decisions: [`It cannot be removed. The question ${q.id} is still open.`, 'The date changes too.'] });
  const t = boardText(loadBoard(d, NOW));
  assert.doesNotMatch(t, /It cannot be removed/);
  assert.match(t, /decide: The date changes too\./);
  assert.match(t, /answer: Can it be removed\?/);
});

test('AC3: a change stops being listed as stopped once it went back to work or a question of it was answered; an untouched one still is', () => {
  const { d, make } = project(); git(d, '2026-11-03T08:00:00Z', 'init', '-q');
  const untouched = make('Untouched'); const back = make('Back to work'); const answered = make('Answered'); const sameDay = make('Answered before the check');
  const q = ask(d, answered, 'Keep it?', { at: '2026-11-03T09:00:00Z' });
  const early = ask(d, sameDay, 'Early one?', { at: '2026-11-04T07:00:00Z' });
  { const b = loadBatchFile(early.file); answerQuestion(b, early.id, { option: 'a', at: '2026-11-04T08:00:00Z' }); writeBatchFile(early.file, b); }
  commit(d, '2026-11-03T10:00:00Z');
  for (const id of [untouched, back, answered, sameDay]) evidence(d, id, '2026-11-04T09:00:00Z', { reasons: [ESCALATED] });
  const stuck = () => loadBoard(d, NOW).waiting.filter(w => /stopped after several reviews/.test(w.text)).map(w => w.ref).sort();
  assert.deepEqual(stuck(), [answered, back, sameDay, untouched].sort());
  moveSlice(d, back, 'delivered', { now: () => new Date('2026-11-04T10:00:00Z') }); commit(d, '2026-11-04T10:00:00Z');
  moveSlice(d, back, 'rework', { now: () => new Date('2026-11-04T11:00:00Z') }); commit(d, '2026-11-04T11:00:00Z');
  moveSlice(d, back, 'building', { now: () => new Date('2026-11-04T12:00:00Z') }); commit(d, '2026-11-04T12:00:00Z');
  { const b = loadBatchFile(q.file); answerQuestion(b, q.id, { option: 'a', at: '2026-11-04T10:00:00Z' }); writeBatchFile(q.file, b); }
  assert.deepEqual(stuck(), [sameDay, untouched].sort());
});

test('AC4: a question counts its wait from when it was asked, not from when its change last moved', () => {
  const { d, make } = project(); const a = make('Old change');   // last moved on 2026-11-03
  ask(d, a, 'Asked today?', { at: '2026-11-05T15:00:00Z' });
  assert.match(boardText(loadBoard(d, NOW)), /answer: Asked today\? .*· 3 h\n/);
  // an older batch holds the day only: never more than the truth
  const old = ask(d, a, 'Day only?', { n: 2 }); const b = loadBatchFile(old.file); b.created = '2026-11-05'; writeBatchFile(old.file, b);
  assert.match(boardText(loadBoard(d, NOW)), /answer: Day only\? .*· <1 h\n/);
});

test('AC5: one request shows every open question whole, with its options, the recommendation, its change and file, the blocking ones first', () => {
  const { d, make } = project(); const a = make('Save books'); const b = make('Remove a book');
  const long = 'When somebody confirms a service by mistake and wants to take the answer back before the review is approved, what happens to the date?';
  ask(d, a, long); ask(d, b, 'Which database?', { blocking: true });
  const r = run(d, 'queue', 'open'); assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /^OPEN QUESTIONS \(2, 1 stops the work\)/);
  assert.ok(r.stdout.indexOf('Which database?') < r.stdout.indexOf(long), 'what stops the work comes first');
  assert.ok(r.stdout.includes(long)); assert.match(r.stdout, /a\) One way   cost: none   <- recommended\n +b\) Another way   cost: a day/);
  assert.match(r.stdout, new RegExp(`For Save books \\[${a}\\]`)); assert.match(r.stdout, /buddy queue answer docs\/buddy\/.*questions-1\.md --q Q-/);
});

test('AC6: how to try a delivered change, its pieces included, with one command; the skill names it', () => {
  const { d, make, now } = project(); const a = make('Reading list', []);
  howtoSet(d, a, 'AC1', { steps: 'Use it as a reader would', expect: 'It does what the criterion says' });
  const piece = startSlice({ repo: d, title: 'Storage', request: 'r', criteria: ['Only in the piece'], excludes: ['Nothing beyond the criteria above'], inChange: a, now }).id;
  howtoSet(d, piece, 'AC1', { steps: 'Restart the application', expect: 'The books are still there' });
  for (const to of ['ready', 'building', 'delivered']) { moveSlice(d, piece, to, { now }); }
  assert.match(run(d, 'resume', piece).stderr + run(d, 'resume', piece).stdout, /nothing to resume/);
  const r = run(d, 'slice', 'try', 'show', a); assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /HOW TO TRY  Reading list/); assert.match(r.stdout, /Only in the piece\n +do:  Restart the application\n +see: The books are still there/); assert.match(r.stdout, /Works\n +do:  Use it as a reader would/);
  const skill = fs.readFileSync(new URL('../skills/try-while-building/SKILL.md', import.meta.url), 'utf8');
  assert.match(skill, /buddy slice try show <name>/); assert.doesNotMatch(skill, /buddy resume <name>/);
});

test('AC7: the milestone review writes a shared criterion once and keeps what is only in a piece', () => {
  const { d, now } = project();
  const m = startMilestone({ repo: d, title: 'First release', request: 'g', name: 'first', criteria: ['Works'], excludes: ['Nothing beyond the criteria above'], now }).id;
  const c = startSlice({ repo: d, title: 'Reading list', request: 'r', criteria: ['A book is saved', 'A book is removed'], excludes: ['No export'], milestone: m, now }).id;
  const p = startSlice({ repo: d, title: 'Storage', request: 'r', criteria: ['A book is saved', 'A book is removed', 'Only in the piece'], excludes: ['No export', 'No import'], inChange: c, now }).id;
  for (const id of ['AC1', 'AC2']) howtoSet(d, c, id, { steps: 'Use it as a reader would', expect: 'It does what the criterion says' });
  for (const to of ['ready', 'building']) moveSlice(d, m, to, { now });
  howtoSet(d, p, 'AC1', { steps: 'Use it as a reader would', expect: 'It does what the criterion says' }); howtoSet(d, p, 'AC2', { steps: 'Remove it twice', expect: 'Nothing breaks' }); howtoSet(d, p, 'AC3', { steps: 'Restart', expect: 'Still there' });
  for (const to of ['ready', 'building', 'delivered']) moveSlice(d, p, to, { now });
  const file = readSlice(d, c).file; fs.writeFileSync(file, fs.readFileSync(file, 'utf8').replace(/^status: .*$/m, 'status: delivered'));
  const t = milestoneReview(d, m);
  const times = s => t.split(s).length - 1;
  assert.equal(times('A book is saved'), 1); assert.equal(times('A book is removed'), 1); assert.equal(times('Only in the piece'), 1);
  assert.equal(times('Use it as a reader would'), 2, 'one way for each criterion of the change, not again for the piece');
  assert.match(t, /Remove it twice/, 'a way to try that differs stays'); assert.match(t, /Not included: No export; No import\n/);
});

test('AC7: the digest lists only the checks that found something, at most ten, and counts the rest', () => {
  const { d, make } = project(); const a = make('Save books');
  for (let i = 10; i < 25; i++) evidence(d, a, `2026-11-04T09:${i}:00Z`, { reasons: i === 24 ? [] : [`finding ${i}`] });
  const t = digestText(digest(d, NOW)); const list = t.slice(t.indexOf('Checkpoints run')).split('\n\n')[0];
  assert.match(list, /^Checkpoints run \(15, 14 with exceptions\)/);
  assert.equal(list.split('\n').filter(l => /exception\(s\):/.test(l)).length, 10);
  assert.doesNotMatch(list, /clean$/m); assert.match(list, /and 5 more not listed \(4 with exceptions, 1 clean\)/);
  assert.match(list, /finding 23/); assert.doesNotMatch(list, /finding 13\b/);
});

test('AC8: the board and the digest say when the records last changed, an answer included', () => {
  const { d, make } = project(); const a = make('Save books'); const q = ask(d, a, 'Which colour?');
  const b = loadBatchFile(q.file); answerQuestion(b, q.id, { option: 'a', at: '2026-11-05T17:30:00Z' }); writeBatchFile(q.file, b);
  assert.match(boardText(loadBoard(d, NOW)), /^BOARD  2026-11-05 18:00 UTC · records last changed 2026-11-05 17:30 UTC\n/);
  assert.match(digestText(digest(d, NOW)), /^DIGEST .* · records last changed 2026-11-05 17:30 UTC\n/);
  assert.match(fs.readFileSync(new URL('../agents/buddy.md', import.meta.url), 'utf8'), /Right before you ask an open question, read them all again \(`buddy queue open`\)/);
});

test('AC9: the reviewer is asked to write in the language of the documentation; English adds nothing', () => {
  assert.equal(reviewerPrompt('r', 'd', { language: 'en' }), reviewerPrompt('r', 'd'));
  assert.match(reviewerPrompt('r', 'd', { language: 'es' }), /documentation is in Spanish[^\n]*write in Spanish/);
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'wo-')); fs.mkdirSync(path.join(d, 'docs'));
  fs.writeFileSync(path.join(d, 'docs', 'context.md'), '- La documentación de este proyecto se lleva en español. `human 2026-11-29`\n');
  git(d, NOW, 'init', '-q'); commit(d, NOW); fs.writeFileSync(path.join(d, 'a.js'), 'export const a = 1;\n');
  let seen = ''; checkpoint({ repo: d, reviewAnyway: true, review: p => { seen = p; return { does_what_was_asked: true, weakens_or_hides_checks: false, unspecified_decisions: [], details: 'ok' }; } });
  assert.match(seen, /write in Spanish/, 'the checkpoint passes the language of the project');
});

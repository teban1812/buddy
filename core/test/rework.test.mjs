import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { startSlice, startMilestone, changeDirOf } from '../src/slicestore.mjs';
import { writeEvidence, evidenceName, TIMED_OUT } from '../src/evidence.mjs';
import { loadBoard, boardText, boardHtml, reworkText, REWORK_WORDS } from '../src/board.mjs';
import { digest, digestText } from '../src/digest.mjs';
import { reworkText as panelText, REWORK_WORDS as PANEL_WORDS } from '../../panel/claude/hooks/words.js';
import { fromBoard } from '../../panel/antigravity/src/view.js';

// Rework as a cost (show-rework-as-cost): each milestone, and the changes of no milestone, count what came back, from what Buddy records when it happens.
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const goal = { criteria: ['Works'], excludes: ['Nothing beyond the criteria above'] };
const G = (d, when, ...a) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...a], { cwd: d, stdio: 'pipe', env: { ...process.env, GIT_AUTHOR_DATE: when, GIT_COMMITTER_DATE: when } });
const set = (d, rec, status, when) => { fs.writeFileSync(rec.file, fs.readFileSync(rec.file, 'utf8').replace(/^status: .*$/m, `status: ${status}`)); G(d, when, 'add', '-A'); G(d, when, 'commit', '-qm', `chore: ${status}`); };
let n = 0; const check = (d, id, reasons = [], extra = {}) => { const dir = path.join(changeDirOf(d, id), 'evidence'); fs.mkdirSync(dir, { recursive: true });
  writeEvidence(path.join(dir, evidenceName(`2026-12-0${1 + (n % 8)}T10:00:${String(n++ % 60).padStart(2, '0')}Z`, id, 'run')), { when: '2026-12-01T10:00:00Z', slice: id, decision: null, reasons, checks: {}, ...extra }); };

// A milestone with a change sent back after delivery (four checks: one stopped by failing tests, one stopped for time), one sent back to definition while built,
// one accepted with no recorded history (partial), and its QA reports; a fix of the accepted change; a change of no milestone checked twice.
function project() {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'rework-')); fs.mkdirSync(path.join(d, 'docs')); execFileSync('git', ['init', '-q', '-b', 'main'], { cwd: d });
  const T = '2026-12-01T10:00:00Z'; const m = startMilestone({ repo: d, title: 'First release', name: 'mvp', request: 'r', ...goal });
  const c = (title, extra = {}) => startSlice({ repo: d, title, request: 'r', ...goal, ...extra });
  const back = c('Save books', { milestone: m.id }), wrong = c('Sort books', { milestone: m.id }), old = c('Old one', { milestone: m.id }), loose = c('Loose one');
  G(d, T, 'add', '-A'); G(d, T, 'commit', '-qm', 'chore: records');
  ['building', 'delivered', 'rework', 'building', 'delivered', 'accepted'].forEach((s, i) => set(d, back, s, `2026-12-02T1${i}:00:00Z`));
  ['building', 'refining'].forEach((s, i) => set(d, wrong, s, `2026-12-03T1${i}:00:00Z`)); set(d, old, 'accepted', '2026-12-03T12:00:00Z'); set(d, loose, 'building', '2026-12-03T13:00:00Z');
  check(d, back.id); check(d, back.id, ['validate failed']); check(d, back.id, [TIMED_OUT]); check(d, back.id); check(d, loose.id); check(d, loose.id);
  check(d, back.id, [], { decision: 'SUITE' });   // a run of the suite is no review round
  const qa = (id, text) => { const q = path.join(changeDirOf(d, id), 'qa'); fs.mkdirSync(q, { recursive: true }); fs.writeFileSync(path.join(q, 'report.md'), text); };
  qa(back.id, '# QA\n\n## Findings\n\n### [High] Saves twice\n- **Source:** AC1\n- **Breaks:** AC1\n\n### [Low] Odd wording\n- **Breaks:** none\n\n### [Note] A hunch\n- **Breaks:** none\n\n## Evidence of effort\n');
  qa(old.id, '# QA\n\n## Findings\n\n### [Medium] Written before the rule was named\n- **Source:** SEC-1\n');
  return { d, m, back, wrong, old, loose, fix: () => c('Saves once', { kind: 'fix', corrects: back.id }) };
}
const NOW = '2026-12-09T10:00:00Z';

test('AC1, the example that meets it: «The default library declares a Definition of Ready and a Definition of Done» had 8 checks, two stopped by failing tests, and counts 7 rounds after the first', { skip: fs.existsSync(path.join(ROOT, 'docs', 'buddy')) ? false : "the workshop's own records are not in the public copy" }, () => {
  const b = loadBoard(ROOT, NOW); const r = b.slices.find(x => x.id === 'define-ready-and-done');
  assert.equal(r.milestone, 'v0-6-0'); assert.equal(r.rounds, 7);
  assert.ok(boardText(b).includes('The default library declares a Definition of Ready and a Definition of Done  · accepted by you · review rounds after the first 7'));
  assert.ok(b.milestones.find(x => x.id === 'v0-6-0').rework.rounds >= 7);
});

test('AC1, the example that does not meet it: «Count each change of a milestone when the panel folds what waits» had 4 checks, the second stopped for time, and counts 2 rounds after the first, not 3', { skip: fs.existsSync(path.join(ROOT, 'docs', 'buddy')) ? false : "the workshop's own records are not in the public copy" }, () => {
  assert.equal(loadBoard(ROOT, NOW).slices.find(x => x.id === 'count-milestone-changes-in-panel-fold').rounds, 2);
});

test('AC1: each milestone, and the work of no milestone in one more row, counts its rework next to its changes built, on the board, its page, the digest and both panels', () => {
  const { d, m } = project(); const b = loadBoard(d, NOW); const w = b.milestones.find(x => x.id === m.id).rework;
  assert.deepEqual(w, { built: 3, after_delivery: 1, to_definition: 1, rounds: 2, fixes: 0, partial: 1, qa: { breaks: 1, unwritten: 1, unclassified: 1 } });
  assert.deepEqual(b.backlog_rework, { built: 1, after_delivery: 0, to_definition: 0, rounds: 1, fixes: 0, partial: 0, qa: { breaks: 0, unwritten: 0, unclassified: 0 } });
  const line = 'changes built 3 · sent back after delivery 1 · sent back to definition while built 1 · review rounds after the first 2 · fixes of something accepted 0 · QA problems breaking a written rule 1 of 3, 1 not classified · partial: history missing for 1 of 3';
  assert.equal(reworkText(w), line); const text = boardText(b);
  assert.ok(text.includes(`  rework: ${line}\n`)); assert.match(text, /BACKLOG[^]*?\n {2}rework: changes built 1 · [^\n]*review rounds after the first 1/);
  assert.doesNotMatch(text.match(/ {2}rework: [^\n]*/g).join('\n'), /\d+ ?(min|h|d)\b|%/, 'counted, never timed');
  const page = boardHtml(b); assert.ok(page.includes(line)); assert.ok(page.includes(reworkText(w, 'es'))); assert.match(page, /Changes of no milestone[^]*?changes built 1/);
  assert.ok(digestText(digest(d, NOW)).includes(`    rework: ${line}`));
  assert.equal(fromBoard(b, 'en').milestone.rework, `Rework: ${line}`);   // both panels read the board this way (register.tsx follows view.js)
  assert.match(fromBoard(b, 'es').milestone.rework, /^Retrabajo: cambios construidos 3 · devueltos tras la entrega 1 · /);
});

test('AC2: a planned fix names the accepted change it corrects when it is opened, and counts as rework of that change\'s milestone', () => {
  const p = project(); const f = p.fix();
  assert.equal(f.data.corrects, p.back.id);
  assert.equal(loadBoard(p.d, NOW).milestones.find(x => x.id === p.m.id).rework.fixes, 1);
  assert.throws(() => startSlice({ repo: p.d, title: 'X', request: 'r', ...goal, kind: 'fix', corrects: p.wrong.id }), /a fix corrects a change already accepted/);
  assert.throws(() => startSlice({ repo: p.d, title: 'Y', request: 'r', ...goal, kind: 'feat', corrects: p.back.id }), /only a fix names the change it corrects/);
});

test('AC3: the numbers come only from what Buddy recorded when it happened: a note in a record or a local check changes none of them', () => {
  const p = project(); const before = loadBoard(p.d, NOW).milestones.find(x => x.id === p.m.id).rework;
  fs.appendFileSync(p.back.file, '\nDev: this took 9 review rounds and was sent back 4 times.\n');
  const local = path.join(p.d, '.buddy'); fs.mkdirSync(local, { recursive: true }); writeEvidence(path.join(local, evidenceName('2026-12-08T10:00:00Z', p.back.id, 'run')), { when: 'x', slice: p.back.id, reasons: [], checks: {} });
  assert.deepEqual(loadBoard(p.d, NOW).milestones.find(x => x.id === p.m.id).rework, before);
});

test('AC4: the QA report names the rule or criterion each finding breaks, and a report written before counts its findings as not classified', () => {
  const skill = fs.readFileSync(path.join(ROOT, 'core', 'skills', 'qa-audit', 'references', 'report-format.md'), 'utf8');
  assert.match(skill, /- \*\*Breaks:\*\* the id of the rule or criterion/);
  const { d, m } = project(); assert.deepEqual(loadBoard(d, NOW).milestones.find(x => x.id === m.id).rework.qa, { breaks: 1, unwritten: 1, unclassified: 1 });
});

test('the panels word the rework as core does: their copy of the words is the same', () => {
  const w = { built: 3, after_delivery: 1, to_definition: 1, rounds: 2, fixes: 1, partial: 1, qa: { breaks: 1, unwritten: 0, unclassified: 2 } };
  for (const l of ['en', 'es']) { assert.equal(panelText(w, l), reworkText(w, l)); assert.deepEqual(PANEL_WORDS[l], REWORK_WORDS[l]); }
});

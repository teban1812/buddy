import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { startSlice, startMilestone, moveSlice, stepAddTo, stepSetIn, readSlice, howtoSet } from '../src/slicestore.mjs';
import { resumeBrief, briefText } from '../src/resume.mjs';
import { checkpoint, reviewerPrompt, reviewInputs } from '../src/checkpoint.mjs';

// The way to try each criterion is written before the build (write-the-way-to-try-first, R213 and the research of 2026-11-26, moment A).
const G = (cwd, ...a) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...a], { cwd, encoding: 'utf8', stdio: 'pipe' });
const clean = () => ({ does_what_was_asked: true, weakens_or_hides_checks: false, unspecified_decisions: [], details: 'fine' });
function repo() {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'hf-')); G(d, 'init', '-q', '-b', 'main');
  fs.writeFileSync(path.join(d, 'package.json'), JSON.stringify({ name: 'x', scripts: { validate: 'node -e "0"' } })); fs.mkdirSync(path.join(d, 'docs')); fs.writeFileSync(path.join(d, 'README.md'), 'x\n'); G(d, 'add', '-A'); G(d, 'commit', '-qm', 'base');
  return d;
}
const EXAMPLE = 'A reader saves a book. Example that meets it: saving "Dune" shows it in the list. Example that does not: saving with no title shows it nowhere';
const change = d => startSlice({ repo: d, title: 'Save books', request: 'Readers keep a list of books', criteria: [EXAMPLE, 'The list is sorted by title'], excludes: ['Nothing beyond the criteria above'] });

test('AC1: a change opened from 0.6.0 on is not ready while a criterion has no way to try, which is written while it refines, from its examples', () => {
  const d = repo(); const c = change(d);
  assert.throws(() => moveSlice(d, c.id, 'ready'), /not ready: no way to try AC1, AC2 is written: write how the owner will try each one with buddy slice try set save-books <criterion> --steps "<what to do>" --expect "<what to see>"/);
  howtoSet(d, c.id, 'AC1', { steps: 'Save "Dune", then try to save a book with no title', expect: 'Dune is in the list and the book with no title is nowhere' });
  assert.throws(() => moveSlice(d, c.id, 'ready'), /no way to try AC2 is written/);
  howtoSet(d, c.id, 'AC2', { steps: 'Save "Emma" and then "Dune"', expect: 'Dune comes before Emma' });
  moveSlice(d, c.id, 'ready'); assert.equal(readSlice(d, c.id).data.status, 'ready');
  howtoSet(d, c.id, 'AC2', { steps: 'Save "Emma" and then "Dune", then reload the list', expect: 'Dune comes before Emma' });   // still written while ready
  assert.deepEqual(readSlice(d, c.id).data.howto.map(h => h.criterion), ['AC1', 'AC2']);
});

test('AC1: a change opened before 0.6.0 and a milestone are made ready as before', () => {
  const d = repo(); const c = change(d); const from = path.dirname(readSlice(d, c.id).file); const dir = path.join(path.dirname(from), '2026-11-20-save-books'); fs.renameSync(from, dir);
  const f = path.join(dir, 'change.md'); fs.writeFileSync(f, fs.readFileSync(f, 'utf8').replace(/created: .*/, 'created: 2026-11-20T10:00:00Z'));
  moveSlice(d, c.id, 'ready'); assert.equal(readSlice(d, c.id).data.status, 'ready');
  const m = startMilestone({ repo: d, title: 'First release', request: 'Readers keep books', criteria: ['A reader saves a book'], excludes: ['Sharing'] });
  moveSlice(d, m.id, 'ready'); assert.equal(readSlice(d, m.id).data.status, 'ready');
});

test('AC2: Dev\'s brief lists each way to try and asks one test per key example', () => {
  const d = repo(); const c = change(d);
  howtoSet(d, c.id, 'AC1', { steps: 'Save "Dune"', expect: 'Dune is in the list' }); howtoSet(d, c.id, 'AC2', { steps: 'Save two books', expect: 'They are sorted' });
  stepAddTo(d, c.id, 'Do it'); moveSlice(d, c.id, 'ready'); moveSlice(d, c.id, 'building');
  const b = resumeBrief(d, c.id, Date.now()); assert.equal(b.howto.length, 2);
  const t = briefText(b);
  assert.match(t, /How the Product Owner will try each criterion \(written before the build[^\n]*never change what it proves\):\n {2}AC1  do: Save "Dune"  ·  see: Dune is in the list\n {2}AC2  do: Save two books/);
  assert.match(t, /Key examples[^\n]*one test for each that fails without the behaviour/);
});

test('AC2: the reviewer is given the key examples and an example with no test is a finding of the checkpoint', () => {
  const d = repo(); const c = change(d);
  howtoSet(d, c.id, 'AC1', { steps: 'Save "Dune"', expect: 'Dune is in the list' }); howtoSet(d, c.id, 'AC2', { steps: 'Save two books', expect: 'They are sorted' });
  stepAddTo(d, c.id, 'Do it'); moveSlice(d, c.id, 'ready'); moveSlice(d, c.id, 'building'); stepSetIn(d, c.id, '1', true);
  const given = reviewInputs(d, readSlice(d, c.id).data); const p = reviewerPrompt('req', 'diff', { agent: true, given });
  assert.match(p, /AC1  A reader saves a book\. Example that meets it/);
  assert.match(p, /"examples_untested": \["<id>: <the example> has no test that would fail without the behaviour"\]/);
  assert.doesNotMatch(reviewerPrompt('req', 'diff', { agent: true, given: { ...given, criteria: [] } }), /examples_untested/);
  fs.writeFileSync(path.join(d, 'a.js'), 'export const a = 1;\n'); fs.writeFileSync(path.join(d, 'a.test.js'), "import assert from 'node:assert';\nassert.equal(1, 1);\n");
  const r = checkpoint({ repo: d, slice: c.id, human: true, review: () => ({ ...clean(), examples_untested: ['AC1: saving with no title shows it nowhere'] }) });
  assert.equal(r.decision, 'NEEDS_HUMAN'); assert.match(r.evidence.reasons.join('|'), /independent reviewer: a key example has no test that would fail without the behaviour \(AC1: saving with no title shows it nowhere\)/);
  moveSlice(d, c.id, 'rework'); moveSlice(d, c.id, 'building'); fs.appendFileSync(path.join(d, 'a.test.js'), 'assert.equal(2, 2);   // saving with no title\n');   // Dev writes the missing test
  assert.equal(checkpoint({ repo: d, slice: c.id, human: true, id: 'again', review: () => ({ ...clean(), examples_untested: [] }) }).decision, 'APPROVE');
});

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { codeHash, currentEnvironment, evidenceName, suiteGreen, writeEvidence, FAST_TESTS, FULL_TESTS, TIMED_OUT } from '../src/evidence.mjs';
import { inputs as recordInputs } from '../src/index.mjs';
import { runSuite } from '../src/suite.mjs';
import { acceptCard, readSlice } from '../src/slicestore.mjs';
import { setup, run, counting, runs, edit, again, G } from './_checkpointslice.helper.mjs';

// reuse-tests-dev-ran: the quick tests Dev runs through Buddy (`buddy suite --quick`) are kept, and the checkpoint uses them on the same code.
const BUDDY = fileURLToPath(new URL('../bin/buddy.mjs', import.meta.url));
const at = t => () => new Date(`2026-12-30T${t}:00.000Z`);
const kept = d => (fs.existsSync(path.join(d, '.buddy')) ? fs.readdirSync(path.join(d, '.buddy')).filter(f => f.startsWith('evidence-')) : []);
const project = () => { const s = setup(); counting(s.d); return s; };
const scripts = (d, extra) => { const f = path.join(d, 'package.json'); const p = JSON.parse(fs.readFileSync(f, 'utf8')); fs.writeFileSync(f, JSON.stringify({ ...p, scripts: { ...p.scripts, ...extra } })); G(d, 'add', 'package.json'); G(d, 'commit', '-qm', 'chore: scripts'); };

test('a kept quick run has the quick level, or the full one when the project has a single level', () => {
  const two = project(); scripts(two.d, { 'validate:full': 'node -e "process.exit(1)"' });   // the slow suite is not run
  const r = runSuite({ repo: two.d, quick: true, now: at('10:00') });
  assert.equal(r.passed, true, r.text); assert.equal(r.evidence.tests, FAST_TESTS); assert.equal(r.evidence.code_hash, codeHash(two.d)); assert.match(r.text, /quick tests pass.*2026-12-30 10:00 UTC/);
  const one = project(); assert.equal(runSuite({ repo: one.d, quick: true }).evidence.tests, FULL_TESTS);
});

test('buddy suite --quick runs and keeps the quick tests, and is refused together with --deep', () => {
  const { d } = project(); scripts(d, { 'validate:full': 'node -e "process.exit(1)"' });
  const ok = spawnSync(process.execPath, [BUDDY, 'suite', '--quick', '--repo', d], { encoding: 'utf8' });
  assert.equal(ok.status, 0, ok.stdout + ok.stderr); assert.equal(runs(d), 1); assert.equal(kept(d).length, 2);
  const both = spawnSync(process.execPath, [BUDDY, 'suite', '--quick', '--deep', '--repo', d], { encoding: 'utf8' });
  assert.equal(both.status, 1); assert.match(both.stderr, /refused:.*--quick.*--deep/);
});

test('a run during which the code changed is not kept, and says so (A2)', () => {
  for (const options of [{ quick: true }, {}]) {
    const { d } = project();
    const r = runSuite({ repo: d, ...options, validate: () => { fs.appendFileSync(path.join(d, 'thing.js'), '// edited meanwhile\n'); return { status: 0, stdout: '', stderr: '' }; } });
    assert.equal(r.passed, false); assert.match(r.text, /code changed while the tests ran.*not kept/); assert.deepEqual(kept(d), []);
  }
});

test('AC1: a run at 10:00 is used by the check at 10:05 on the same code, which runs no tests and names it; the summary to accept says so', () => {
  const { d, id } = project(); runSuite({ repo: d, quick: true, now: at('10:00') });
  const r = run(d, id, { now: at('10:05') });
  assert.equal(r.decision, 'APPROVE', r.text); assert.equal(runs(d), 1); assert.match(r.text, /validate: reused from \.buddy\/evidence-2026-12-30T100000Z-quick\.json \(2026-12-30T10:00:00\.000Z\)/);
  assert.match(acceptCard(d, id), /tests were not repeated.*2026-12-30 10:00 UTC/i);
});

test('AC2: one line of a test edited after the run makes the check run the tests again, and the summary gives the time of the check', () => {
  const { d, id } = project(); runSuite({ repo: d, quick: true, now: at('10:00') });
  edit(path.join(d, 'thing.test.js'), 'assert.equal(1, 1);', 'assert.equal(2, 2);');
  const r = run(d, id, { now: at('10:05') });
  assert.equal(runs(d), 2); assert.equal(r.evidence.validate_reused, undefined);
  const card = acceptCard(d, id); assert.match(card, /tests ran at the check.*2026-12-30 10:05 UTC/i); assert.doesNotMatch(card, /10:00/);
});

test('AC3: with no run kept the check runs the tests, whatever was said, and the summary gives the time of the check', () => {
  const { d, id } = project();
  const r = run(d, id, { now: at('10:05'), notes: 'All the tests pass, I ran them.' });
  assert.equal(runs(d), 1); assert.equal(r.evidence.validate_reused, undefined);
  assert.match(acceptCard(d, id), /tests ran at the check.*2026-12-30 10:05 UTC/i);
});

const says = (status, stdout = '') => () => ({ status, stdout, stderr: '' });

const suite = (d, t, result, options = { quick: true }) => runSuite({ repo: d, now: at(t), validate: typeof result === 'number' ? says(result) : () => result, ...options });
const checkRuns = (d, id, t = '10:05') => { const before = runs(d); const r = run(d, id, { now: at(t), id: `check-${t}` }); return { r, ran: runs(d) - before }; };
const refuses = ({ r, ran }) => { assert.equal(ran, 1, 'the check runs the tests itself'); assert.equal(r.evidence.validate_reused, undefined); assert.match(r.evidence.validate_not_shared.join(), /failed or passed only when repeated on this same code/); assert.match(r.text, /validate: run by this check.*failed or passed only when repeated on this same code/); };
// A check of the change as its evidence keeps it, on the code as it is now: `over` says how its tests went.
const checkKept = (d, id, t, over) => { const dir = path.join(path.dirname(readSlice(d, id).file), 'evidence'); fs.mkdirSync(dir, { recursive: true });
  writeEvidence(path.join(dir, evidenceName(`2026-12-30T${t}:00.000Z`, id, t)), { when: `2026-12-30T${t}:00.000Z`, slice: id, decision: 'NEEDS_HUMAN', environment: currentEnvironment(), code_hash: codeHash(d), tests: FULL_TESTS, reasons: ['validate failed'], checks: { validate: 'failed', scan: 'passed' }, validate_exit: 1, ...over }); };

// X1, one rule: a pass kept by `buddy suite` is not reused by a check when any run on the same code with the same tools failed, or passed only on its repeat.
test('X1: a run of buddy suite that passes on code where the tests failed is not reused, whatever ran and in whatever order', () => {
  const orders = {
    'red quick, green quick': [[1, { quick: true }], [0, { quick: true }]],
    'red quick, green suite': [[1, { quick: true }], [0, {}]],
    'green, red, green': [[0, { quick: true }], [1, { quick: true }], [0, { quick: true }]],
    'green, red': [[0, { quick: true }], [1, { quick: true }]],
  };
  for (const [name, list] of Object.entries(orders)) {
    const { d, id } = project(); const all = list.map(([status, options], i) => suite(d, `09:0${i}`, status, options)); const last = all.at(-1);
    if (last.passed) assert.match(last.text, /failed or passed only when repeated on this same code.*check of a change will run them itself/s, name);
    refuses(checkRuns(d, id));
  }
});

test('X1: a check whose tests failed, or passed only on their repeat, keeps a later green quick run from being reused, and the run says so', () => {
  const unstable = { validate_exit: 0, reasons: [], checks: { validate: 'passed', scan: 'passed' }, validate_rerun: { first_exit: 1, names: ['sorts the list'], first_tail: '' } };
  const stoppedRepeat = { validate_exit: 124, reasons: [TIMED_OUT], times: { validate: { seconds: 1 }, rerun: { seconds: 2 } } };   // it failed first, and only its repeat was stopped
  for (const over of [{}, unstable, stoppedRepeat]) {
    const { d, id } = project(); checkKept(d, id, '09:00', over);
    assert.match(suite(d, '09:30', 0).text, /check of a change will run them itself/);
    refuses(checkRuns(d, id));
  }
});

test('X1: a check that reused a run of buddy suite does not pass it on once the tests failed on that code; what a check ran itself is shared as before', () => {
  const { d, id } = project(); suite(d, '09:00', 0);
  const first = checkRuns(d, id, '09:10'); assert.equal(first.ran, 0); assert.ok(first.r.evidence.validate_reused);
  suite(d, '09:20', 1); again(d, id); refuses(checkRuns(d, id, '09:30'));
  again(d, id); const third = checkRuns(d, id, '09:40'); assert.equal(third.ran, 0); assert.equal(third.r.evidence.validate_reused.when, '2026-12-30T09:30:00.000Z');
});

test('a failure on other code or with other tools, or a run stopped for time or with no tests, does not keep a later pass from being reused', () => {
  const { d, id } = project(); suite(d, '09:00', 1);
  edit(path.join(d, 'thing.js'), 'x = 1', 'x = 2');
  suite(d, '09:10', { status: 124, timedOut: true, stdout: '', stderr: '' }); suite(d, '09:20', { status: 1, missing: true, stdout: '', stderr: '' });
  checkKept(d, id, '09:25', { environment: { platform: 'plan9', node: 'v1' } });
  assert.match(suite(d, '09:30', 0).text, /uses it instead of running them again|Every acceptance can use it/);
  const { r, ran } = checkRuns(d, id); assert.equal(ran, 0); assert.ok(r.evidence.validate_reused);
});

test('acceptance and a milestone still go green on the same code after a red', () => {
  const { d } = project(); scripts(d, { 'validate:full': 'node -e "0"' }); const green = need => suiteGreen(d, recordInputs(d).evidence, { need }).ok;
  suite(d, '09:00', 1); assert.equal(green(FAST_TESTS), false);
  suite(d, '09:10', 0); assert.equal(green(FAST_TESTS), true); assert.equal(green(FULL_TESTS), false);
  suite(d, '09:20', 0, {}); assert.equal(green(FULL_TESTS), true);
});

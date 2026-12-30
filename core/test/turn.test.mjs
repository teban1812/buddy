import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { TURN, turnFile, tryTurn, waitTurn, holdTurn, giveBack } from '../src/proc.mjs';
import { runParts, runSuite } from '../src/suite.mjs';
import { checkTimes, checkTimesText } from '../src/evidence.mjs';
import { setup, run } from './_checkpointslice.helper.mjs';

// queue-checks-on-one-machine: one check at a time tests on the computer. Every test here uses a turn file of its own, never the machine's.
const BUDDY = fileURLToPath(new URL('../bin/buddy.mjs', import.meta.url));
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'turn-'));
const me = (id, project = id) => ({ id, project, pid: process.pid });
const aged = (file, seconds) => { const t = new Date(Date.now() - seconds * 1000); fs.utimesSync(file, t, t); };
const heldBy = (file, id, project, secondsAgo = 0) => { assert.ok(tryTurn(file, me(id, project)).got); aged(file, secondsAgo); };
const holder = file => JSON.parse(fs.readFileSync(file, 'utf8'));
const fast = { pollMs: 20 };
// Runs `fn` with this process's turn file being `file`, as a check outside any test run would have the machine's.
function queued(file, fn) {
  const before = { ...process.env };
  process.env.BUDDY_TURN_FILE = file; delete process.env.BUDDY_IN_TURN;
  try { return fn(); } finally {
    for (const k of ['BUDDY_TURN_FILE', 'BUDDY_IN_TURN']) { if (before[k] === undefined) delete process.env[k]; else process.env[k] = before[k]; }
  }
}

test('which checks queue: the one file of the computer; none nested in a check, none under node --test with no file of its own', () => {
  assert.equal(turnFile({}), path.join(os.tmpdir(), 'buddy-testing.json'));
  assert.equal(turnFile({ NODE_TEST_CONTEXT: 'child' }), null);
  assert.equal(turnFile({ NODE_TEST_CONTEXT: 'child', BUDDY_TURN_FILE: 'x' }), 'x');
  assert.equal(turnFile({ BUDDY_IN_TURN: '1', BUDDY_TURN_FILE: 'x' }), null);
});

test('AC1, the example that meets it: while another project tests, the new check waits, says once which one, and starts when it ends', async () => {
  const file = path.join(tmp(), 'turn'); heldBy(file, 'a', 'other-shop'); const said = [];
  let ended = false; setTimeout(() => { ended = true; giveBack(file, 'a'); }, 150);
  const r = await waitTurn(file, me('b'), { say: s => said.push(s), ...fast });
  assert.ok(ended && r.got && r.waitedMs >= 100, JSON.stringify(r));
  assert.deepEqual(said, ['Waiting for the tests of other-shop to end on this computer']);
  assert.equal(holder(file).project, 'b');
});

test('AC1, the example that does not meet it: with nobody testing, the check starts at once, says nothing and waited nothing', async () => {
  const file = path.join(tmp(), 'turn'); const said = [];
  const r = await waitTurn(file, me('b'), { say: s => said.push(s), ...fast });
  assert.deepEqual([r.got, r.waitedMs, said], [true, 0, []]);
  assert.equal((await waitTurn(file, me('b'), fast)).waitedMs, 0, 'the check that holds the turn does not wait for itself');
  giveBack(file, 'somebody-else'); assert.ok(fs.existsSync(file), 'only its own is given back');
  giveBack(file, 'b'); assert.ok(!fs.existsSync(file));
});

test('AC2: a turn not touched for 40 s is left over from a check that was cut, and the next starts within a minute; a fresh one is not taken', () => {
  assert.ok(TURN.staleMs + TURN.pollMs < 60_000 && TURN.touchMs * 3 < TURN.staleMs);
  const file = path.join(tmp(), 'turn'); heldBy(file, 'a', 'cut', 30);
  assert.equal(tryTurn(file, me('b')).holder.project, 'cut');
  aged(file, 41);
  assert.ok(tryTurn(file, me('b')).got);
  assert.equal(tryTurn(file, me('c')).holder.project, 'b', 'the second to come for the left-over one waits for the first');
  assert.deepEqual(fs.readdirSync(path.dirname(file)), ['turn']);
});

test('AC2: of two that find the same left-over turn at once only one takes it; a claim that was itself cut does not hold the others', () => {
  const file = path.join(tmp(), 'turn'); heldBy(file, 'a', 'cut', 41);
  fs.writeFileSync(`${file}.taking-a-1`, '');   // another is taking it this moment
  assert.ok(tryTurn(file, me('b')).holder);
  aged(`${file}.taking-a-1`, 41);                // and was cut while doing it
  assert.ok(tryTurn(file, me('b')).got);
});

test('AC2: the holder keeps its turn fresh, and gives it back when the check it tests for is gone', async () => {
  const file = path.join(tmp(), 'turn'); heldBy(file, 'a', 'a', 30); let alive = true;
  const stop = holdTurn(file, me('a'), () => alive, { touchMs: 20 });
  await new Promise(r => setTimeout(r, 80));
  assert.ok(Date.now() - fs.statSync(file).mtimeMs < 10_000);
  alive = false; await new Promise(r => setTimeout(r, 80));
  assert.ok(!fs.existsSync(file)); stop();
});

test('a check that was cut while waiting never starts', async () => {
  const file = path.join(tmp(), 'turn'); heldBy(file, 'a', 'a');
  assert.deepEqual(await waitTurn(file, me('b'), { alive: () => false, ...fast }), { cut: true });
});

test('where the sign cannot be written it tests without waiting, and after its longest wait it goes on and says so', async () => {
  const nowhere = path.join(tmp(), 'no', 'such', 'folder');
  const r = await waitTurn(nowhere, me('b'), fast); assert.ok(!r.got && !r.gaveUp && r.waitedMs === 0, JSON.stringify(r));
  const file = path.join(tmp(), 'turn'); heldBy(file, 'a', 'stuck'); const said = [];
  const late = await waitTurn(file, me('b'), { say: s => said.push(s), maxWaitMs: 100, ...fast });
  assert.ok(late.gaveUp && late.waitedMs >= 100); assert.match(said.at(-1), /stuck.*without waiting any longer/);
  assert.equal(TURN.maxWaitMs, 60 * 60_000);
});

test('AC1, AC3: buddy suite waits for a turn another holds, says for whom, shows the wait apart from the tests and gives the turn back', () => {
  const { d } = setup(); const file = path.join(tmp(), 'turn'); heldBy(file, 'a', 'other-shop', 28);   // left over 12 s from now: the wait outlasts what the check does before its tests
  const env = { ...process.env, BUDDY_TURN_FILE: file }; delete env.BUDDY_IN_TURN;
  const r = spawnSync(process.execPath, [BUDDY, 'suite', '--repo', d], { encoding: 'utf8', env });
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stderr, /Waiting for the tests of other-shop to end on this computer/);
  assert.match(r.stdout, /Time: waited 0\.\d min for another check on this computer, tests [\d.]+ min\./);
  assert.ok(!fs.existsSync(file), 'given back');
});

test('several scripts of one check are one turn, and what they start does not queue behind it', () => {
  const { d } = setup(); const file = path.join(tmp(), 'turn');
  const script = "node -e \"const f=require('fs');f.appendFileSync('.git/seen',JSON.parse(f.readFileSync(process.env.BUDDY_TURN_FILE)).id+' '+process.env.BUDDY_IN_TURN+'\\n')\"";
  fs.writeFileSync(path.join(d, 'package.json'), JSON.stringify({ name: 'x', scripts: { validate: 'node -e "0"', 'validate:a': script, 'validate:b': script }, buddy: { parts: { a: { files: ['a/'], run: 'validate:a' }, b: { files: ['b/'], run: 'validate:b' } } } }));
  const r = queued(file, () => runSuite({ repo: d, quick: true }));
  assert.equal(r.passed, true, r.text);
  const [first, second] = fs.readFileSync(path.join(d, '.git', 'seen'), 'utf8').trim().split('\n');
  assert.equal(first, second); assert.match(first, / 1$/);
  assert.ok(!fs.existsSync(file)); assert.doesNotMatch(r.text, /waited/);
});

test('AC3: the time waited is not part of the time limit of the tests', () => {
  let t = 0; const limits = [];
  const validate = (repo, { timeoutSec }) => { limits.push(timeoutSec); t += 100_000; return { status: 0, stdout: '', stderr: '', waitedMs: limits.length === 1 ? 100_000 : 0 }; };
  const r = runParts('x', { parts: [{ name: 'a', run: 'a' }, { name: 'b', run: 'b' }], codes: {}, by: 'suite', clock: () => t, validate, timeoutSec: 30 });
  assert.deepEqual(limits, [30, 30]); assert.equal(r.waitedMs, 100_000);
});

test('AC3: waited 4 min, tests 6 min, each in its place, in English and Spanish; no wait is not shown', () => {
  const ev = times => ({ when: '2026-12-30T10:00:00Z', environment: { platform: 'win32' }, times });
  const t = checkTimes([ev({ validate: { seconds: 360 }, waited: { seconds: 240 }, total: { seconds: 600 } })]);
  assert.equal(checkTimesText(t), 'tests 6 min, waited 4 min, total 10 min, Windows');
  assert.equal(checkTimesText(t, 'es'), 'pruebas 6 min, espera 4 min, total 10 min, Windows');
  assert.equal(checkTimesText(checkTimes([ev({ validate: { seconds: 360 }, waited: { seconds: 1 }, total: { seconds: 361 } })])), 'tests 6 min, total 6 min, Windows');
});

test('AC3: a check that waited keeps the wait in its evidence, apart from the time of the tests, and says it', () => {
  const { d, id } = setup(); const file = path.join(tmp(), 'turn'); heldBy(file, 'a', 'other-shop', 25);
  const r = queued(file, () => run(d, id));
  assert.equal(r.decision, 'APPROVE', r.text);
  const { waited, validate, total } = r.evidence.times;
  assert.ok(waited.seconds >= 3, JSON.stringify(r.evidence.times)); assert.ok(waited.seconds + validate.seconds <= total.seconds + 0.2);
  assert.match(r.text, /time: .*waited 0\.\d min/);
  assert.ok(!fs.existsSync(file), 'the reviewer does not hold the others');
});

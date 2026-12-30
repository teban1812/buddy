// repeat-only-failed-tests (R378): a red validate repeats only the tests that failed where the project says how, and names every one of them.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { readFailures, runWithTimeout } from '../src/proc.mjs';
import { repeatPlan } from '../src/checkpoint.mjs';
import reporter from './_failed-reporter.mjs';
import { startedAgain } from './_run.mjs';
import { G, setup, run } from './_checkpointslice.helper.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'rft-'));

test('every failed name is read while the run goes, also when the output is far longer than what is kept (AC1)', async () => {
  const code = "const big = 'x'.repeat(100) + '\\n'; for (const n of ['in a', 'in b', 'in c']) { console.log('✖ ' + n + ' (1ms)'); for (let i = 0; i < 1000; i++) process.stdout.write(big); } console.log('ℹ fail 3'); process.exitCode = 1;";
  const r = await runWithTimeout({ cmd: process.execPath, args: ['-e', code], shell: false, label: 'long' }, { cwd: tmp(), timeoutMs: 60000 });
  assert.ok(r.stdout.length <= 1 << 16); assert.doesNotMatch(r.stdout, /in a/);
  assert.deepEqual(r.failed, { names: ['in a', 'in b', 'in c'], reported: 3 });
});

test('the runner\'s own count of failures is read from node --test, dotnet test and vitest, and no name is dropped', () => {
  assert.equal(readFailures('not ok 1 - a\n# fail 1').reported, 1);
  assert.equal(readFailures('Failed!  - Failed:     2, Passed: 1\nFailed!  - Failed:     1, Passed: 4').reported, 3);
  assert.equal(readFailures('      Tests  2 failed | 5 passed (7)').reported, 2);
  assert.equal(readFailures('not ok 1 - a').reported, null);
  assert.equal(readFailures(Array.from({ length: 30 }, (_, i) => `not ok ${i + 1} - t${i}`).join('\n')).names.length, 30);
});

// what xunit.v3 4.0.0 printed for a real project run with `dotnet run`, shortened
const XUNIT = ({ errors = 0 } = {}) => ['xUnit.net v3 In-Process Runner v4.0.0+8bf043c053 (64-bit .NET 10.0.16)', '  Starting:    Shop',
  '\x1b[31m    Shop.Tests.Orders+Broken.In [FAIL]\x1b[0m', '      System.Exception : ctor', '      Stack Trace:', '        T.cs(8,0): at Shop.Tests.Orders.Broken..ctor()',
  '    a name with spaces [x] [FAIL]', '      boom', ...(errors ? ['    [Test Class Cleanup Failure (Shop.Tests.WithFix)] Xunit.Sdk.TestPipelineException'] : []),
  '    Shop.Tests.Orders.Sums(s: "a [b]", n: 2) [FAIL]', '      Expected: 1', '=== TEST EXECUTION SUMMARY ===',
  `\x1b[0m\x1b[37m   Shop  Total: 8, Errors: ${errors}, Failed: 3, Skipped: 0, Not Run: 0, Time: 65,690s`].join('\r\n');
test('xUnit v3\'s own runner: every failed test is read by name and counted; a clean-up that failed names no test, so everything is repeated (AC1, AC2, AC4)', () => {
  const read = readFailures(XUNIT());
  assert.deepEqual(read, { names: ['Shop.Tests.Orders+Broken.In', 'a name with spaces [x]', 'Shop.Tests.Orders.Sums(s: "a [b]", n: 2)'], reported: 3 });
  const d = tmp(); fs.writeFileSync(path.join(d, 'package.json'), JSON.stringify({ scripts: { validate: 'x', 'validate:failed': 'y' } }));
  assert.equal(repeatPlan(d, read).why, null);
  assert.match(repeatPlan(d, readFailures(XUNIT({ errors: 1 }))).why, /only 3 of the 4/);
  assert.equal(readFailures('   Shop  Total: 8, Errors: 0, Failed: 0, Skipped: 0, Not Run: 0, Time: 1.2s').reported, 0);
});

test('only the failed tests are repeated when the project has validate:failed and every name was read; else everything, saying why (AC2, AC4)', () => {
  const d = tmp(); const pkg = scripts => fs.writeFileSync(path.join(d, 'package.json'), JSON.stringify({ scripts }));
  pkg({ validate: 'x' }); assert.match(repeatPlan(d, { names: ['a'], reported: 1 }).why, /no validate:failed script/);
  pkg({ validate: 'x', 'validate:failed': 'y' });
  assert.equal(repeatPlan(d, { names: ['a'], reported: 1 }).why, null);
  assert.match(repeatPlan(d, { names: [], reported: 1 }).why, /names of the failed tests could not be read/);
  assert.match(repeatPlan(d, { names: ['a'], reported: 2 }).why, /only 1 of the 2/);
  assert.match(repeatPlan(d, { names: ['a'], reported: null }).why, /does not say how many/);
  assert.match(repeatPlan(d, { names: Array.from({ length: 400 }, (_, i) => `${'n'.repeat(100)}${i}`), reported: 400 }).why, /too many/);
});

// validate runs .git/v.cjs and validate:failed .git/f.cjs (outside the tree, so the code fingerprint does not move)
const project = (validate, failed) => {
  const { d, id } = setup(); const scripts = { validate: 'node .git/v.cjs', ...(failed ? { 'validate:failed': 'node .git/f.cjs' } : {}) };
  const mark = f => `require('fs').appendFileSync('.git/${f}', 'x');`;
  fs.writeFileSync(path.join(d, '.git', 'v.cjs'), mark('full') + validate); if (failed) fs.writeFileSync(path.join(d, '.git', 'f.cjs'), mark('some') + failed);
  fs.writeFileSync(path.join(d, 'package.json'), JSON.stringify({ name: 'x', scripts })); G(d, 'add', 'package.json'); G(d, 'commit', '-qm', 'chore: validate by a script\n\nSlice: upkeep');
  const count = f => (fs.existsSync(path.join(d, '.git', f)) ? fs.readFileSync(path.join(d, '.git', f), 'utf8').length : 0);
  return { d, id, count };
};
const red = (...names) => `${names.map((n, i) => `console.log(${JSON.stringify(`not ok ${i + 1} - ${n}`)});`).join('')} console.log('# fail ${names.length}'); process.exit(1);`;

test('one test fails and passes when repeated alone: the second run runs that one, and it is named as unstable (AC2, AC3)', () => {
  const { d, id, count } = project(red('sorts the list'), "require('fs').writeFileSync('.git/asked', process.env.BUDDY_FAILED_TESTS);");
  const r = run(d, id);
  assert.equal(count('full'), 1, 'the whole run happens once'); assert.equal(count('some'), 1);
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(d, '.git', 'asked'), 'utf8')), ['sorts the list']);
  assert.equal(r.evidence.validate_rerun.repeated, 'failed');
  assert.match(r.text, /validate passed on a rerun \(unstable: sorts the list\)/); assert.match(r.text, /NOTE: the repeat ran only the tests that failed/);
});

test('three tests that fail again are all named in the result; without validate:failed everything is repeated and it says so (AC1, AC4)', () => {
  const { d, id, count } = project(red('in a', 'in b', 'in c'));
  const r = run(d, id);
  assert.equal(count('full'), 2); assert.equal(r.evidence.checks.validate, 'failed');
  assert.deepEqual(r.evidence.validate_failed.names, ['in a', 'in b', 'in c']); assert.equal(r.evidence.validate_failed.repeated, 'all');
  assert.match(r.text, /NOTE: tests that failed: in a, in b, in c/); assert.match(r.text, /NOTE: the repeat ran everything: this project has no validate:failed script/);
});

// Buddy's own repeat (test/run-failed.mjs), tried on a copy of its scripts with two tiny test files.
test('Buddy\'s own validate:failed runs only the tests that failed, and fails when it finds none of them', () => {
  const root = tmp(); const dir = path.join(root, 'core', 'test'); fs.mkdirSync(dir, { recursive: true });
  for (const f of ['run-fast.mjs', 'run-failed.mjs', '_run.mjs', '_failed-reporter.mjs', '_start-again.mjs']) fs.copyFileSync(path.join(HERE, f), path.join(dir, f));
  const imports = "import test from 'node:test';\nimport fs from 'node:fs';\n";
  fs.writeFileSync(path.join(dir, 'a.test.mjs'), `${imports}test('fails once (a+b)', () => { if (!fs.existsSync('seen')) { fs.writeFileSync('seen', ''); throw new Error('once'); } });\ntest('its neighbour', () => fs.appendFileSync('neighbour', 'x'));\n`);
  fs.writeFileSync(path.join(dir, 'b.test.mjs'), `${imports}test('elsewhere', () => fs.appendFileSync('elsewhere', 'x'));\n`);
  const node = (script, wanted) => {
    const env = { ...process.env, ...(wanted ? { BUDDY_FAILED_TESTS: JSON.stringify(wanted) } : {}) }; delete env.NODE_TEST_CONTEXT;
    return spawnSync(process.execPath, [path.join(dir, script)], { cwd: root, env, encoding: 'utf8' });
  };
  const ran = f => fs.readFileSync(path.join(root, 'core', f), 'utf8').length;
  const first = node('run-fast.mjs'); assert.equal(first.status, 1, first.stdout + first.stderr);
  const none = node('run-failed.mjs', ['no such test']); assert.equal(none.status, 1); assert.match(none.stderr, /none of the tests/);
  const second = node('run-failed.mjs', ['fails once (a+b)']); assert.equal(second.status, 0, second.stdout + second.stderr);
  assert.match(second.stdout, /tests 1\b/); assert.equal(ran('neighbour'), 1); assert.equal(ran('elsewhere'), 1);
});

test('a test file the system refused to start is asked for again, alone; a test that failed is not, and still fails the run', async () => {
  const file = path.join(HERE, 'a.test.mjs'); const fail = (name, cause) => ({ type: 'test:fail', data: { name, file, details: { error: { cause } } } });
  const eperm = Object.assign(new Error('spawn EPERM'), { code: 'EPERM', syscall: 'spawn' }); const lines = [];
  for await (const l of reporter([fail(path.join('test', 'a.test.mjs'), eperm), fail('a test of its own', eperm), fail(path.join('test', 'a.test.mjs'), new Error('exit 1'))])) lines.push(JSON.parse(l));
  assert.deepEqual(lines.map(l => !!l.refused), [true, false, false], 'only a whole file that never started');
  const rounds = (...rs) => { const asked = []; return [startedAgain(['--x', 'all'], a => { asked.push(a); return rs[asked.length - 1]; }), asked]; };
  const refused = { ok: false, name: 'a', file, refused: true }; const good = { ok: true, name: 'b', file }; const bad = { ok: false, name: 'c', file };
  const [ok, asked] = rounds({ status: 1, tests: [refused, good] }, { status: 0, tests: [good] });
  assert.equal(ok.status, 0); assert.deepEqual(asked, [['--x', 'all'], ['--x', path.join('test', 'a.test.mjs')]]);
  assert.equal(rounds({ status: 1, tests: [refused, bad] }, { status: 0, tests: [good] })[0].status, 1);
  assert.equal(rounds({ status: 1, tests: [refused] }, { status: 1, tests: [bad] })[0].status, 1);
  const [never, tries] = rounds(...Array(4).fill({ status: 1, tests: [refused] })); assert.equal(never.status, 1); assert.equal(tries.length, 4);
  assert.equal(rounds({ status: 1, tests: [bad] })[1].length, 1);
});

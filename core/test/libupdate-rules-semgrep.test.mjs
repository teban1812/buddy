import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { run, g, put } from './_init.helper.mjs';
import { WHO, publish, born, read, rulesLibrary, NEXT } from './_libupdate.helper.mjs';

// update-from-library: the baseline an update records, tried with Semgrep itself.

// without the version check, which asks the network and on a machine whose proxy blocks it takes near two minutes; the test's own scans skip it too
const semgrep = spawnSync('semgrep', ['--version', '--disable-version-check'], { encoding: 'utf8' }).status === 0;
test('AC4: with the baseline, Semgrep passes on the older code that breaks the new rule and fails on new code that breaks it', { skip: !semgrep && 'semgrep is not installed' }, () => {
  const lib = rulesLibrary(); const d = born(lib); publish(lib, NEXT, 'v1.1.0');
  assert.equal(run(['library', 'update', '--apply', '--by', 'owner'], d, { env: WHO }).status, 0);
  const scan = () => spawnSync('semgrep', ['scan', '--config', '.semgrep', '--error', '--metrics', 'off', '--disable-version-check', '--baseline-commit', read(d, '.semgrep-baseline').split('\n')[0], '.'], { cwd: d, encoding: 'utf8' });
  const old = scan(); assert.equal(old.status, 0, old.stdout + old.stderr);
  put(d, { 'src/new.js': 'eval(more);\n' }); g(d, 'add src/new.js');
  const fresh = scan(); assert.equal(fresh.status, 1, fresh.stdout + fresh.stderr); assert.match(fresh.stdout, /new\.js/); assert.doesNotMatch(fresh.stdout, /old\.js/);
});

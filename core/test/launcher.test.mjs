import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

// The launcher (bin/buddy.mjs) runs a command's script in its own process: a second Node is a program started for nothing, and on a machine that
// limits how many start (shorten-own-test-run) that is time. Every project uses it, so what a command does through it must not change.
const BIN = fileURLToPath(new URL('../bin/', import.meta.url));
const tmp = () => fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'launch-')));   // macOS's temporary folder is a link, which breaks a path relative to it
const run = (args, { cwd = tmp(), input, env, buddy = path.join(BIN, 'buddy.mjs') } = {}) =>
  spawnSync(process.execPath, [buddy, ...args], { encoding: 'utf8', cwd, input, maxBuffer: 1 << 26, env: { ...process.env, ...env } });

test('a command runs in the launcher\'s process, seeing the arguments and its own path as when it ran by itself', () => {
  const d = tmp(); const log = path.join(d, 'nodes.jsonl'); const spy = path.join(d, 'spy.cjs');
  // written by every Node process that starts, when it ends: what it saw as its arguments
  fs.writeFileSync(spy, `process.on('exit', () => require('fs').appendFileSync(${JSON.stringify(log)}, JSON.stringify(process.argv) + '\\n'));\n`);
  const r = run(['plain', 'a short text'], { cwd: d, env: { NODE_OPTIONS: `--require "${spy.split(path.sep).join('/')}"` } });
  assert.equal(r.status, 0, r.stderr);
  const seen = fs.readFileSync(log, 'utf8').trim().split('\n').map(JSON.parse);
  assert.equal(seen.length, 1, 'one Node process, not two');
  assert.deepEqual(seen[0].slice(1), [path.join(BIN, 'plain.mjs'), 'a short text']);
});

test('through the launcher a command reads its standard input and ends with its own exit code, run from another folder', () => {
  const d = tmp(); const buddy = path.relative(d, path.join(BIN, 'buddy.mjs'));
  const read = run(['plain', '-', '--json'], { cwd: d, buddy, input: 'The checkpoint passed on the slice\n' });
  assert.equal(read.status, 0, read.stderr); assert.match(read.stdout, /checkpoint/);
  const usage = run(['scan'], { cwd: d, buddy }); assert.equal(usage.status, 2); assert.match(usage.stderr, /usage: scan\.mjs/);
  const refused = run(['decide', '--title', 't'], { cwd: d, buddy }); assert.equal(refused.status, 1, refused.stdout); assert.match(refused.stderr, /error: |missing /);

});

test('a large output through a pipe arrives whole when the command ends by process.exit', () => {
  const d = tmp(); const n = 400;
  for (let i = 0; i < n; i++) fs.writeFileSync(path.join(d, `bad-${i}.md`), `---\nschema: buddy/slice@1\nid: Bad_${i}\n---\n`);
  const r = run(['verify', d, '--json']); assert.equal(r.status, 1, r.stderr);
  assert.ok(r.stdout.length > 70_000, `only ${r.stdout.length} characters`);
  assert.ok(JSON.parse(r.stdout).problems.length >= n);
});

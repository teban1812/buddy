import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { tmp, run, g, put, project } from './_init.helper.mjs';

// check-library-at-session-start: the SessionStart hook asks the library fresh at each session and tells the owner in one line; local libraries only, never the network.
const CORE = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const HOOK = path.join(CORE, 'bin', 'sessionhook.mjs');
const WHO = { GIT_AUTHOR_NAME: 'Owner', GIT_AUTHOR_EMAIL: 'o@o', GIT_COMMITTER_NAME: 'Owner', GIT_COMMITTER_EMAIL: 'o@o' };
const V1 = {
  'library.json': JSON.stringify({ name: 'Acme', contract: 2, default_profile: 'x', profiles: { x: 'one line' } }),
  'standards/general/standards.md': '---\nlifecycle: evergreen\n---\n# General standards\nRule A.\n',
  'templates/x/README.md': '# BuddyApp\n',
  'templates/x/package.json': JSON.stringify({ name: 'buddy-app', private: true, scripts: { validate: 'node -e 0' } }) + '\n',
};
const publish = (lib, files, tag) => { put(lib, files); g(lib, 'add -A'); g(lib, `commit -q -m ${tag}`); g(lib, `tag ${tag}`); };
function born() {
  const lib = fs.mkdtempSync(path.join(tmp(), 'lib-')); g(lib, 'init -q'); publish(lib, V1, 'v1.0.0');
  const d = project('shop'); const a = path.join(tmp(), 'a.json'); fs.writeFileSync(a, '{}');
  const r = run(['init', '--library', lib, '--version', 'v1.0.0', '--profile', 'x', '--host', 'none', '--answers', a], d, { env: WHO }); assert.equal(r.status, 0, r.stderr + r.stdout);
  return { lib, d };
}
const start = (d, ev = {}) => spawnSync('node', [HOOK], { input: JSON.stringify({ cwd: d, hook_event_name: 'SessionStart', source: 'startup', ...ev }), encoding: 'utf8' });
const NEW = { 'standards/general/standards.md': '---\nlifecycle: evergreen\n---\n# General standards\nRule A.\nRule B.\n' };

test('AC1: a newer version of the library is told in one line, asked fresh at every session (not the once-a-day answer), offering to show what changes', () => {
  const { lib, d } = born();
  const quiet = start(d); assert.equal(quiet.status, 0); assert.equal(quiet.stdout, '', 'at the latest version: nothing to say');
  publish(lib, NEW, 'v1.1.0');
  const r = start(d); assert.equal(r.status, 0); assert.equal(r.stderr, '');
  assert.equal(r.stdout.trim().split('\n').length, 1); assert.match(r.stdout, /newer version, v1\.1\.0; this project follows v1\.0\.0/); assert.match(r.stdout, /buddy library update/);
  publish(lib, { 'standards/general/design.md': '---\nlifecycle: evergreen\n---\n# D\nx\n' }, 'v1.2.0');
  assert.match(start(d).stdout, /v1\.2\.0/, 'the same day: asked again, not read from the cache');
  assert.equal(start(d, { source: 'compact' }).stdout, '', 'a compaction is not a new session');
});

test('AC2: when the library cannot be read it says so once, exits 0 with nothing on stderr, and the next session tries again', () => {
  const { lib, d } = born(); const gone = path.join(tmp(), 'moved-away'); fs.renameSync(lib, gone);
  const r = start(d); assert.equal(r.status, 0); assert.equal(r.stderr, '');
  assert.equal(r.stdout.trim().split('\n').length, 1); assert.match(r.stdout, /could not check/);
  fs.renameSync(gone, lib); publish(lib, NEW, 'v1.1.0');
  assert.match(start(d).stdout, /v1\.1\.0/, 'the next session tries again');
});

test('AC4: a project whose owner decided to stay is not told again', () => {
  const { lib, d } = born(); publish(lib, NEW, 'v1.1.0');
  assert.match(start(d).stdout, /v1\.1\.0/);
  const s = run(['library', 'update', '--stay', '--by', 'owner'], d, { env: WHO }); assert.equal(s.status, 0, s.stderr);
  assert.equal(start(d).stdout, '');
  publish(lib, { 'standards/general/design.md': '---\nlifecycle: evergreen\n---\n# D\nx\n' }, 'v1.2.0');
  assert.match(start(d).stdout, /v1\.2\.0/, 'a later version is news again');
});

test('quiet and exit 0 in a folder without a library pin, with no input, and with bad input', () => {
  const plain = fs.mkdtempSync(path.join(os.tmpdir(), 'plain-'));
  assert.deepEqual([start(plain).status, start(plain).stdout, start(plain).stderr], [0, '', '']);
  const bad = spawnSync('node', [HOOK], { input: 'not json', encoding: 'utf8', cwd: plain }); assert.deepEqual([bad.status, bad.stdout, bad.stderr], [0, '', '']);
});

test('AC3: the plugin declares the SessionStart hook in the file both Claude Code and Antigravity read', () => {
  const j = JSON.parse(fs.readFileSync(path.join(CORE, 'hooks', 'hooks.json'), 'utf8'));
  const h = j.hooks.SessionStart?.[0]?.hooks?.[0];
  assert.equal(h?.type, 'command'); assert.match(h.command, /bin\/sessionhook\.mjs/); assert.ok(h.timeout > 20 && h.timeout <= 30, 'longer than the 20 seconds the hook gives a slow library, and still bounded');
  assert.ok(j.hooks.PreToolUse, 'the commit check stays');
});

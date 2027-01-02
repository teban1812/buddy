import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { BUDDY, HOME, tmp, g, put } from './_init.helper.mjs';
import { startCheck, underWay, work, ASK_MS, LIMIT_MS } from '../src/versioncheck.mjs';
import { libraryNews, buddyVersions, libraryFollowed, newestTag } from '../src/libupdate.mjs';
import { libraryNewsText } from '../src/digest.mjs';

// keep-board-from-waiting: the version checks run in a process of their own. A slow library is imitated by a server of this machine that takes the call and
// answers only when the test cuts it; nothing here depends on the machine's speed (the waits only have a generous ceiling) or reaches the internet.
const born = library => {
  const d = tmp(); g(d, 'init -q');
  put(d, { 'docs/buddy/backlog/.keep': '', 'docs/standards/ORIGIN.md': `# Origin\n\n- Library: \`${library}\`\n- Version requested: \`v1.0.0\`\n` });
  g(d, 'add docs'); g(d, 'commit -q -m born');
  return d;
};
// Buddy's own answer is kept fresh, so only the library is asked unless a test says otherwise.
const seedBuddy = d => put(d, { '.buddy/buddy-check.json': JSON.stringify({ checked: new Date().toISOString(), latest: 'v0.0.1' }) });
const ENV = { ...process.env, HOME, USERPROFILE: HOME, GIT_ALLOW_PROTOCOL: 'file:git' };   // never https: no internet
const board = (d, ...a) => new Promise((ok, ko) => {
  const c = spawn(process.execPath, [BUDDY, 'board', '--json', ...a], { cwd: d, env: ENV }); let out = '', err = '';
  c.stdout.on('data', x => { out += x; }); c.stderr.on('data', x => { err += x; });
  c.on('close', code => (code === 0 ? ok(JSON.parse(out)) : ko(new Error(err))));   // 'close': its output ended too, so the check holds none of it
});
const until = async what => { for (let i = 0; i < 1200; i++) { if (what()) return; await new Promise(r => setTimeout(r, 100)); } assert.fail('it never happened'); };
const kept = d => { try { return JSON.parse(fs.readFileSync(path.join(d, '.buddy', 'library-check.json'), 'utf8')); } catch { return null; } };
const lock = d => path.join(d, '.buddy', 'library-check.lock');
async function slowLibrary(t) {
  const calls = []; const server = net.createServer(s => { s.on('error', () => {}); calls.push(s); });
  await new Promise(ok => server.listen(0, '127.0.0.1', ok));
  const cut = () => calls.forEach(s => s.destroy());
  t.after(() => { cut(); server.close(); });
  return { url: `git://127.0.0.1:${server.address().port}/lib`, calls, cut };
}

test('AC1, AC2: with a library that does not answer the board answers at once; it is asked once however many boards look, and the answer is kept after they ended', async t => {
  const slow = await slowLibrary(t); const d = born(slow.url); seedBuddy(d);
  const b = await board(d);
  assert.equal(b.follows.checking, true); assert.equal(b.follows.newer, null); assert.equal(b.follows.checked, null); assert.equal(b.library, null);
  assert.equal(kept(d), null, 'the board ended before any answer');
  await until(() => slow.calls.length === 1);
  const was = fs.readFileSync(lock(d), 'utf8');
  assert.equal((await board(d)).follows.checking, true); assert.equal((await board(d, '--check')).follows.checking, true);
  assert.equal(fs.readFileSync(lock(d), 'utf8'), was, 'the same check: none was started over it');
  slow.cut(); await until(() => !fs.existsSync(lock(d)));
  assert.equal(slow.calls.length, 1, 'the library was asked once');
  assert.equal(kept(d).failed, true, 'its answer is kept, though every board that looked had ended');
});

test('AC1, AC4: the newer version appears by itself in a later board; --check says it is looking and the next board says when it looked', async () => {
  const lib = tmp(); g(lib, 'init -q');
  put(lib, { 'library.json': JSON.stringify({ name: 'Acme', contract: 2, profiles: { x: 'one line' } }), 'standards/general/standards.md': '---\nlifecycle: evergreen\n---\n# Standards\nRule A.\n' });
  g(lib, 'add -A'); g(lib, 'commit -q -m v1'); g(lib, 'tag v1.0.0');
  const d = born(lib); seedBuddy(d);
  assert.equal((await board(d)).follows.newer, null);
  await until(() => !underWay(d, 'library'));
  put(lib, { 'standards/general/standards.md': '---\nlifecycle: evergreen\n---\n# Standards\nRule A.\nRule B.\n' }); g(lib, 'commit -q -am v2'); g(lib, 'tag v1.1.0');
  assert.equal((await board(d)).follows.checking, undefined, 'the answer of the day: not asked again');
  const now = '2027-01-01T10:00:00Z';   // another day
  assert.equal((await board(d, '--now', now, '--check')).follows.checking, true);
  await until(() => !underWay(d, 'library'));
  const later = await board(d, '--now', now);
  assert.equal(later.follows.newer, 'v1.1.0'); assert.equal(later.follows.checked, now); assert.equal(later.follows.checking, undefined); assert.equal(later.library.changes.length, 1);
});

// A library with v1.0.0 and a newer v1.1.0, and a project that follows the first; `url` says where the project finds it.
function published(url = lib => lib) {
  const lib = tmp(); g(lib, 'init -q');
  put(lib, { 'library.json': JSON.stringify({ name: 'Acme', contract: 2, profiles: { x: 'one line' } }), 'standards/general/standards.md': '---\nlifecycle: evergreen\n---\n# Standards\nRule A.\n' });
  g(lib, 'add -A'); g(lib, 'commit -q -m v1'); g(lib, 'tag v1.0.0');
  put(lib, { 'standards/general/standards.md': '---\nlifecycle: evergreen\n---\n# Standards\nRule A.\nRule B.\n' }); g(lib, 'commit -q -am v2'); g(lib, 'tag v1.1.0');
  return { lib, d: born(url(lib)) };
}
// A host that takes `seconds` to answer, without anyone waiting: held to less than that (newestTag's own 20 s when no limit is passed) it is cut.
const takes = (seconds, limits) => (pin, ms = 20_000) => {
  limits.push(ms);
  if (ms < seconds * 1000) throw Object.assign(new Error('timed out'), { git: `timed out after ${ms / 1000} seconds`, slow: true });
  return pin.local ? newestTag(pin, ms) : 'v9.0.0';
};
const read = d => libraryFollowed(d, libraryNews(d, '2027-01-01T10:00:30Z', undefined, false, () => {}));

test('AC1: with a library that takes 60 s to answer, the background check waits for it and the newer version appears in a later board', () => {
  const { d } = published(); const limits = [];
  work('library', d, '2027-01-01T10:00:00Z', { newest: takes(60, limits) });
  assert.deepEqual(limits, [ASK_MS]); assert.equal(read(d).newer, 'v1.1.0'); assert.equal(read(d).failed, false);
  work('buddy', d, '2027-01-01T10:00:00Z', { newest: takes(60, limits) });   // Buddy's published versions get the same time
  assert.deepEqual(limits, [ASK_MS, ASK_MS]); assert.equal(buddyVersions(d, '0.9.0', '2027-01-01T10:00:30Z', undefined, false, () => {}).latest, '9.0.0');
});

test('AC2: work("buddy") caches both latest and panelLatest in .buddy/buddy-check.json and exposes panel_latest in board --json', async () => {
  const d = born('https://example.com/x/lib');
  work('buddy', d, '2027-01-02T10:00:00Z', { newest: () => ({ latest: 'v0.9.6', panelLatest: 'v0.5.4' }) });
  const cache = JSON.parse(fs.readFileSync(path.join(d, '.buddy', 'buddy-check.json'), 'utf8'));
  assert.equal(cache.latest, 'v0.9.6'); assert.equal(cache.panelLatest, 'v0.5.4');
  const b = await board(d, '--now', '2027-01-02T10:00:30Z');
  assert.equal(b.version.latest, '0.9.6'); assert.equal(b.version.panel_latest, '0.5.4');
});

test('AC4: asked by the button while the library takes 30 s, the later reading says when it was checked, not that it could not', () => {
  const { d } = published(); const now = '2027-01-01T10:00:00Z';
  work('library', d, now, { newest: takes(30, []) });
  assert.equal(read(d).checked, now); assert.equal(read(d).failed, false);
});

test('AC1: the limit the check is given is the one git is held to: an answer that arrives late is kept within it, and cut past it', async t => {
  let repo; const open = new Set(), ups = new Set();
  // the library served over git's own protocol, its every answer held back
  const server = net.createServer(s => {
    open.add(s); s.on('error', () => {});
    s.once('data', first => setTimeout(() => {
      if (s.destroyed || s.readableEnded) return;   // the caller gave up waiting
      const up = spawn('git', ['upload-pack', repo], { stdio: ['pipe', 'pipe', 'ignore'] });
      ups.add(up); s.on('close', () => up.kill());
      up.stdin.on('error', () => {}); up.stdin.write(first.subarray(parseInt(first.subarray(0, 4).toString(), 16))); s.pipe(up.stdin); up.stdout.pipe(s);
    }, 3000));
  });
  await new Promise(ok => server.listen(0, '127.0.0.1', ok));
  t.after(() => { open.forEach(s => s.destroy()); ups.forEach(u => u.kill()); server.close(); });
  const made = published(() => `git://127.0.0.1:${server.address().port}/lib`); repo = made.lib; const { d } = made;
  const check = askMs => new Promise((ok, ko) => {   // a process of its own, as the check's is: git is waited for without yielding
    const code = `import { work } from ${JSON.stringify(new URL('../src/versioncheck.mjs', import.meta.url).href)}; work('library', ${JSON.stringify(d)}, '2027-01-01T10:00:00Z'${askMs ? `, { askMs: ${askMs} }` : ''});`;
    const c = spawn(process.execPath, ['--input-type=module', '-e', code], { env: ENV }); let err = '';
    c.stderr.on('data', x => { err += x; }); c.on('close', s => (s === 0 ? ok() : ko(new Error(err))));
  });
  await check(500);
  assert.equal(read(d).failed, true); assert.equal(read(d).newer, null);
  await check();
  assert.equal(read(d).failed, false); assert.equal(read(d).newer, 'v1.1.0');
});

test('AC3: a check that got no answer keeps what was known, and it is asked again within an hour', async t => {
  const slow = await slowLibrary(t); const d = born(slow.url); seedBuddy(d);
  const old = '2026-11-20T10:00:00Z';
  put(d, { '.buddy/library-check.json': JSON.stringify({ checked: old, library: slow.url, pinned: 'v1.0.0', latest: 'v1.1.0', changes: [] }) });
  assert.equal((await board(d)).follows.newer, 'v1.1.0');
  await until(() => slow.calls.length === 1); slow.cut(); await until(() => !fs.existsSync(lock(d)));
  const b = await board(d);
  assert.equal(b.follows.newer, 'v1.1.0'); assert.equal(b.follows.failed, true); assert.equal(b.follows.checking, undefined, 'not asked again within the hour');
  const later = new Date(Date.parse(kept(d).checked) + 61 * 60_000).toISOString().slice(0, 19) + 'Z';
  assert.equal((await board(d, '--now', later)).follows.checking, true, 'asked again after it');
  slow.cut();
});

test('AC3: a library that refuses, or a failed try for Buddy\'s versions, never turns into nothing newer', () => {
  const d = born('https://example.com/x/lib'); const at = h => `2026-11-26T${h}:00:00Z`; const fail = said => () => { throw Object.assign(new Error(said), { git: said }); };
  put(d, { '.buddy/library-check.json': JSON.stringify({ checked: at('08'), library: 'https://example.com/x/lib', pinned: 'v1.0.0', latest: 'v1.1.0', changes: [] }) });
  const n = libraryNews(d, at(10), fail('Authentication failed'), true);
  assert.equal(n.unreadable, 'credentials'); assert.equal(n.latest, 'v1.1.0'); assert.equal(libraryFollowed(d, n).newer, 'v1.1.0');
  assert.match(libraryNewsText(n), /asks for credentials[\s\S]*asks again in an hour[\s\S]*new version: v1\.1\.0/);
  assert.equal(libraryNews(d, at(11), () => 'v1.0.0'), null, 'an hour later it is asked again');
  buddyVersions(d, '0.9.0', at(10), () => 'v0.9.1');
  const later = '2026-11-28T10:00:00Z';
  assert.equal(buddyVersions(d, '0.9.0', later, fail('could not resolve host')).latest, '0.9.1', 'a day later, no answer: what was known stays');
  assert.equal(buddyVersions(d, '0.9.0', '2026-11-28T11:30:00Z', () => 'v0.9.2').latest, '0.9.2', 'and it is asked again within the hour');
});

test('AC2: a check that was killed or never started does not block the later ones; one that is under way does', () => {
  const d = born('https://example.com/x/lib'); const runs = []; const launch = a => runs.push(a); const start = () => startCheck(d, 'library', '2026-11-26T10:00:00Z', launch);
  assert.equal(underWay(d, 'library'), false);
  assert.equal(start(), true); assert.equal(start(), true); assert.equal(runs.length, 1, 'one at a time');
  assert.equal(underWay(d, 'library'), true); assert.equal(underWay(d, 'buddy'), false, 'each kind has its own');
  const age = ms => { const t = new Date(Date.now() - ms); fs.utimesSync(lock(d), t, t); };
  age(2 * 60_000); assert.equal(underWay(d, 'library'), false, 'no process ever took it'); start(); assert.equal(runs.length, 2);
  fs.writeFileSync(lock(d), JSON.stringify({ token: 'x', pid: 2 ** 22 + 12345 })); assert.equal(underWay(d, 'library'), false, 'its process is gone'); start(); assert.equal(runs.length, 3);
  fs.writeFileSync(lock(d), JSON.stringify({ token: 'x', pid: process.pid })); assert.equal(underWay(d, 'library'), true);
  age(LIMIT_MS + 1000); assert.equal(underWay(d, 'library'), false, 'too old, whatever holds that number now'); start(); assert.equal(runs.length, 4);
  fs.rmSync(lock(d));
  assert.equal(startCheck(d, 'library', 'now', () => { throw new Error('cannot start'); }), false); assert.equal(fs.existsSync(lock(d)), false);
});

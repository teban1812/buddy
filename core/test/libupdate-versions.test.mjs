import test from 'node:test';
import assert from 'node:assert/strict';
import net from 'node:net';
import path from 'node:path';
import { tmp, run, g, put } from './_init.helper.mjs';
import { readPin, newestTag, newestTags, unreadable, libraryNews, buddyNews, buddyVersions, buddyBehind, installedBuddy, libraryFollowed } from '../src/libupdate.mjs';
import { buddyNewsText } from '../src/digest.mjs';
import { V2, library, publish, born, done, checked } from './_libupdate.helper.mjs';

// update-from-library: the versions of Buddy and of the library as the digest and the panels know them.

test('AC4 (stop-delivering-a-change-whose-check-saw): behind the latest published Buddy says so in one line; up to date or without internet it is silent; asked once a day', () => {
  const d = tmp(); g(d, 'init', '-q'); let asked = 0; const newest = v => () => { asked++; if (v instanceof Error) throw v; return v; };
  const n = buddyNews(d, '0.8.1', '2026-12-19T10:00:00Z', newest('v0.9.0')); assert.deepEqual(n, { running: '0.8.1', latest: '0.9.0' });
  assert.equal(buddyNewsText(n), '\nYou run Buddy 0.8.1; the latest is 0.9.0: you are behind (update the Buddy plugin, then start a new session: an open one keeps 0.8.1)');
  assert.deepEqual(buddyNews(d, '0.8.1', '2026-12-19T20:00:00Z', newest('v1.0.0')), n); assert.equal(asked, 1, 'not asked again the same day');
  assert.equal(buddyNews(d, '0.9.0', '2026-12-19T20:00:00Z', newest('v1.0.0')), null, 'the latest version: no line'); assert.equal(buddyNewsText(null), '');
  const e = tmp(); g(e, 'init', '-q'); assert.equal(buddyNews(e, '0.8.1', '2026-12-19T10:00:00Z', newest(new Error('offline'))), null, 'no internet: silent');
});

test('a session open since before the update is told that the new Buddy is installed and a new session is what is missing, not to update again', () => {
  const v = (running, latest) => ({ running, latest, newer: latest === '0.9.9' || latest === '0.9.10' });
  assert.deepEqual(buddyBehind(v('0.9.8', '0.9.9'), '0.9.9'), { running: '0.9.8', installed: '0.9.9' });
  assert.equal(buddyNewsText(buddyBehind(v('0.9.8', '0.9.9'), '0.9.9')), '\nBuddy 0.9.9 is already installed, but this conversation still runs 0.9.8: start a new session to use it');
  assert.deepEqual(buddyBehind(v('0.9.8', null), '0.9.9'), { running: '0.9.8', installed: '0.9.9' }, 'also when the latest was never read');
  assert.deepEqual(buddyBehind(v('0.9.8', '0.9.10'), '0.9.9'), { running: '0.9.8', latest: '0.9.10' }, 'an even newer one: update first');
  assert.deepEqual(buddyBehind(v('0.9.8', '0.9.9'), '0.9.8'), { running: '0.9.8', latest: '0.9.9' }, 'not installed yet');
  assert.equal(buddyBehind({ running: '0.9.9', latest: '0.9.9', newer: false }, '0.9.9'), null);
  const base = tmp(), mine = path.join(base, 'mine'), root = path.join(base, 'plugins', 'cache', 'cat', 'buddy', '0.9.8');
  put(base, { 'mine/sub/x': '', 'other/x': '', 'plugins/installed_plugins.json': JSON.stringify({ plugins: { 'buddy@cat': [{ scope: 'user', version: '0.9.7' }, { scope: 'local', projectPath: mine, version: '0.9.9' }] } }) });
  assert.equal(installedBuddy(mine, root), '0.9.9'); assert.equal(installedBuddy(path.join(mine, 'sub'), root), '0.9.9', 'a folder of the project');
  assert.equal(installedBuddy(path.join(base, 'other'), root), '0.9.7', 'another project has its own');
  assert.equal(installedBuddy(mine, path.join(base, 'core')), null, 'not run from the plugin cache');
  assert.equal(installedBuddy(mine, path.join(base, 'plugins', 'cache', 'another', 'buddy', '0.9.8')), null, 'the record does not say');
});
test('the panels\' button asks for a newer Buddy now, whatever the day\'s answer; a failed try says so and keeps what was known', () => {
  const d = tmp(); g(d, 'init', '-q'); const at = h => `2026-12-19T${h}:00:00Z`; const off = () => { throw new Error('offline'); };
  assert.deepEqual(buddyVersions(d, '0.9.0', at(10), () => 'v0.9.0'), { running: '0.9.0', latest: '0.9.0', newer: false, panel_latest: null, checked: at(10), failed: false });
  assert.equal(buddyVersions(d, '0.9.0', at(11), () => 'v0.9.1').newer, false, 'the day\'s answer');
  assert.deepEqual(buddyVersions(d, '0.9.0', at(12), () => 'v0.9.1', true), { running: '0.9.0', latest: '0.9.1', newer: true, panel_latest: null, checked: at(12), failed: false });
  assert.deepEqual(buddyVersions(d, '0.9.0', at(13), off, true), { running: '0.9.0', latest: '0.9.1', newer: true, panel_latest: null, checked: at(13), failed: true });
  assert.deepEqual(buddyNews(d, '0.9.0', at(14), off), { running: '0.9.0', latest: '0.9.1' }, 'the digest reads the same answer');
  const e = tmp(); g(e, 'init', '-q'); assert.deepEqual(buddyVersions(e, '0.9.0', at(10), off, true), { running: '0.9.0', latest: null, newer: false, panel_latest: null, checked: at(10), failed: true });
});
test('newestTags reads both vX.Y.Z and panel-vX.Y.Z tags in one call, and buddyVersions caches panelLatest and exposes panel_latest', () => {
  const repo = tmp(); g(repo, 'init -q'); put(repo, { a: '1' }); g(repo, 'add a'); g(repo, 'commit -q -m init');
  for (const tag of ['v0.9.5', 'v0.9.6', 'panel-v0.5.3', 'panel-v0.5.4', 'panel-v0.5.5-rc.1', 'other-v9.9.9', 'panel-1.0.0']) g(repo, `tag ${tag}`);
  assert.deepEqual(newestTags({ library: repo, local: true }), { latest: 'v0.9.6', panelLatest: 'v0.5.4' });
  const d = tmp(); g(d, 'init', '-q'); const at = h => `2027-01-02T${h}:00:00Z`; const off = () => { throw new Error('offline'); };
  assert.deepEqual(buddyVersions(d, '0.9.6', at(10), () => ({ latest: 'v0.9.6', panelLatest: 'v0.5.4' })), { running: '0.9.6', latest: '0.9.6', newer: false, panel_latest: '0.5.4', checked: at(10), failed: false });
  assert.equal(buddyVersions(d, '0.9.6', at(11), () => ({ latest: 'v0.9.7', panelLatest: 'v0.5.5' })).panel_latest, '0.5.4', 'cached for the day');
  assert.deepEqual(buddyVersions(d, '0.9.6', at(12), off, true), { running: '0.9.6', latest: '0.9.6', newer: false, panel_latest: '0.5.4', checked: at(12), failed: true }, 'a failed try keeps panel_latest');
  assert.deepEqual(buddyVersions(d, '0.9.6', at(13), () => ({ latest: 'v0.9.6', panelLatest: null }), true), { running: '0.9.6', latest: '0.9.6', newer: false, panel_latest: null, checked: at(13), failed: false }, 'no panel tag published');
});
test('the library the project follows is told by name and version, with a newer one only when it is known', () => {
  const d = tmp(); assert.equal(libraryFollowed(d, null), null, 'no library');
  put(d, { 'docs/standards/ORIGIN.md': '# Origin\n\n- Library: `https://example.com/x/our-library.git`\n- Version requested: latest: `v1.0.0`\n' });
  assert.equal(libraryFollowed(d, null)?.version ?? null, readPin(d).version);
  put(d, { 'docs/standards/ORIGIN.md': '# Origin\n\n- Library: `https://example.com/x/our-library.git`\n- Version requested: `v1.0.0`\n' });
  assert.deepEqual(libraryFollowed(d, null), { name: 'our-library', version: 'v1.0.0', newer: null, checked: null, failed: false });
  assert.equal(libraryFollowed(d, { latest: 'v1.1.0' }).newer, 'v1.1.0'); assert.equal(libraryFollowed(d, { unreadable: 'credentials' }).newer, null);
});
test('a library that does not answer in time is told apart, and keeps what was known: asked again in an hour, not taken as nothing new for a day', async t => {
  const mute = net.createServer(); await new Promise(ok => mute.listen(0, '127.0.0.1', ok)); t.after(() => mute.close());   // a server that takes the call and never answers
  const lib = library(); const d = born(lib); publish(lib, V2, 'v1.1.0');
  const late = () => newestTag({ library: `git://127.0.0.1:${mute.address().port}/lib`, local: false }, 300);
  assert.throws(late, e => e.slow === true && unreadable(e.git) === null);
  const real = () => newestTag({ library: lib, local: true });
  assert.equal(libraryNews(d, '2026-11-26T10:00:00Z', late), null, 'nothing known yet: silent');
  assert.equal(libraryNews(d, '2026-11-26T10:30:00Z', real), null, 'within the hour: not asked again');
  assert.equal(libraryNews(d, '2026-11-26T11:30:00Z', real).latest, 'v1.1.0', 'after it: asked again, the same day');
  assert.equal(libraryNews(d, '2026-11-27T12:00:00Z', late).latest, 'v1.1.0', 'too slow the next day: what was known stays');
});
test('the panels\' button asks the library now, whatever the day\'s answer; a failed try says so and keeps what was known', () => {
  const lib = library(); const d = born(lib); const at = h => `2026-11-26T${h}:00:00Z`; const real = () => newestTag({ library: lib, local: true });
  const off = said => () => { throw Object.assign(new Error(said), { git: said }); };
  const seen = news => { const { newer, checked, failed } = libraryFollowed(d, news); return { newer, checked, failed }; };
  assert.equal(libraryNews(d, at(10), real), null); publish(lib, V2, 'v1.1.0');
  assert.equal(libraryNews(d, at(11), real), null, 'the day\'s answer');
  const n = libraryNews(d, at(12), real, true); assert.equal(n.latest, 'v1.1.0'); assert.ok(n.changes.length); assert.deepEqual(seen(n), { newer: 'v1.1.0', checked: at(12), failed: false });
  assert.deepEqual(libraryNews(d, at(13), real, true), n, 'asked again with the same version: the same changes');
  const o = libraryNews(d, at(14), off('could not resolve host'), true); assert.deepEqual(o, n); assert.deepEqual(seen(o), { newer: 'v1.1.0', checked: at(14), failed: true });
  assert.equal(seen(libraryNews(d, at(15), off('Authentication failed'), true)).failed, true);
});
test('board --check has the library asked now; without it, the day\'s answer is kept', async () => {
  const lib = library(); const d = born(lib); const now = new Date().toISOString().slice(0, 19) + 'Z';
  put(d, { '.buddy/buddy-check.json': JSON.stringify({ checked: now, latest: 'v0.0.1' }) });
  const follows = (...a) => { const r = run(['board', '--json', ...a], d, { env: { GIT_ALLOW_PROTOCOL: 'file' } }); assert.equal(r.status, 0, r.stderr); return JSON.parse(r.stdout).follows; };   // no network: Buddy's own check fails at once
  assert.equal(follows().newer, null); await done(d); publish(lib, V2, 'v1.1.0'); assert.equal(follows().newer, null);
  follows('--check'); await done(d);
  assert.equal(follows().newer, 'v1.1.0');
});

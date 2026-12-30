import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { tmp, run, g, project } from './_init.helper.mjs';
import { readPin, libraryNews, libraryDifference } from '../src/libupdate.mjs';
import { libraryNewsText, azureOther } from '../src/digest.mjs';
import { V2, library, publish, born, read, checked, NOW, LATER } from './_libupdate.helper.mjs';

// update-from-library: a project told when its library publishes a new version. Moving to it is in the files libupdate-apply, -stay and -rules.

// say-when-library-unreadable: why the library could not be read is kept in the daily check and said in one line, unless there is no internet.
// git's own words are stubbed (never a real address that needs credentials).
const failing = said => () => { throw Object.assign(new Error(`could not read the versions of the library: ${said}`), { git: said }); };
const AZURE = "fatal: could not read Username for 'https://dev.azure.com': terminal prompts disabled";
test('step 1: the project knows the library and version it was born from, and which of its files follow the library', () => {
  const lib = library(); const d = born(lib);
  const pin = readPin(d); assert.equal(pin.library, lib); assert.equal(pin.version, 'v1.0.0'); assert.equal(pin.profile, 'x');
  publish(lib, V2, 'v1.1.0');
  const diff = libraryDifference(d, pin, 'v1.1.0');
  // evergreen only (the standards that say so, the normative index, the saved prompts): never the stack rules, the prerequisites or the base application
  assert.deepEqual(diff.changes.map(c => c.rel), ['.agents/skills/review/SKILL.md', 'docs/standards/general/standards.md', 'docs/standards/normative.md', 'docs/standards/x/quality-goals.md']);
  assert.equal(diff.changes[1].title, 'General standards'); assert.equal(diff.changes[1].kind, 'changed'); assert.ok(diff.changes.every(c => !c.drift));
  assert.match(diff.changes[1].text, /Documentation is written in Spanish\.\nRule A\.\nRule B, new in 1\.1\.\n$/);   // the project's answer stays in the new version
});
test('AC1: when the library publishes a new version, the digest and the board say so and which standard changed; the base application is not listed', async () => {
  const lib = library(); const d = born(lib);
  assert.equal(libraryNews(d, NOW), null, 'at the latest version: nothing to say');
  const quiet = await checked('digest', d); assert.doesNotMatch(quiet.stdout, /new version/);
  fs.rmSync(path.join(d, '.buddy', 'library-check.json'), { force: true });
  publish(lib, V2, 'v1.1.0');
  for (const cmd of ['digest', 'board']) {
    const r = await checked(cmd, d);
    assert.match(r.stdout, /Your library has a new version: v1\.1\.0 \(the project follows v1\.0\.0\)/);
    assert.match(r.stdout, /General standards \(docs\/standards\/general\/standards\.md\): changed/);
    assert.match(r.stdout, /Quality goals of x \(docs\/standards\/x\/quality-goals\.md\): changed/);
    assert.doesNotMatch(r.stdout, /README|BuddyApp|Prerequisites of x|Stack rules/);
    assert.match(r.stdout, /buddy library update/);
  }
});
test('A2: the latest version is asked at most once a day', () => {
  const lib = library(); const d = born(lib); publish(lib, V2, 'v1.1.0');
  assert.equal(libraryNews(d, NOW).latest, 'v1.1.0');
  publish(lib, { 'standards/general/design.md': '---\nlifecycle: evergreen\n---\n# Design rules\nTwo.\n' }, 'v1.2.0');
  assert.equal(libraryNews(d, '2026-11-26T20:00:00Z').latest, 'v1.1.0', 'the same day: the answer kept in .buddy/');
  assert.equal(libraryNews(d, LATER).latest, 'v1.2.0', 'a day later: asked again');
  assert.match(read(d, '.gitignore'), /^\.buddy\/$/m);
  const gone = path.join(tmp(), 'moved-away'); fs.renameSync(lib, gone);
  assert.equal(libraryNews(d, '2026-11-29T11:00:00Z').unreadable, 'missing', 'a library whose address no longer exists is said (say-when-library-unreadable)');
  const r = run(['digest'], d); assert.equal(r.status, 0, r.stderr);
});
test('AC1: a library that asks for credentials is said once a day in one line, with the reason and what to do', () => {
  const d = born(library()); const n = libraryNews(d, NOW, failing(AZURE));
  assert.equal(n.unreadable, 'credentials');
  const text = libraryNewsText(n).trim(); assert.equal(text.split('\n').length, 1, text);
  assert.match(text, /^Buddy could not ask your library for new versions: it asks for credentials\./);
  assert.match(text, /sign in/i); assert.match(text, /git ls-remote/);
  assert.equal(libraryNews(d, '2026-11-26T10:30:00Z', () => 'v9.9.9').unreadable, 'credentials', 'within the hour: the kept answer, not asked again');
});
test('step 3: an Azure DevOps library that asks for credentials names its other form of address, both ways', () => {
  const dev = 'https://dev.azure.com/contoso/Shop/_git/team-library', vs = 'https://contoso.visualstudio.com/Shop/_git/team-library';
  assert.equal(azureOther(dev), vs); assert.equal(azureOther(vs), dev); assert.equal(azureOther('https://contoso@dev.azure.com/contoso/Shop/_git/team-library'), vs);
  assert.equal(azureOther('https://github.com/o/lib'), null);
  const line = libraryNewsText({ library: dev, unreadable: 'credentials', said: AZURE }).trim(); assert.equal(line.split('\n').length, 1);
  assert.ok(line.includes(`Azure DevOps also gives this library the address ${vs}, which may already have your credentials if it is the one you use daily`), line);
  assert.ok(libraryNewsText({ library: vs, unreadable: 'credentials', said: AZURE }).includes(dev));
  assert.doesNotMatch(libraryNewsText({ library: 'https://github.com/o/lib', unreadable: 'credentials', said: AZURE }), /Azure/);
});
test('AC1: a project with no internet shows nothing', () => {
  for (const said of ["fatal: unable to access 'https://dev.azure.com/o/p/_git/lib/': Could not resolve host: dev.azure.com", 'spawnSync git ETIMEDOUT', "fatal: unable to access 'https://x/': Failed to connect to x port 443 after 75001 ms: Operation timed out"]) {
    const d = born(library()); const n = libraryNews(d, NOW, failing(said));
    assert.equal(n, null, said); assert.equal(libraryNewsText(n), '');
  }
});
test('AC1 and AC2: the board and the digest say a library address that does not exist; once it can be read, the line goes and a newer version is offered', async () => {
  const lib = library(); const d = born(lib); publish(lib, V2, 'v1.1.0');
  const gone = path.join(tmp(), 'moved-away'); fs.renameSync(lib, gone);
  for (const cmd of ['board', 'digest']) {
    const r = await checked(cmd, d);
    assert.equal(r.stdout.match(/Buddy could not ask your library for new versions/g)?.length, 1, r.stdout);
    assert.match(r.stdout, /Buddy could not ask your library for new versions: its address does not exist: /);
  }
  fs.renameSync(gone, lib); fs.rmSync(path.join(d, '.buddy', 'library-check.json'));   // the next day's check
  for (const cmd of ['board', 'digest']) {
    const r = await checked(cmd, d);
    assert.doesNotMatch(r.stdout, /could not ask your library/); assert.match(r.stdout, /Your library has a new version: v1\.1\.0/);
  }
});

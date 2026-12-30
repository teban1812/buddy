import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { run, g } from './_init.helper.mjs';
import { readPin, libraryNews } from '../src/libupdate.mjs';
import { WHO, V2, library, publish, born, read, LATER } from './_libupdate.helper.mjs';

// update-from-library: a project moved to the new version of its library when the owner says so. What it edited itself is in libupdate-edited.

test('AC2: buddy library update shows only the evergreen difference; with the owner\'s yes it applies it, moves the pin and leaves the rest untouched', () => {
  const lib = library(); const d = born(lib); publish(lib, V2, 'v1.1.0');
  const keep = ['README.md', 'docs/standards/x/rules.md', 'docs/standards/x/prerequisites.md', 'docs/buddy/backlog/2026-11-01-done/change.md', 'docs/context.md'].map(f => [f, read(d, f)]);
  const show = run(['library', 'update'], d); assert.equal(show.status, 0, show.stderr);
  assert.match(show.stdout, /From v1\.0\.0 to v1\.1\.0 of the library Acme/);
  assert.match(show.stdout, /General standards \(docs\/standards\/general\/standards\.md\): changed\n(.*\n)*    \+Rule B, new in 1\.1\./);
  assert.doesNotMatch(show.stdout, /BuddyApp v2|Node 26|Two\./);
  assert.match(show.stdout, /buddy library update --apply --by owner/);
  assert.doesNotMatch(read(d, 'docs/standards/general/standards.md'), /Rule B/, 'showing writes nothing');
  const refused = run(['library', 'update', '--apply'], d); assert.equal(refused.status, 1); assert.match(refused.stderr, /--by owner/);
  const head = g(d, 'rev-parse HEAD').trim();
  const r = run(['library', 'update', '--apply', '--by', 'owner'], d, { env: WHO }); assert.equal(r.status, 0, r.stderr);
  assert.match(read(d, 'docs/standards/general/standards.md'), /Documentation is written in Spanish\.\nRule A\.\nRule B, new in 1\.1\.\n$/);
  assert.match(read(d, 'docs/standards/x/quality-goals.md'), /QG-2/); assert.match(read(d, 'docs/standards/normative.md'), /v2\.0/); assert.match(read(d, '.agents/skills/review/SKILL.md'), /Check two/);
  for (const [f, was] of keep) assert.equal(read(d, f), was, `${f} is untouched`);
  assert.match(read(d, 'docs/standards/ORIGIN.md'), /^- Version requested: `v1\.1\.0`/m);
  assert.equal(readPin(d).version, 'v1.1.0');
  assert.equal(g(d, 'status --porcelain').trim(), '', 'the move is committed');
  assert.notEqual(g(d, 'rev-parse HEAD').trim(), head);
  assert.equal(libraryNews(d, LATER), null, 'at the new version: nothing to say');
});

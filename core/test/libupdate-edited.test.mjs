import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { run, g } from './_init.helper.mjs';
import { WHO, V2, library, publish, born, read } from './_libupdate.helper.mjs';

// update-from-library: a standard the project edited is its own, unless the owner says otherwise.

test('AC2: a standard the project edited is shown and kept, unless the owner takes the library\'s version with --force-file', () => {
  const lib = library(); const d = born(lib); publish(lib, V2, 'v1.1.0');
  const f = 'docs/standards/general/standards.md'; fs.appendFileSync(path.join(d, f), 'Our own rule.\n'); g(d, 'commit -q -am ours');
  const show = run(['library', 'update'], d); assert.equal(show.status, 0, show.stderr);
  assert.match(show.stdout, /docs\/standards\/general\/standards\.md\): changed; the project edited it: kept as it is unless you add --force-file docs\/standards\/general\/standards\.md/);
  const r = run(['library', 'update', '--apply', '--by', 'owner'], d, { env: WHO }); assert.equal(r.status, 0, r.stderr);
  assert.match(read(d, f), /Our own rule\.\n$/); assert.doesNotMatch(read(d, f), /Rule B/);
  assert.match(read(d, 'docs/standards/x/quality-goals.md'), /QG-2/);
  const e = born(lib, 'other'); fs.appendFileSync(path.join(e, f), 'Our own rule.\n'); g(e, 'commit -q -am ours');
  const bad = run(['library', 'update', '--apply', '--by', 'owner', '--force-file', 'docs/standards/x/rules.md'], e, { env: WHO }); assert.equal(bad.status, 1); assert.match(bad.stderr, /docs\/standards\/x\/rules\.md is not a file the project edited/);
  const forced = run(['library', 'update', '--apply', '--by', 'owner', '--force-file', f], e, { env: WHO }); assert.equal(forced.status, 0, forced.stderr);
  assert.match(read(e, f), /Rule B, new in 1\.1\.\n$/);
});

// Windows checks the project's files out with other line endings (core.autocrlf): that is no edit, so the new version is taken.
test('a standard that differs from the library\'s only in its line endings is not one the project edited', () => {
  const lib = library(); const d = born(lib); publish(lib, V2, 'v1.1.0');
  const f = 'docs/standards/general/standards.md'; fs.writeFileSync(path.join(d, f), read(d, f).replace(/\r?\n/g, '\r\n'));
  const show = run(['library', 'update'], d); assert.equal(show.status, 0, show.stderr);
  assert.match(show.stdout, /docs\/standards\/general\/standards\.md\): changed/); assert.doesNotMatch(show.stdout, /the project edited it/);
});

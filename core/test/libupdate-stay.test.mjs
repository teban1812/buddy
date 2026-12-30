import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { run, g } from './_init.helper.mjs';
import { readPin, libraryNews } from '../src/libupdate.mjs';
import { WHO, V2, library, publish, born, read, LATER } from './_libupdate.helper.mjs';

// update-from-library: moving or staying, recorded as the owner's decision.

test('AC3: moving or staying is recorded as the owner\'s decision, with its date and both versions', () => {
  const lib = library(); const d = born(lib); publish(lib, V2, 'v1.1.0');
  const adrs = dir => fs.readdirSync(path.join(dir, 'docs/decisions')).map(n => read(dir, `docs/decisions/${n}`));
  const before = adrs(d).length;
  assert.equal(run(['library', 'update', '--apply', '--by', 'owner'], d, { env: WHO }).status, 0);
  const moved = adrs(d).find(t => /title: "?Move to version v1\.1\.0/.test(t)); assert.ok(moved, adrs(d).join('\n---\n')); assert.equal(adrs(d).length, before + 1);
  assert.match(moved, /^date: \d{4}-\d{2}-\d{2}$/m); assert.match(moved, /decided_by: human/); assert.match(moved, /from version v1\.0\.0 to version v1\.1\.0/);
  assert.match(moved, /docs\/standards\/general\/standards\.md/);
  const e = born(lib, 'other');
  const no = run(['library', 'update', '--stay'], e); assert.equal(no.status, 1); assert.match(no.stderr, /--by owner/);
  const s = run(['library', 'update', '--stay', '--by', 'owner', '--why', 'we deliver first'], e, { env: WHO }); assert.equal(s.status, 0, s.stderr);
  const stayed = adrs(e).find(t => /title: "?Stay at version v1\.0\.0/.test(t)); assert.ok(stayed);
  assert.match(stayed, /decided_by: human/); assert.match(stayed, /stay at version v1\.0\.0 rather than move to version v1\.1\.0, because we deliver first/);
  assert.equal(readPin(e).version, 'v1.0.0'); assert.doesNotMatch(read(e, 'docs/standards/general/standards.md'), /Rule B/);
  assert.equal(g(e, 'status --porcelain').trim(), '', 'the decision is committed');
  assert.equal(libraryNews(e, LATER), null, 'the version the owner stayed away from is not announced again');
  publish(lib, { 'standards/general/design.md': '---\nlifecycle: evergreen\n---\n# Design rules\nTwo.\n' }, 'v1.2.0');
  assert.equal(libraryNews(e, '2026-11-29T11:00:00Z').latest, 'v1.2.0', 'a newer one is');
});

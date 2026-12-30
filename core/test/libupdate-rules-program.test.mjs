import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { tmp, run, g, put } from './_init.helper.mjs';
import { WHO, V1, publish, born, read, TABLE, SEC1, rulesLibrary, SEC9, NEXT, reworded } from './_libupdate.helper.mjs';

// update-from-library: a rule a program checks that arrives without moving the baseline.

test('a prefer rule promoted to must with a program check is recorded as arriving but does not move the baseline', () => {
  const lib = fs.mkdtempSync(path.join(tmp(), 'lib-')); g(lib, 'init -q'); const PREFER = SEC9.replace('| must |', '| prefer |');
  put(lib, { ...V1, 'standards/general/security.md': TABLE([SEC1, PREFER]), 'templates/x/.semgrep/buddy.yml': 'rules: []\n' }); g(lib, 'add -A'); g(lib, 'commit -q -m v1'); g(lib, 'tag v1.0.0');
  const d = born(lib); publish(lib, { 'standards/general/security.md': TABLE([SEC1, SEC9]) }, 'v1.1.0');
  const r = run(['library', 'update', '--apply', '--by', 'owner'], d, { env: WHO }); assert.equal(r.status, 0, r.stderr);
  assert.match(read(d, 'docs/standards/ORIGIN.md'), /^- Rules arriving with `v1\.1\.0` on \d{4}-\d{2}-\d{2}: SEC-9;/m, 'recorded as arriving');
  assert.equal(fs.existsSync(path.join(d, '.semgrep-baseline')), false, 'the baseline stays where it is');
  assert.doesNotMatch(r.stdout, /Baseline:/);
});
test('a reworded must rule with a program check is recorded as arriving but leaves the baseline where the first move put it', () => {
  const lib = rulesLibrary(); const d = born(lib); publish(lib, NEXT, 'v1.1.0');
  assert.equal(run(['library', 'update', '--apply', '--by', 'owner'], d, { env: WHO }).status, 0);
  const first = read(d, '.semgrep-baseline');
  put(d, { 'src/after.js': 'eval(written_after_the_move);\n' }); g(d, 'add src/after.js'); g(d, 'commit -q -m "feat: code after the move"');
  publish(lib, { 'standards/general/security.md': TABLE([SEC1, SEC9.replace('code nobody wrote', 'code nobody reviewed'), '| SEC-10 | prefer | Short functions. | reviewer | unreadable code |', '| SEC-11 | must | Errors are logged. | reviewer | failures nobody sees |']) }, 'v1.2.0');
  const show = run(['library', 'update'], d); assert.match(show.stdout, /  - SEC-9 \([^)]*\) reworded: /);
  const r = run(['library', 'update', '--apply', '--by', 'owner'], d, { env: WHO }); assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /New or reworded must rules: SEC-9\./);
  assert.match(read(d, 'docs/standards/ORIGIN.md'), /^- Rules arriving with `v1\.2\.0` on \d{4}-\d{2}-\d{2}: SEC-9;/m, 'still recorded as arriving');
  assert.equal(read(d, '.semgrep-baseline'), first, 'the baseline did not move: the code written after the first move is not known debt');
  assert.doesNotMatch(r.stdout, /Baseline:/);
  assert.equal(g(d, 'status --porcelain').trim(), '');
});

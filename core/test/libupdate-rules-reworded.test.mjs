import test from 'node:test';
import assert from 'node:assert/strict';
import { run, g } from './_init.helper.mjs';
import { WHO, read, reworded, promoted } from './_libupdate.helper.mjs';

// update-from-library: a must rule reworded or promoted arrives like a new one.

test('AC1: a reworded must rule is shown as arriving, with its new text and marked reworded', () => {
  const d = reworded(); const show = run(['library', 'update'], d); assert.equal(show.status, 0, show.stderr);
  assert.match(show.stdout, /New or reworded must rules[^\n]*\n  - SEC-1 \(docs\/standards\/general\/security\.md\) reworded: No secret or key in the repository\./);
  const r = run(['library', 'update', '--apply', '--by', 'owner'], d, { env: WHO }); assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /New or reworded must rules: SEC-1\./);
  assert.match(read(d, 'docs/standards/ORIGIN.md'), /^- Rules arriving with `v1\.1\.0` on \d{4}-\d{2}-\d{2}: SEC-1;/m);
  assert.equal(g(d, 'status --porcelain').trim(), '');
});
test('AC2: a must rule whose text did not change and a reworded rule that is not must are not shown as arriving', () => {
  const d = reworded(); const show = run(['library', 'update'], d);
  assert.doesNotMatch(show.stdout, /  - SEC-12 \(/, 'unchanged must'); assert.doesNotMatch(show.stdout, /  - SEC-13 \(/, 'reworded prefer');
  const r = run(['library', 'update', '--apply', '--by', 'owner'], d, { env: WHO });
  assert.doesNotMatch(read(d, 'docs/standards/ORIGIN.md'), /Rules arriving[^\n]*SEC-1[23]/); assert.doesNotMatch(r.stdout, /SEC-1[23]/);
});
test('AC1: a prefer rule promoted to must with the same text is shown and recorded as arriving, marked promoted', () => {
  const d = promoted(); const show = run(['library', 'update'], d); assert.equal(show.status, 0, show.stderr);
  assert.match(show.stdout, /New or reworded must rules[^\n]*\n  - SEC-13 \(docs\/standards\/general\/security\.md\) promoted: Short functions\./);
  assert.doesNotMatch(show.stdout, /  - SEC-1 \(|  - SEC-12 \(/, 'rules that did not change');
  const r = run(['library', 'update', '--apply', '--by', 'owner'], d, { env: WHO }); assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /New or reworded must rules: SEC-13\./);
  assert.match(read(d, 'docs/standards/ORIGIN.md'), /^- Rules arriving with `v1\.1\.0` on \d{4}-\d{2}-\d{2}: SEC-13;/m);
  assert.equal(g(d, 'status --porcelain').trim(), '');
});

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { run, g } from './_init.helper.mjs';
import { WHO, publish, born, read, TABLE, SEC1, rulesLibrary, NEXT } from './_libupdate.helper.mjs';

// update-from-library: the rules a version brings (AC4, R320): named, recorded, and the older code left out by the baseline.

test('AC4: an update names the new must rules, records their arrival and the baseline, and proposes a change for the one marked "fixes what exists"', () => {
  const lib = rulesLibrary(); const d = born(lib); publish(lib, NEXT, 'v1.1.0');
  const show = run(['library', 'update'], d); assert.equal(show.status, 0, show.stderr);
  assert.match(show.stdout, /New or reworded must rules[^\n]*\n  - SEC-9 \(docs\/standards\/general\/security\.md\): No `eval` of text/);
  assert.match(show.stdout, /  - SEC-11 \(docs\/standards\/general\/security\.md\)/);
  assert.doesNotMatch(show.stdout, /  - SEC-(1|10) \(/, 'a rule already there, unchanged, and a new prefer rule are not arriving');
  assert.match(show.stdout, /\.semgrep\/no-eval\.yml\): added/, "the template's Semgrep rules follow the library");
  const before = g(d, 'rev-parse HEAD').trim();
  const r = run(['library', 'update', '--apply', '--by', 'owner'], d, { env: WHO }); assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /New or reworded must rules: SEC-9, SEC-11/);
  const origin = read(d, 'docs/standards/ORIGIN.md');
  assert.match(origin, new RegExp(`^- Rules arriving with \`v1\\.1\\.0\` on \\d{4}-\\d{2}-\\d{2}: SEC-9, SEC-11; they bind the code written from this move on.*\`${before}\``, 'm'));
  assert.equal(read(d, '.semgrep-baseline').split('\n')[0], before, 'the baseline is the commit before the move');
  assert.match(read(d, '.semgrep/no-eval.yml'), /no-eval/);
  // SEC-9 is marked "fixes what exists": the change is proposed, not created; SEC-11 is not marked: nothing proposed for it
  assert.match(r.stdout, /buddy start 'Bring the older code in line with SEC-9' --request '[^\n]*No `eval` of text: it'\\''s code nobody wrote\.[^\n]*'/);
  assert.doesNotMatch(r.stdout, /in line with SEC-11/);
  assert.equal(fs.existsSync(path.join(d, 'docs/buddy/backlog')) && fs.readdirSync(path.join(d, 'docs/buddy/backlog')).some(n => /sec-9|older-code/.test(n)), false, 'nothing created without the owner');
  const adr = fs.readdirSync(path.join(d, 'docs/decisions')).map(n => read(d, `docs/decisions/${n}`)).find(t => /title: "?Move to version v1\.1\.0/.test(t));
  assert.match(adr, /SEC-9, SEC-11/);
  assert.equal(g(d, 'status --porcelain').trim(), '', 'the arrival and the baseline are committed with the move');
});
test('AC4: an update with no new must rule records no arrival and no baseline', () => {
  const lib = rulesLibrary(); const d = born(lib);
  publish(lib, { 'standards/general/security.md': TABLE([SEC1, '| SEC-10 | prefer | Short functions. | reviewer | unreadable code |']) }, 'v1.1.0');
  const r = run(['library', 'update', '--apply', '--by', 'owner'], d, { env: WHO }); assert.equal(r.status, 0, r.stderr);
  assert.doesNotMatch(r.stdout + read(d, 'docs/standards/ORIGIN.md'), /must rules|Rules arriving/);
  assert.equal(fs.existsSync(path.join(d, '.semgrep-baseline')), false);
});

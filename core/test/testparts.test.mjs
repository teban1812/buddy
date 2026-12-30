import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { suiteGreen, testParts, partsText, FAST_TESTS, FULL_TESTS } from '../src/evidence.mjs';
import { inputs as recordInputs } from '../src/index.mjs';
import { runSuite } from '../src/suite.mjs';
import { acceptCard } from '../src/slicestore.mjs';
import { setup, run, again, G } from './_checkpointslice.helper.mjs';

// test-only-touched-parts: the quick tests run only the parts that have no pass on their present code.
const DECLARED = { parts: { screens: { files: ['web/'], run: 'validate:screens' }, api: { files: ['src/', 'api.cfg'], run: 'validate:api' } }, shared: ['web/contracts/'] };
const mark = name => `node -e "require('fs').appendFileSync('.git/ran','${name} ')"`;
const SCRIPTS = { validate: mark('all'), 'validate:screens': mark('screens'), 'validate:api': mark('api') };
const at = t => () => new Date(`2026-12-30T${t}:00.000Z`);
const write = (d, file, text) => { fs.mkdirSync(path.dirname(path.join(d, file)), { recursive: true }); fs.writeFileSync(path.join(d, file), text); };
const pkg = (d, buddy = DECLARED, scripts = SCRIPTS) => write(d, 'package.json', JSON.stringify({ name: 'x', scripts, ...(buddy ? { buddy } : {}) }));
// A building change in a project with parts, its files committed before by another change.
function project(buddy, scripts) {
  const s = setup(); pkg(s.d, buddy, scripts);
  for (const f of ['web/page.js', 'web/contracts/a.js', 'src/api.js', 'tool.js']) write(s.d, f, 'export const a = 1;\n');
  G(s.d, 'add', 'package.json', 'web', 'src', 'tool.js'); G(s.d, 'commit', '-qm', 'chore: parts\n\nSlice: upkeep');
  return s;
}
// `buddy suite --quick` with the programs replaced: `ran` lists the scripts asked for ('all' is the whole validate), `red` the ones that fail or are stopped.
function quick(d, t = '10:00', { red = {}, ...options } = {}) {
  const ran = []; const validate = (repo, o) => { const name = o.script ? o.script.replace('validate:', '') : 'all'; ran.push(name); return { status: 0, stdout: '', stderr: '', ...red[name] }; };
  return { ...runSuite({ repo: d, quick: true, now: at(t), validate, ...options }), ran };
}
const FAILS = { status: 1, stdout: 'not ok 1 - adds\n# fail 1\n' };

test('AC1: a change only under web/ runs the tests of the screens and not those of the API', () => {
  const { d } = project();
  assert.deepEqual(quick(d).ran, ['screens', 'api'], 'the first time, every part');
  write(d, 'web/page.js', 'export const a = 2;\n');
  const r = quick(d, '10:10'); assert.deepEqual(r.ran, ['screens']); assert.equal(r.evidence.tests, FAST_TESTS);
  assert.match(r.text, /Tested: screens\. Not repeated, unchanged since they passed \(2026-12-30 10:00 UTC\): api\./);
  const none = quick(d, '10:20'); assert.deepEqual(none.ran, []); assert.match(none.text, /Not repeated.*10:10 UTC.*screens.*10:00 UTC|Not repeated.*screens \(.*10:10.*api \(.*10:00/);
});

test('AC2: a change in package.json, in a file of no part or in a shared one runs all the parts', () => {
  const { d } = project(); quick(d);
  for (const [file, text] of [['package.json', null], ['tool.js', 'export const a = 2;\n'], ['web/contracts/a.js', 'export const a = 2;\n'], ['new.js', '1;\n']]) {
    if (text) write(d, file, text); else pkg(d, DECLARED, { ...SCRIPTS, lint: 'node -e 0' });
    const r = quick(d, '10:10'); assert.deepEqual(r.ran, ['screens', 'api'], file); assert.match(r.text, /All the parts were tested: screens, api\./, file);
  }
  write(d, 'api.cfg', '2\n'); write(d, 'docs/note.md', 'n\n'); assert.deepEqual(quick(d, '10:20').ran, ['api'], 'a file named alone belongs to its part; documents to none');
});

test('AC2: a declaration that changed meanwhile runs every part again, even held in a file of one part', () => {
  const buddy = { parts: { ...DECLARED.parts, api: { files: ['package.json', 'src/'], run: 'validate:api' } } };
  const { d } = project(buddy); quick(d);
  pkg(d, { parts: { ...buddy.parts, screens: { files: ['web/'], run: 'validate:api' } } });
  assert.deepEqual(quick(d, '10:10').ran, ['api', 'api']);
});

test('count-registered-docs-as-code: a listed document counts as code, with parts and without; the others and Buddy\'s records do not', () => {
  for (const [parts, all] of [[DECLARED, ['screens', 'api']], [{}, ['all']]]) {
    const { d } = project({ ...parts, testedDocs: ['docs/template.xlsx', 'docs/themes/', 'docs/'.concat('buddy/')] });
    for (const f of ['docs/template.xlsx', 'docs/themes/a.css', 'docs/guide.md']) write(d, f, '1\n');
    quick(d); const used = () => suiteGreen(d, recordInputs(d).evidence, { need: FAST_TESTS }).ok;
    write(d, 'docs/guide.md', '2\n'); write(d, 'docs/buddy/x.json', '{}\n'); assert.equal(used(), true, 'a document nobody listed, or a record');
    for (const [f, t] of [['docs/template.xlsx', '10:10'], ['docs/themes/a.css', '10:20'], ['docs/themes/new.css', '10:30']]) { write(d, f, '2\n'); assert.equal(used(), false, f); assert.deepEqual(quick(d, t).ran, all, f); assert.equal(used(), true, f); }
  }
});

test('count-registered-docs-as-code: what of the list cannot be used is said, and a document named in a part or in shared too', () => {
  const { d } = project({ ...DECLARED, shared: ['web/contracts/', 'docs/template.xlsx', 'docs/themes/a.css'], testedDocs: ['docs/gone.md', 'docs/buddy/', 'docs/themes/'] });
  write(d, 'docs/template.xlsx', '1\n'); write(d, 'docs/themes/a.css', '1\n'); const { text } = quick(d);
  assert.match(text, /NOTE: buddy\.testedDocs in package\.json lists docs\/gone\.md, which does not exist/); assert.match(text, /lists docs\/buddy\/, which is one of Buddy's own records/);
  assert.match(text, /NOTE: docs\/template\.xlsx is a document, and in buddy\.parts or buddy\.shared it does not count: list it in buddy\.testedDocs/); assert.doesNotMatch(text, /a\.css|lists docs\/themes/);
  pkg(d, { ...DECLARED, testedDocs: 'docs/themes/' }); assert.match(quick(d, '10:10').text, /testedDocs in package\.json is not a list/);
  write(d, 'web/page.js', '3;\n'); const e = project({ testedDocs: ['docs/gone.md'] }); assert.match(run(e.d, e.id).text, /docs\/gone\.md, which does not exist/, 'the check of a change says it too');
});

test('AC5: a project that names no parts runs everything, as today; a wrong declaration runs everything and says why', () => {
  const none = project(null); assert.equal(testParts(none.d), null);
  for (const t of ['10:00', '10:10']) { const r = quick(none.d, t); assert.deepEqual(r.ran, ['all']); assert.equal(r.evidence.parts, undefined); assert.equal(r.evidence.tests, FULL_TESTS); assert.doesNotMatch(r.text, /part/i); }
  const wrong = [[{ parts: {} }, /names no part/], [{ parts: { a: { files: [], run: 'validate:api' } } }, /names no files/], [{ parts: { a: { files: ['web/'], run: 'validate:none' } } }, /does not have: validate:none/], [{ ...DECLARED, shared: 'web/' }, /buddy\.shared/]];
  for (const [buddy, why] of wrong) { pkg(none.d, buddy); const r = quick(none.d); assert.deepEqual(r.ran, ['all']); assert.match(r.text, why); assert.match(r.text, /everything ran/); }
});

test('a part that failed is not kept as passed, and those that passed are', () => {
  const { d } = project();
  const red = quick(d, '10:00', { red: { screens: FAILS } }); assert.equal(red.passed, false); assert.deepEqual(red.ran, ['screens', 'api']);
  assert.match(red.text, /All the parts were tested: screens \(failed\), api\./); assert.deepEqual(red.evidence.failed_tests, ['adds']);
  const next = quick(d, '10:10'); assert.deepEqual(next.ran, ['screens']); assert.equal(next.passed, true);
  assert.deepEqual(quick(d, '10:20').ran, ['screens'], 'it passed after failing on the same code, kept by buddy suite: not used');
});

test('one time limit for the sum: a part stopped or not reached is not passed', () => {
  const { d } = project();
  const stopped = quick(d, '10:00', { red: { screens: { status: 124, timedOut: true } } });
  assert.deepEqual(stopped.ran, ['screens']); assert.equal(stopped.passed, false); assert.match(stopped.text, /screens \(stopped for time\)\. Not run, the time ran out: api\./);
  assert.deepEqual(quick(d, '10:10').ran, ['screens', 'api']);
  write(d, 'tool.js', 'export const a = 3;\n'); let t = 0; const given = [];
  runSuite({ repo: d, quick: true, timeoutSec: 100, validate: (repo, o) => { given.push(o.timeoutSec); const end = Date.now() + 1100; while (Date.now() < end); return { status: 0, stdout: '', stderr: '' }; } });
  assert.equal(given[0], 100); assert.ok(given[1] < 100, `the second part gets what is left: ${given[1]}`);
});

test('a pass got with other tools is not used, and a run during which the code changed keeps no part', () => {
  const { d } = project(); const first = quick(d);
  const e = JSON.parse(fs.readFileSync(first.file, 'utf8'));
  for (const f of [first.file, first.file.replace(/\.json$/, '.summary.json')]) fs.writeFileSync(f, JSON.stringify({ ...JSON.parse(fs.readFileSync(f, 'utf8')), environment: { ...e.environment, node: 'v1' } }));
  assert.deepEqual(quick(d, '10:10').ran, ['screens', 'api']);
  write(d, 'tool.js', 'export const a = 4;\n');
  runSuite({ repo: d, quick: true, validate: () => { write(d, 'tool.js', 'export const a = 5;\n'); return { status: 0, stdout: '', stderr: '' }; } });
  write(d, 'tool.js', 'export const a = 4;\n'); assert.deepEqual(quick(d, '10:20').ran, ['screens', 'api']);
});

test('AC3: a run that left a part out, or ran them all by parts, never closes a milestone: the whole validate does', () => {
  const { d } = project(); const green = need => suiteGreen(d, recordInputs(d).evidence, { need }).ok;
  quick(d); write(d, 'web/page.js', 'export const a = 2;\n'); quick(d, '10:10');
  assert.equal(green(FAST_TESTS), true); assert.equal(green(FULL_TESTS), false, 'only the screens were tested: not closed');
  const whole = quick(d, '10:20', { quick: false }); assert.deepEqual(whole.ran, ['all']); assert.equal(green(FULL_TESTS), true);
});

const ranBy = d => { const f = path.join(d, '.git', 'ran'); const t = fs.existsSync(f) ? fs.readFileSync(f, 'utf8').trim() : ''; fs.rmSync(f, { force: true }); return t; };

test('AC1, AC4: two checks of changes to the screens: the second summary to accept says only the screens were tested', () => {
  const { d, id } = project();
  write(d, 'web/page.js', 'export const a = 2;\n'); write(d, 'src/thing.test.js', '1;\n'); fs.renameSync(path.join(d, 'thing.js'), path.join(d, 'web/thing.js')); fs.renameSync(path.join(d, 'thing.test.js'), path.join(d, 'web/thing.test.js'));
  const one = run(d, id, { now: at('10:00'), id: 'one' }); assert.equal(one.decision, 'APPROVE', one.text); assert.equal(ranBy(d), 'screens api');
  assert.match(acceptCard(d, id), /All the parts were tested: screens, api\./);
  write(d, 'web/page.js', 'export const a = 3;\n'); again(d, id);
  const two = run(d, id, { now: at('10:10'), id: 'two' }); assert.equal(two.decision, 'APPROVE', two.text); assert.equal(ranBy(d), 'screens');
  const said = /Tested: screens\. Not repeated, unchanged since they passed \(2026-12-30 10:00 UTC\): api\./;
  assert.match(two.text, said); assert.match(acceptCard(d, id), said); assert.equal(two.evidence.tests, FAST_TESTS);
  again(d, id); const three = run(d, id, { now: at('10:20'), id: 'three' }); assert.equal(ranBy(d), ''); assert.ok(three.evidence.validate_reused);
  assert.match(acceptCard(d, id), /not repeated at the check.*Tested: screens\. Not repeated/);
});

test('a red check repeats only the failed part: passed on its repeat it is not a pass, and the other part is kept', () => {
  const once = `node -e "const f=require('fs');f.appendFileSync('.git/ran','screens ');if(!f.existsSync('.git/once')){f.writeFileSync('.git/once','');process.exit(1)}"`;
  const { d, id } = project(DECLARED, { ...SCRIPTS, 'validate:screens': once });
  const one = run(d, id, { now: at('10:00'), id: 'one' }); assert.equal(one.evidence.checks.validate, 'passed', one.text); assert.equal(ranBy(d), 'screens api screens');
  assert.equal(one.evidence.parts.screens.result, 'unstable'); assert.match(one.text, /repeat ran only the part\(s\) that failed/);
  assert.match(partsText(one.evidence.parts), /screens \(passed only when repeated\)/);
  again(d, id); run(d, id, { now: at('10:10'), id: 'two' }); assert.equal(ranBy(d), 'screens');
});

test('the repeat of the failed tests of one part is told which part they are of, and the other part is not run again (R386)', () => {
  const red = `node -e "require('fs').appendFileSync('.git/ran','screens ');console.log('not ok 1 - adds\\n# fail 1');process.exit(1)"`;
  const failed = `node -e "require('fs').writeFileSync('.git/told',process.env.BUDDY_FAILED_PART+process.env.BUDDY_FAILED_TESTS)"`;
  const { d, id } = project(DECLARED, { ...SCRIPTS, 'validate:screens': red, 'validate:failed': failed });
  const r = run(d, id, { now: at('10:00'), id: 'one' }); assert.equal(r.evidence.parts.screens.result, 'unstable', r.text); assert.equal(ranBy(d), 'screens api');
  assert.equal(fs.readFileSync(path.join(d, '.git', 'told'), 'utf8'), 'screens["adds"]');
});

test('a part whose code changed while the check ran it is not kept as passed', () => {
  const edits = `node -e "const f=require('fs');f.appendFileSync('.git/ran','screens ');if(!f.existsSync('.git/once')){f.writeFileSync('.git/once','');f.appendFileSync('web/page.js','2;')}"`;
  const { d, id } = project(DECLARED, { ...SCRIPTS, 'validate:screens': edits });
  const one = run(d, id, { now: at('10:00'), id: 'one' }); assert.equal(one.evidence.parts.screens.result, 'changed'); assert.equal(one.evidence.parts.api.result, 'passed');
  ranBy(d); write(d, 'web/page.js', 'export const a = 1;\n'); again(d, id); run(d, id, { now: at('10:10'), id: 'two' }); assert.equal(ranBy(d), 'screens');
});

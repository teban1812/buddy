import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { reviewerPrompt, reviewInputs } from '../src/checkpoint.mjs';
import { clean, setup, run } from './_checkpointslice.helper.mjs';
import { spawnSync } from 'node:child_process';
import { decideV0 } from '../src/decide.mjs';
import { loadBoard, boardText, boardHtml } from '../src/board.mjs';
import { digest, digestText } from '../src/digest.mjs';
import { verify } from '../src/verify.mjs';

// define-ready-and-done (R308): a library's Definition of Ready, which Buddy weighs before a change is made ready, and its Definition of Done,
// which the reviewer checks at the checkpoint, each rule not met becoming a finding. Both are files of the standards, in the rules' format.
const CORE = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = f => fs.readFileSync(path.join(CORE, f), 'utf8');

test('AC2: Buddy weighs the change against the Definition of Ready before making it ready, names each rule not met by its id, and keeps his own ready rule', () => {
  // what the Definition of Ready asks moved with its text into agents/references/standards-and-departures.md, which buddy.md names beside the file (lighten-what-the-model-reads)
  const m = read('agents/buddy.md'); const at = m.indexOf('definition-of-ready.md'); assert.ok(at >= 0, 'buddy.md names the Definition of Ready\'s file');
  assert.match(m.slice(at, at + 300), /`buddy help standards`/);
  const b = read('agents/references/standards-and-departures.md'); const s = b;
  for (const w of ['while it refines', 'ready --met <ids> --by owner', 'a mandatory one refuses', 'never replaces it']) assert.ok(s.includes(w), `buddy.md says nothing of "${w}"`);
});

const project = files => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'dod-')); for (const f of files) { fs.mkdirSync(path.dirname(path.join(d, f)), { recursive: true }); fs.writeFileSync(path.join(d, f), 'x'); } return d; };
test('AC3: the reviewer is given the Definition of Done by name, general and the profile\'s, and asked to report each rule not met', () => {
  const g = reviewInputs(project(['docs/standards/general/definition-of-done.md', 'docs/standards/web/definition-of-done.md', 'docs/standards/general/standards.md']), { criteria: [{ id: 'AC1', text: 'It sorts' }] });
  const p = reviewerPrompt('req', 'diff', { agent: true, given: g });
  assert.match(p, /docs\/standards\/general\/definition-of-done\.md and docs\/standards\/web\/definition-of-done\.md are the Definition of Done: check each of their rules before the change is delivered, and put each one the work does not meet in "standards_broken" as "<file>: <rule id>: why"/);
  const none = reviewerPrompt('req', 'diff', { agent: true, given: reviewInputs(project(['docs/standards/general/standards.md']), { criteria: [{ id: 'AC1', text: 'It sorts' }] }) });
  assert.doesNotMatch(none, /Definition of Done/, 'a project with no Definition of Done is told of none');
});

test('AC3: a rule of the Definition of Done the reviewer finds not met is a finding of the checkpoint, named by its id', () => {
  const { d, id } = setup(); fs.mkdirSync(path.join(d, 'docs/standards/general'), { recursive: true }); fs.writeFileSync(path.join(d, 'docs/standards/general/definition-of-done.md'), '| DOD-4 | must | The documentation the change made stale is up to date. |\n');
  let seen = ''; const r = run(d, id, { review: p => { seen = p; return { ...clean(), standards_broken: ['docs/standards/general/definition-of-done.md: DOD-4: the README still describes the old command'] }; } });
  assert.match(seen, /docs\/standards\/general\/definition-of-done\.md is the Definition of Done/);
  assert.equal(r.decision, 'NEEDS_HUMAN'); assert.match(r.text, /breaks the standards \(docs\/standards\/general\/definition-of-done\.md: DOD-4: the README still describes the old command\)/);
});

test('AC4: the library guide says where a library writes its Definitions, their format, how a profile adds rows, and that an organisation adjusts them without changing Buddy', () => {
  const guide = read('LIBRARY-GUIDE.md'); const at = guide.indexOf('\n## The Definition of Ready and of Done\n'); assert.ok(at >= 0, 'the guide has the section');
  const s = guide.slice(at, guide.indexOf('\n## ', at + 1));
  for (const w of ['standards/general/definition-of-ready.md', 'standards/general/definition-of-done.md', 'standards/<profile>/definition-of-done.md', 'add to the general ones', 'without changing Buddy', 'standards_broken']) assert.ok(s.includes(w), `the section says nothing of "${w}"`);
  assert.match(s, /\| Id \| Zone \| Rule \| Scope \| Applies when \| Checked by \| Prevents \|\n\| :-- \| :-- \| :-- \| :-- \| :-- \| :-- \| :-- \|\n\| DOR-1 \| must \|/);
});

// R312: the Product Owner may depart from any rule, even a must one, with an ADR that names it (`buddy decide --departs "<file>: <id>"`); the board and the
// digest list the departures from must rules with their ADR, for the Standards Owner to review afterwards. Nothing stops the work.
const DOR = 'docs/standards/general/definition-of-ready.md';
const withRules = () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'dep-')); fs.mkdirSync(path.join(d, 'docs/standards/general'), { recursive: true });
  fs.writeFileSync(path.join(d, DOR), '| Id | Zone | Rule | Checked by | Prevents |\n| :-- | :-- | :-- | :-- | :-- |\n| DOR-3 | must | A criterion that speaks of money carries an example with numbers. | Buddy | a price nobody confirmed |\n| DOR-9 | prefer | A change names its users. | Buddy | guessing |\n');
  return d;
};
const adr = (d, title, o = {}) => decideV0({ title, requested_by: 'owner', decided_by: 'human', context: 'c', options: 'a; b', outcome: 'a', reason: 'the price comes later', rules: [{ text: 'build it without the price', origin: 'human' }], ...o }, d);
const NOW = '2026-11-26T21:00:00Z';
const pageText = h => h.replace(/<style>[\s\S]*?<\/style>|<script>[\s\S]*?<\/script>/g, '').replace(/<span data-l="es">.*?<\/span>/g, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

test('AC5: an ADR departing from a must rule is listed, with its ADR, in the board, its page and the digest for the Standards Owner', () => {
  const d = withRules(); const a = adr(d, 'Ready without the price', { departs: [`${DOR}: DOR-3`] });
  const b = loadBoard(d, NOW);
  assert.deepEqual(b.departures, [{ rule: 'DOR-3', text: 'A criterion that speaks of money carries an example with numbers.', file: DOR, id: a.id, title: 'Ready without the price', adr: a.file }]);
  const line = `DOR-3 (${DOR}): Ready without the price [${a.id}], ${a.file}`;
  for (const [where, t] of [['board', boardText(b)], ['digest', digestText(digest(d, NOW))], ['page', pageText(boardHtml(b))]]) {
    assert.match(t, /For the Standards Owner: departures from must rules \(1\)/, `the ${where} has no heading for the Standards Owner`);
    assert.ok(where === 'page' ? t.includes(`Ready without the price [${a.id}]: DOR-3: A criterion that speaks of money carries an example with numbers.`) : t.includes(line), `the ${where} does not list the departure with its ADR: ${t}`);   // the page says the rule and its decision in words: no file path (AC5 of show-where-the-owner-stands)
  }
  assert.ok(!b.waiting.some(w => /DOR-3/.test(w.text)), 'a departure does not wait for anyone: nothing stops the work');
});

test('AC5: an ADR that departs from nothing, from a prefer rule or that was superseded is not listed', () => {
  const d = withRules(); adr(d, 'Plain choice'); adr(d, 'Skip the users', { departs: [`${DOR}: DOR-9`] });
  const old = adr(d, 'Old departure', { departs: [`${DOR}: DOR-3`] }); adr(d, 'Price after all', { supersedes: [old.id] });
  const b = loadBoard(d, NOW); assert.deepEqual(b.departures, []);
  assert.doesNotMatch(boardText(b), /Standards Owner/); assert.doesNotMatch(digestText(digest(d, NOW)), /Standards Owner/); assert.doesNotMatch(pageText(boardHtml(b)), /Standards Owner/);
});

test('AC5: a departure naming a rule that cannot be found is still listed, saying so, so it is not lost', () => {
  const d = withRules(); const a = adr(d, 'Skip a gone rule', { departs: ['docs/standards/general/standards.md: QLT-1'] });
  assert.deepEqual(loadBoard(d, NOW).departures, [{ rule: 'QLT-1', file: 'docs/standards/general/standards.md', id: a.id, title: 'Skip a gone rule', adr: a.file, missing: true }]);
  assert.match(boardText(loadBoard(d, NOW)), /QLT-1 \(docs\/standards\/general\/standards\.md, rule not found\): Skip a gone rule/);
});

test('AC5: buddy decide --departs writes the rule into the ADR, and the verifier accepts it', () => {
  const d = withRules();
  const r = spawnSync('node', [path.join(CORE, 'bin/decide.mjs'), '--title', 'Ready without the price', '--requested-by', 'owner', '--decided-by', 'agent', '--context', 'c', '--options', 'a; b', '--outcome', 'a', '--reason', 'r', '--rule', 'no price yet|agent', '--departs', `${DOR}: DOR-3`], { cwd: d, encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr); const f = /wrote (\S+)/.exec(r.stdout)[1];
  assert.match(fs.readFileSync(path.join(d, f), 'utf8'), /departs:\n {2}- "?docs\/standards\/general\/definition-of-ready\.md: DOR-3"?\n/);
  assert.deepEqual(verify([d]).problems, []);
});

const decideCli = (d, ...departs) => spawnSync('node', [path.join(CORE, 'bin/decide.mjs'), '--title', 'T', '--requested-by', 'owner', '--decided-by', 'agent', '--context', 'c', '--options', 'a; b', '--outcome', 'a', '--reason', 'r', '--rule', 'x|agent', ...departs.flatMap(v => ['--departs', v])], { cwd: d, encoding: 'utf8' });
test('AC5: buddy decide refuses a malformed --departs in plain words and writes nothing', () => {
  for (const bad of ['DOR-3', `${DOR}:DOR-3`, '../../etc/hosts: localhost', '/etc/hosts: x']) {
    const d = withRules(); const r = decideCli(d, bad); assert.equal(r.status, 1, bad);
    assert.match(r.stderr, /not the form "<file>: <rule id>"/); assert.ok(!fs.existsSync(path.join(d, 'docs/decisions')), `${bad} wrote a record`);
  }
  const d = withRules(); assert.match(decideCli(d, `${DOR}: DOR-77`).stderr, /has no rule DOR-77/); assert.match(decideCli(d, 'docs/none.md: DOR-3').stderr, /no file docs\/none\.md/);
  assert.ok(!fs.existsSync(path.join(d, 'docs/decisions')));
});

test('AC5: a path with spaces and a Windows path are accepted, and the verifier accepts the record', () => {
  const d = withRules(); fs.copyFileSync(path.join(d, DOR), path.join(d, 'docs/standards/general/my ready.md'));
  assert.equal(decideCli(d, 'docs/standards/general/my ready.md: DOR-3').status, 0);
  assert.equal(decideCli(d, 'docs\\standards\\general\\definition-of-ready.md: DOR-3').status, 0);
  assert.deepEqual(verify([d]).problems, []); assert.deepEqual(loadBoard(d, NOW).departures.map(x => x.file).sort(), [DOR, 'docs/standards/general/my ready.md']);
});

test('AC5: a malformed record already written does not crash the board or the digest, and the verifier still flags it', () => {
  const d = withRules(); const bad = adr(d, 'Bad departure'); fs.writeFileSync(path.join(d, bad.file), fs.readFileSync(path.join(d, bad.file), 'utf8').replace(/^rules:/m, 'departs:\n  - DOR-3\nrules:'));   // as an older version or a hand edit left it
  const ok = adr(d, 'Good one', { departs: [`${DOR}: DOR-3`] });
  assert.equal(loadBoard(d, NOW).departures.length, 1); assert.equal(loadBoard(d, NOW).departures[0].id, ok.id);
  assert.match(digestText(digest(d, NOW)), /departures from must rules \(1\)/);
  assert.ok(verify([d]).problems.length > 0);
});

test('AC5 (D-2026-12-01-6eb3): buddy.md and the library guide say each library declares its departure clause, and that with none the owner may depart with an ADR', () => {
  // the departure clause moved with its text into agents/references/standards-and-departures.md (lighten-what-the-model-reads); buddy.md is checked below as before
  const ref = read('agents/references/standards-and-departures.md'); assert.match(ref, /the library's departure clause in its standards; with none, the owner may depart with an ADR/); assert.match(ref, /--departs/);
  const b = read('agents/buddy.md'); assert.match(b, /departs from a rule[^\n]*`buddy help standards`/);
  assert.doesNotMatch(b, /The owner may depart from any rule, even a `must` one/);
  assert.doesNotMatch(b, /never ask for examples for every criterion/, 'the Medium contradiction with DOR-3 is gone');
  const g = read('LIBRARY-GUIDE.md'); assert.doesNotMatch(g, /without the Standards Owner's decision/);
  assert.match(g, /library writes its \*\*departure clause\*\* in its standards/); assert.match(g, /a review afterwards/); assert.match(g, /a report before the change passes to test/); assert.match(g, /A library with no clause\*\*: the Product Owner may depart with a recorded ADR/);
  assert.match(read('../docs/guide/glossary.md'), /\*\*Departure from a rule\.\*\*/);
});

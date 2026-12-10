import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { startSlice, moveSlice, stepAddTo, stepSetIn, readSlice, screensAdd, divergenceAdd, divergenceDecide, acceptCard, howtoSet } from '../src/slicestore.mjs';
import { checkpoint, reviewerPrompt } from '../src/checkpoint.mjs';
import { draftOf, writeReading } from './_reading.helper.mjs';
import { draftManifest, confirmManifest, MANIFEST } from '../src/prototype.mjs';
import { resumeBrief, briefText } from '../src/resume.mjs';
import { verify } from '../src/verify.mjs';
import { toReady } from './_ready.helper.mjs';

// report-prototype-improvements: an improvement is reported and counts as accepted with the change; a divergence needs the owner; the reviewer may send a doubtful improvement to him.
const BIN = fileURLToPath(new URL('../bin/buddy.mjs', import.meta.url));
const G = (cwd, ...a) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', '-c', 'commit.gpgsign=false', ...a], { cwd, encoding: 'utf8', stdio: 'pipe' });
const HTML = `<section id="list"><h1>Reading list</h1><a href="#add">Add one</a></section><section id="add"><h2>Add a book</h2><a href="#list">Back</a></section>`;
const IMP = { screen: 'list', prototype: 'has no way to sort', built: 'sorts the list by title', why: 'a long list is hard to scan', kind: 'improvement', ifOtherwise: 'the list stays in the order the books were added' };
const DIV = { screen: 'add', prototype: 'saves with one button', built: 'asks to confirm first', why: 'a wrong tap lost a book' };
const canon = d => verify([path.join(d, 'docs')], { canonical: true }).problems;
const accept = (d, id) => moveSlice(d, id, 'accepted', { by: 'owner' });
function setup({ git = false } = {}) {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'pim-')); fs.mkdirSync(path.join(d, 'docs/inputs/prototype'), { recursive: true }); fs.writeFileSync(path.join(d, 'docs/inputs/prototype/index.html'), HTML);
  if (git) { G(d, 'init', '-q', '-b', 'main'); fs.writeFileSync(path.join(d, 'package.json'), JSON.stringify({ name: 'x', scripts: { validate: 'node -e "0"' } })); }
  writeReading(d, HTML); fs.writeFileSync(path.join(d, MANIFEST), confirmManifest(draftManifest(draftOf(HTML), { date: '2026-11-01' }), { all: true, date: '2026-11-01' }).text);
  if (git) { G(d, 'add', 'package.json', 'docs/inputs'); G(d, 'commit', '-qm', 'base'); }
  const s = startSlice({ repo: d, title: 'List and add books', request: 'r', criteria: ['Works'], excludes: ['Nothing beyond the criteria above'] }); screensAdd(d, s.id, ['list', 'add']); stepAddTo(d, s.id, 'Build');
  toReady(d, s.id); moveSlice(d, s.id, 'building'); stepSetIn(d, s.id, '1', true);
  return { d, id: s.id };
}
const deliver = (d, id, ...adds) => { for (const a of adds) divergenceAdd(d, id, a); moveSlice(d, id, 'delivered'); };

// AC1
test('the accept card shows the improvement and the divergence apart, each with what the prototype does, what was built and why', () => {
  const { d, id } = setup(); deliver(d, id, IMP, DIV); const card = acceptCard(d, id);
  const imp = card.indexOf('Improvements on your prototype (1)'), div = card.indexOf('needs your decision (1 to decide, 0 rejected)'); assert.ok(imp >= 0 && div > imp, card);
  const first = card.slice(imp, div), second = card.slice(div);
  assert.match(first, /V1  on screen list \[declared\]\n\s+the prototype has no way to sort\n\s+built: sorts the list by title\n\s+why: a long list is hard to scan/); assert.doesNotMatch(first, /V2/);
  assert.match(second, /V2  on screen add \[declared\]  DIVERGENCE[^\n]*\n\s+the prototype saves with one button\n\s+built: asks to confirm first\n\s+why: a wrong tap lost a book/); assert.doesNotMatch(second, /V1/);
});
test('declaring: an improvement must say what changes for the owner if he prefers the prototype, a divergence need not; the entry keeps it', () => {
  const { d, id } = setup(); const { ifOtherwise, ...bare } = IMP;
  assert.throws(() => divergenceAdd(d, id, bare), /an improvement is reported to the owner like an assumption.*--if-otherwise/); assert.throws(() => divergenceAdd(d, id, { ...bare, ifOtherwise: '  ' }), /--if-otherwise/);
  assert.equal(readSlice(d, id).data.divergences, undefined);
  divergenceAdd(d, id, IMP); divergenceAdd(d, id, DIV); const dv = readSlice(d, id).data.divergences; assert.equal(dv[0].if_otherwise, ifOtherwise); assert.equal('if_otherwise' in dv[1], false); assert.deepEqual(canon(d), []);
  const run = (...a) => spawnSync(process.execPath, [BIN, 'slice', 'divergence', ...a, '--repo', d], { encoding: 'utf8' });
  assert.equal(run('add', id, '--screen', 'list', '--prototype', 'p', '--built', 'b', '--why', 'w', '--kind', 'improvement').status, 1);
  const ok = run('add', id, '--screen', 'list', '--prototype', 'p', '--built', 'b', '--why', 'w', '--kind', 'improvement', '--if-otherwise', 'it stays as it was'); assert.equal(ok.status, 0, ok.stderr); assert.equal(readSlice(d, id).data.divergences[2].if_otherwise, 'it stays as it was');
  assert.match(briefText(resumeBrief(d, id, new Date().toISOString())), /V1 \(improvement, declared\).*if otherwise: the list stays in the order the books were added/);
});
// AC2
test('accepting the change accepts an improvement nobody decided, by silence, with its own mark; the card said what changes if he prefers the prototype', () => {
  const { d, id } = setup(); deliver(d, id, IMP); assert.match(acceptCard(d, id), /if you prefer the prototype's way: the list stays in the order the books were added/);
  accept(d, id); const v = readSlice(d, id).data.divergences[0];
  assert.equal(readSlice(d, id).data.status, 'accepted'); assert.equal(v.status, 'accepted'); assert.equal(v.decided.by, 'owner'); assert.equal(v.decided.channel, 'silence'); assert.match(v.decided.at, /^\d{4}-\d\d-\d\dT/);
  assert.deepEqual(canon(d), []);
});
test('an improvement the owner rejects goes back to Dev and stops the acceptance; one he accepted keeps his own mark', () => {
  const { d, id } = setup(); deliver(d, id, IMP, { ...IMP, screen: 'add' }); divergenceDecide(d, id, 'V1', 'reject', { by: 'owner' });
  assert.throws(() => accept(d, id), /1 departure\(s\) from the prototype were rejected: V1 on list/); moveSlice(d, id, 'rework');
  const x = setup(); deliver(x.d, x.id, IMP, { ...IMP, screen: 'add' }); divergenceDecide(x.d, x.id, 'V1', 'accept', { by: 'owner', channel: 'chat' }); accept(x.d, x.id);
  assert.deepEqual(readSlice(x.d, x.id).data.divergences.map(v => [v.id, v.decided.channel]), [['V1', 'chat'], ['V2', 'silence']]);
});
test('a change in pieces: accepting it accepts the improvements of its pieces by silence', () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'pip-')); fs.mkdirSync(path.join(d, 'docs/inputs/prototype'), { recursive: true }); fs.writeFileSync(path.join(d, 'docs/inputs/prototype/index.html'), HTML);
  writeReading(d, HTML); fs.writeFileSync(path.join(d, MANIFEST), confirmManifest(draftManifest(draftOf(HTML), { date: '2026-11-01' }), { all: true, date: '2026-11-01' }).text);
  const ch = startSlice({ repo: d, title: 'Reading list', request: 'r', criteria: ['Works'], excludes: ['Sharing'] });
  const p = startSlice({ repo: d, title: 'List books', request: 'r', criteria: ['Works'], excludes: ['Nothing beyond the criteria above'], inChange: ch.id }).id; screensAdd(d, p, ['list', 'add']);
  for (const to of ['ready', 'building']) { if (to === 'ready') toReady(d, p); else moveSlice(d, p, to); } divergenceAdd(d, p, IMP); moveSlice(d, p, 'delivered'); moveSlice(d, ch.id, 'delivered');
  assert.match(acceptCard(d, ch.id), /Improvements on your prototype \(1\)/); accept(d, ch.id);
  assert.equal(readSlice(d, p).data.divergences[0].decided.channel, 'silence'); assert.deepEqual(canon(d), []);
});
test('the verifier lets a silence mark stand only on an accepted improvement that says what changes for the owner', () => {
  const { d, id } = setup(); deliver(d, id, IMP, DIV); divergenceDecide(d, id, 'V2', 'accept', { by: 'owner' }); accept(d, id); assert.deepEqual(canon(d), []);
  const f = readSlice(d, id).file; const text = fs.readFileSync(f, 'utf8'); const probs = () => verify([path.join(d, 'docs')]).problems.map(p => p.message).join('\n');
  fs.writeFileSync(f, text.replace(/(id: V2[\s\S]*?channel: )cli/, '$1silence')); assert.match(probs(), /was accepted by silence, which only an improvement/);
});
// AC3
test('a divergence still needs the owner: the change cannot be accepted while it is undecided or rejected, even beside improvements', () => {
  const { d, id } = setup(); deliver(d, id, IMP, DIV); assert.throws(() => accept(d, id), /1 departure\(s\) from the prototype are not decided yet: V2 on add/);
  assert.equal(readSlice(d, id).data.divergences[0].status, 'declared');   // the refusal accepted nothing by silence
  divergenceDecide(d, id, 'V2', 'reject', { by: 'owner' }); assert.throws(() => accept(d, id), /1 departure\(s\) from the prototype were rejected: V2 on add/);
  const x = setup(); deliver(x.d, x.id, IMP, DIV); divergenceDecide(x.d, x.id, 'V2', 'accept', { by: 'owner' }); accept(x.d, x.id); assert.deepEqual(readSlice(x.d, x.id).data.divergences.map(v => v.status), ['accepted', 'accepted']);
});
test('records declared before this rule (no kind, or an improvement without its "if otherwise") still read and are treated as divergences', () => {
  const { d, id } = setup(); deliver(d, id, IMP, DIV); const f = readSlice(d, id).file;
  fs.writeFileSync(f, fs.readFileSync(f, 'utf8').replace(/    if_otherwise: .*\n/, '').replace(/    kind: divergence\n/, '')); assert.deepEqual(canon(d).filter(p => /schema|divergences/.test(JSON.stringify(p))), []);
  assert.match(acceptCard(d, id), /V1  on screen list \[declared\]  DIVERGENCE/); assert.match(acceptCard(d, id), /needs your decision \(2 to decide/);
  assert.throws(() => accept(d, id), /2 departure\(s\) from the prototype are not decided yet: V1 on list, V2 on add/);
});
// AC4
test('the reviewer is asked for each departure\'s kind and reason, reads the context for risk, and the answer is kept only for departures that exist', () => {
  const p = reviewerPrompt('req', 'diff', { screens: 'S', divergences: [{ id: 'V1', kind: 'improvement', screen: 'list', prototype: 'has no sort', built: 'sorts', why: 'scan', if_otherwise: 'stays as added' }] });
  assert.match(p, /\(improvement\) on `list`.*if the owner prefers the prototype's way: stays as added/); assert.match(p, /docs\/context\.md/); assert.match(p, /"doubtful_departures": \[\{"id": "V1"/); assert.match(p, /undeclared_divergences/);
  const { d, id } = setup({ git: true }); divergenceAdd(d, id, IMP); divergenceAdd(d, id, { ...IMP, screen: 'add' }); howtoSet(d, id, 'AC1', { steps: 'Open the list', expect: 'It is sorted' });
  fs.writeFileSync(path.join(d, 'books.js'), 'export const books = [];\n'); fs.writeFileSync(path.join(d, 'books.test.js'), "import assert from 'node:assert';\nassert.equal(1, 1);\n");
  const ok = { does_what_was_asked: true, weakens_or_hides_checks: false, unspecified_decisions: [], undeclared_divergences: [], details: 'fine' };
  const r = checkpoint({ repo: d, slice: id, human: true, review: () => ({ ...ok, doubtful_departures: [{ id: 'V1', why: 'it removes the search box' }, { id: 'V9', why: 'not declared' }, null] }) });
  assert.deepEqual(r.evidence.review.doubtful_departures, [{ id: 'V1', why: 'it removes the search box' }]);
  const x = setup({ git: true }); divergenceAdd(x.d, x.id, IMP); howtoSet(x.d, x.id, 'AC1', { steps: 'Open the list', expect: 'It is sorted' }); fs.writeFileSync(path.join(x.d, 'books.js'), 'export const books = [];\n');
  const clean = checkpoint({ repo: x.d, slice: x.id, human: true, review: () => ({ ...ok }) }); assert.deepEqual(clean.evidence.review.doubtful_departures, []);   // none doubted, none listed

});
test('a departure the reviewer doubts is shown as an exception and is never accepted by silence', () => {
  const { d, id } = setup(); divergenceAdd(d, id, IMP); divergenceAdd(d, id, { ...IMP, screen: 'add' }); moveSlice(d, id, 'delivered');
  const dir = path.join(path.dirname(readSlice(d, id).file), 'evidence'); fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'evidence-2026-12-01T000000Z-0001.json'), JSON.stringify({ when: '2026-12-01T00:00:00Z', slice: id, review: { doubtful_departures: [{ id: 'V1', why: 'it removes the search box' }] }, reasons: [] }));
  const card = acceptCard(d, id); assert.match(card, /Improvements on your prototype \(1\)/); assert.match(card, /V1  on screen list \[declared\]  EXCEPTION: declared as an improvement, but the independent reviewer does not accept it as one: it removes the search box/);
  assert.ok(card.indexOf('V2') < card.indexOf('needs your decision'));   // V2 stays among the improvements
  assert.throws(() => accept(d, id), /1 departure\(s\) from the prototype are not decided yet: V1 on list/); assert.equal(readSlice(d, id).data.divergences[1].status, 'declared');
  divergenceDecide(d, id, 'V1', 'accept', { by: 'owner' }); accept(d, id); assert.deepEqual(readSlice(d, id).data.divergences.map(v => [v.status, v.decided.channel]), [['accepted', 'cli'], ['accepted', 'silence']]);
});
// AC5
test('Dev and Buddy say it in plain words', () => {
  const root = path.join(path.dirname(BIN), '..');
  // how Dev declares a departure moved with its text into the hand-over of a change that covers screens (lighten-what-the-model-reads, row 4b of dev.md)
  const brief = { title: 'T', id: 't', kind: 'feat', status: 'building', age: '1 h', request: 'r', criteria: [], howto: [], steps: [], answered: [], decisions: [], workers: [], open: [], divergences: [], git: { changed: [] } };
  const dev = briefText({ ...brief, screens: { text: 'SCREENS' } }), buddy = fs.readFileSync(path.join(root, 'agents/buddy.md'), 'utf8');
  assert.match(dev, /--if-otherwise/); assert.match(dev, /accepted with the change unless he rejects it/);
  assert.match(fs.readFileSync(path.join(root, 'agents/dev.md'), 'utf8'), /declare every departure the moment you make it, as the hand-over says/);
  assert.match(buddy, /improvement/i); assert.match(buddy, /divergence|diverge/i);
});

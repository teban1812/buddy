import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { setup, run, clean, again } from './_checkpointslice.helper.mjs';
import { reviewerPrompt, reviewerVerdictSchema, ROUTING } from '../src/checkpoint.mjs';
import { reclassifyDecision, acceptCard, moveSlice, readSlice, startMilestone, moveChangeTo } from '../src/slicestore.mjs';
import { unspecifiedOf } from '../src/evidence.mjs';
import { loadBoard, boardText } from '../src/board.mjs';
import { milestoneReview } from '../src/review.mjs';

// raise-only-costly-decisions: only what is costly and the business's reaches the Product Owner; what contradicts his rules goes back to Dev;
// what is technical is settled, counted, and named when it could lose data; his answers hold.
const NOW = '2027-01-02T18:00:00Z';
const EXPOSED = 'A service whose exposure is unknown counts as internal';
const SAVES = 'Two people save at once and the second save waits';
const BACK = 'The Back button loses what was typed';
const owner = (text = EXPOSED) => ({ text, goes: 'owner', why: 'it could open an access', could_lose_data: false });
const settled = (text = SAVES, lose = true) => ({ text, goes: 'settled', why: 'technical, the safest option', could_lose_data: lose });
const defect = (text = BACK) => ({ text, goes: 'defect', why: 'his rule says it asks first', could_lose_data: true });
const said = (...list) => () => ({ ...clean(), unspecified_decisions: list });
const BIN = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'bin', 'buddy.mjs');
const cli = (d, ...a) => spawnSync(process.execPath, [BIN, ...a, '--repo', d], { encoding: 'utf8', cwd: d });
const deliver = (d, id) => { if (readSlice(d, id).data.status !== 'delivered') moveSlice(d, id, 'delivered'); };
const board = d => boardText(loadBoard(d, NOW));

test('AC1, AC2, AC4, AC5: the reviewer is given the wording the owner approved, with its examples, and the schema asks where each decision goes', () => {
  for (const p of [reviewerPrompt('req', 'diff'), reviewerPrompt('req', 'diff', { screens: 'S', divergences: [] })]) assert.ok(p.includes(ROUTING));
  for (const re of [/a service whose exposure is unknown counts as internal/, /two saves at once[^.]*is settled with the safest option even when data could be lost/, /deleting a service loses its comments for good/,
    /a list slower as it grows, more storage, a new error code, an internal change only the application uses/, /when what was built is not that safest option it is a "defect"/,
    /A general rule that only reaches the case by inference does not answer it/, /the written decision counts and the case is a "defect"/, /only when keeping his rule has a cost he did not know/, /never the tester/]) assert.match(ROUTING, re);
  const item = reviewerVerdictSchema().properties.unspecified_decisions.items;
  assert.deepEqual(item.required, ['text', 'goes', 'why', 'could_lose_data']); assert.deepEqual(item.properties.goes.enum, ['owner', 'defect', 'answered', 'settled']);
});

test('AC3, AC7: one read as already decided that could lose data is named too, with what decided it, so that a wrong reading is seen', () => {
  const { d, id } = setup(); run(d, id, { review: said({ text: 'Deleting a service drops its answers', goes: 'answered', why: 'AC5 says it leaves the review', could_lose_data: true }) });
  deliver(d, id); const card = acceptCard(d, id);
  assert.match(card, /Of those, 1 could lose data; say if you want one changed:\n  1\. Deleting a service drops its answers \(already decided: AC5 says it leaves the review\)\n/);
});

test('AC1, AC3: only what is the owner\'s reaches him; what is settled is counted, and what could lose data is named so that he can change it', () => {
  const { d, id } = setup(); const r = run(d, id, { review: said(owner(), settled(), settled('A new error code', false), { text: 'Dates are shown as he decided', goes: 'answered', why: 'his decision', could_lose_data: false }) });
  assert.deepEqual(r.evidence.reasons, [`costly decision nobody specified: ${EXPOSED}`]);
  const b = board(d); assert.match(b, new RegExp(`decide: ${EXPOSED}`)); assert.doesNotMatch(b, /decide: Two people save|decide: A new error/);
  const card = acceptCard(d, id);
  assert.match(card, new RegExp(`for you to decide \\(1\\):\\n  1\\. ${EXPOSED}`));
  assert.match(card, /Settled without you, decided while building: 3\. Recorded in the change's view; nothing to confirm\./);
  assert.match(card, new RegExp(`Of those, 1 could lose data; say if you want one changed:\\n  2\\. ${SAVES}\\n`)); assert.doesNotMatch(card, /A new error code/);
  assert.equal(reclassifyDecision(d, id, 2, 'changes', { by: 'owner' }).answer, 'changes', 'he can change one that was settled');
});

test('AC4: what contradicts his rule goes back to Dev with what it contradicts, and is not asked to him', () => {
  const { d, id } = setup(); const r = run(d, id, { review: said(defect()) });
  assert.equal(r.decision, 'NEEDS_HUMAN');
  assert.deepEqual(r.evidence.reasons, [`goes back to Dev, it contradicts what was decided (not a question for you): ${BACK} (his rule says it asks first)`]);
  assert.match(r.text, new RegExp(`\\(defect, back to Dev\\) ${BACK}`));
  assert.doesNotMatch(board(d), /decide: The Back button/);
  const card = acceptCard(d, id); assert.match(card, new RegExp(`Going back to Dev, not asked to you[^\\n]*\\(1\\):\\n  ${BACK} \\(his rule says it asks first\\)`));
  assert.doesNotMatch(card, /for you to decide|Settled without you|Nothing was assumed/);
});

test('AC8: a decision with no place is a finding that names it, never counted as settled; the older forms are read as before', () => {
  const { d, id } = setup(); const r = run(d, id, { review: said({ text: 'The export keeps every column' }, { text: 'Old and costly', costly: true }, { text: 'Old and cheap', costly: false }, 'Older still') });
  assert.deepEqual(r.evidence.reasons, ['decision the reviewer did not place (not counted as settled): The export keeps every column', 'costly decision nobody specified: Old and costly']);
  const card = acceptCard(d, id); assert.match(card, /did not say where these go, so they are not counted as settled \(1\):\n  The export keeps every column/);
  assert.match(card, /decided while building: 2\./);
  assert.deepEqual(unspecifiedOf(r.evidence).map(x => [x.kind, x.costly]), [['unplaced', false], ['owner', true], ['settled', false], ['settled', false]]);
  assert.deepEqual(unspecifiedOf({ review: { unspecified_decisions: [{ text: 'x', goes: 'somewhere' }] } }).map(x => x.kind), ['unplaced']);
});

test('AC5: stays and changes are the owner\'s, recorded apart from «it was not costly», with their text, and the record is valid', () => {
  const { d, id } = setup(); run(d, id, { review: said(owner(), owner('A second rule')) });
  let c = cli(d, 'slice', 'decision', id, '1', 'stays'); assert.equal(c.status, 1); assert.match(c.stderr, /only the owner says a decision stays: add --by owner/);
  assert.throws(() => reclassifyDecision(d, id, 1, 'changes', { by: 'buddy' }), /--by takes only owner/);
  c = cli(d, 'slice', 'decision', id, '1', 'stays', '--by', 'owner'); assert.equal(c.status, 0, c.stderr); assert.match(c.stdout, new RegExp(`the owner says it stays: ${EXPOSED}`));
  assert.deepEqual(readSlice(d, id).data.reclassified.map(({ at, evidence, ...x }) => x), [{ n: 1, costly: true, answer: 'stays', text: EXPOSED, by: 'owner' }]);
  const v = spawnSync(process.execPath, [BIN, 'verify', 'docs/buddy'], { encoding: 'utf8', cwd: d }); assert.equal(v.status, 0, v.stdout + v.stderr);
  const b = board(d); assert.doesNotMatch(b, new RegExp(EXPOSED)); assert.match(b, /decide: A second rule/);
  const card = acceptCard(d, id); assert.match(card, new RegExp(`You decided these stay \\(1\\):\\n  ${EXPOSED}`)); assert.doesNotMatch(card, new RegExp(`1\\. ${EXPOSED}`));
});

test('AC5: what he answered does not come back: the reviewer is told, and a review that lists it again does not ask it; a lowered one is no answer', () => {
  const { d, id } = setup(); const list = said(owner(), owner('A second rule'), owner('A third rule'));
  run(d, id, { review: list });
  reclassifyDecision(d, id, 1, 'stays', { by: 'owner' }); reclassifyDecision(d, id, 2, 'changes', { by: 'owner' }); reclassifyDecision(d, id, 3, 'cheap', { by: 'owner' });
  fs.writeFileSync(path.join(d, 'thing.js'), 'export const x = 2;\n');   // other code: a fresh review
  let seen = ''; again(d, id); const r = run(d, id, { id: 'two', review: p => { seen = p; return list(); } });
  assert.match(seen, new RegExp(`already answered that these stay[^\\n]*\\n  - ${EXPOSED}\\n`));
  assert.match(seen, /asked to change these[^\n]*\n  - A second rule\n/); assert.doesNotMatch(seen, /- A third rule/, 'lowered to cheap is not «it stays»');
  assert.deepEqual(r.evidence.reasons, ['you asked to change this, so it goes back to Dev: A second rule', 'costly decision nobody specified: A third rule']);
  assert.doesNotMatch(acceptCard(d, id), new RegExp(`1\\. ${EXPOSED}`));
});

test('AC5: what he asked to change holds the acceptance until a review no longer finds it; a check that did not review releases nothing', () => {
  const { d, id } = setup(); run(d, id, { review: said(owner()) }); reclassifyDecision(d, id, 1, 'changes', { by: 'owner' });
  deliver(d, id);
  assert.match(board(d), new RegExp(`try and accept: [^\\n]*you asked to change "${EXPOSED}", so it goes to rework`)); assert.doesNotMatch(board(d), new RegExp(`decide: ${EXPOSED}`));
  const card = acceptCard(d, id); assert.match(card, new RegExp(`You asked to change these: work to do \\(1\\):\\n  ${EXPOSED}`)); assert.match(card, /Not ready to accept/); assert.match(card, /Do not accept yet/);
  assert.throws(() => moveSlice(d, id, 'accepted', { by: 'owner' }), new RegExp(`you asked to change something[^]*"${EXPOSED}"[^]*goes to rework`));
  again(d, id); fs.writeFileSync(path.join(d, 'thing.js'), 'export const x = 2;\n');
  run(d, id, { id: 'red', review: () => ({ ...clean(), does_what_was_asked: null, details: 'no verdict' }) }); deliver(d, id);
  assert.throws(() => moveSlice(d, id, 'accepted', { by: 'owner' }), /you asked to change/);
  again(d, id); run(d, id, { id: 'done' }); deliver(d, id);
  assert.doesNotThrow(() => moveSlice(d, id, 'accepted', { by: 'owner' }));
});

test('AC4, AC5: the milestone review says a defect goes back to Dev and no longer asks what stays', () => {
  const { d, id } = setup(); const m = startMilestone({ repo: d, title: 'First delivery', request: 'It works' }); moveChangeTo(d, id, m.id);
  run(d, id, { review: said(owner(), defect()) }); reclassifyDecision(d, id, 1, 'stays', { by: 'owner' });
  const t = milestoneReview(d, m.id);
  assert.match(t, new RegExp(`goes back to Dev[^\\n]*${BACK}`)); assert.doesNotMatch(t, /costly decision nobody specified/);
});

// AC6: the rules in one line
const STD = '| Id | Zone | Rule | Applies when | Checked by | Prevents |\n| :-- | :-- | :-- | :-- | :-- | :-- |\n';
const rules = n => STD + Array.from({ length: n }, (_, i) => `| QLT-${i + 1} | must | Rule number ${i + 1}. | always | reviewer | x |\n`).join('');
const withRules = (d, n) => { fs.mkdirSync(path.join(d, 'docs/standards/general'), { recursive: true }); fs.writeFileSync(path.join(d, 'docs/standards/general/standards.md'), rules(n)); };
const answers = (n, over = {}) => Array.from({ length: n }, (_, i) => ({ id: `QLT-${i + 1}`, answer: 'met', why: 'holds', ...over[`QLT-${i + 1}`] }));

test('AC6: «74 rules checked, all met» is one line, not 74; only what is not met is listed, and the whole list is in the view', () => {
  const a = setup(); withRules(a.d, 74); run(a.d, a.id, { review: () => ({ ...clean(), rules: answers(74) }) });
  const card = acceptCard(a.d, a.id);
  assert.match(card, new RegExp(`\\n74 rules checked, all met\\. The whole list: buddy view ${a.id} --text\\n`)); assert.doesNotMatch(card, /QLT-7\b/);
  const v = cli(a.d, 'view', a.id, '--text'); assert.equal(v.status, 0, v.stderr); assert.match(v.stdout, /Rules checked \(74\):/); assert.match(v.stdout, /QLT-74 {2}met: holds {3}\(Rule number 74\.\)/);
  const b = setup(); withRules(b.d, 4); run(b.d, b.id, { review: () => ({ ...clean(), rules: answers(3, { 'QLT-2': { answer: 'not met', why: 'no test' }, 'QLT-3': { answer: 'does not apply', why: 'no data' } }) }) });
  const other = acceptCard(b.d, b.id);
  assert.match(other, /\n3 rules apply: 1 met, 1 not met, 1 not answered; 1 more does not apply\. The whole list: [^\n]*\n {2}QLT-2 {2}not met: no test[^\n]*\n {2}QLT-4 {2}not answered/);
  assert.doesNotMatch(other, /\n {2}QLT-1 |\n {2}QLT-3 /);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { startMilestone, startSlice, moveSlice, readSlice, recordVerification, acceptCard } from '../src/slicestore.mjs';
import { readRules, verificationOf, definitionWarnings } from '../src/rules.mjs';
import { milestoneCard } from '../src/startcard.mjs';
import { loadBoard, boardText } from '../src/board.mjs';
import { runSuite } from '../src/suite.mjs';
import { decideV0 } from '../src/decide.mjs';
import { verify } from '../src/verify.mjs';

// record-milestone-verification-items (R362): the milestone items of the library's Definition of Done become a milestone's named verification, kept in its record
// when it is planned, filled from the evidence that already exists (the suite's run, the QA reports, the client's sign-off) or the owner's word; an item with no
// evidence is open, a milestone with one open does not look done, and only a mandatory one stops its acceptance unless the owner departs from it.
const BUDDY = fileURLToPath(new URL('../bin/buddy.mjs', import.meta.url));
const REPO = fileURLToPath(new URL('../..', import.meta.url));
const G = (cwd, ...a) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...a], { cwd, encoding: 'utf8', stdio: 'pipe' });
const HEAD = '| Id | Zone | Rule | Scope | Applies when | Checked by | Evidence | Prevents |\n| :-- | :-- | :-- | :-- | :-- | :-- | :-- | :-- |\n';
const row = (id, zone, text, scope, ev, when = 'always') => `| ${id} | ${zone} | ${text} | ${scope} | ${when} | reviewer | ${ev} | a problem |\n`;
// a library's five, as it would name them
const DOD = HEAD + row('DOD-1', 'must', 'Each criterion is met.', 'change', '')
  + row('DOD-M1', 'must', 'The pipeline is green.', 'milestone', 'suite') + row('DOD-M2', 'must', 'The QA audit ran.', 'milestone', 'qa')
  + row('DOD-M3', 'must', 'The independent review of the whole delivery.', 'milestone', '') + row('DOD-M4', 'prefer', "The client's tests.", 'milestone', 'uat')
  + row('DOD-M5', 'must', 'The XYZ-3 review.', 'milestone', '') + row('DOD-M6', 'must', 'A fix milestone is retested.', 'milestone', '', 'kind: fix');
const goal = { criteria: ['Works'], excludes: ['Nothing beyond the criteria above'] };
function project({ git = true } = {}) {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'mver-'));
  fs.mkdirSync(path.join(d, 'docs', 'standards', 'general'), { recursive: true }); fs.writeFileSync(path.join(d, 'docs', 'standards', 'general', 'definition-of-done.md'), DOD);
  if (git) { G(d, 'init', '-q', '-b', 'main'); fs.writeFileSync(path.join(d, 'package.json'), JSON.stringify({ name: 'x', scripts: { validate: 'node -e "0"' } })); G(d, 'add', '-A'); G(d, 'commit', '-qm', 'base'); }
  const m = startMilestone({ repo: d, title: 'Release 1', name: 'r1', request: 'Ship it', ...goal });
  return { d, m };
}
const planned = o => { moveSlice(o.d, 'r1', 'ready'); moveSlice(o.d, 'r1', 'building'); return o; };
const byId = (items, id) => items.find(i => i.id === id);
const accepted = d => { const c = startSlice({ repo: d, title: 'Add it', request: 'r', ...goal, milestone: 'r1' }); moveSlice(d, c.id, 'abandoned'); moveSlice(d, 'r1', 'delivered'); return c; };

test('AC1: when a milestone is planned, the milestone items of the definition of done that apply become its named verification in its record, shown on its card', () => {
  const { d } = planned(project());
  const v = readSlice(d, 'r1').data.verification;
  assert.deepEqual(v.map(i => i.id), ['DOD-M1', 'DOD-M2', 'DOD-M3', 'DOD-M4', 'DOD-M5'], 'the five milestone items, kept in the record');
  assert.ok(!v.some(i => i.id === 'DOD-1'), 'an item for a change is not a milestone item');
  assert.ok(!v.some(i => i.id === 'DOD-M6'), 'the example that does not meet it: an item that does not apply to the milestone is not one of its items');
  const card = milestoneCard(d, 'r1');
  assert.match(card, /Its verification \(0 of 5 done\):/);
  for (const t of ['The pipeline is green.', 'The QA audit ran.', 'The independent review of the whole delivery.', "The client's tests.", 'The XYZ-3 review.']) assert.ok(card.includes(t), t);
  assert.deepEqual(verify([path.join(d, 'docs')], { canonical: true }).problems, []);
  // the items stay as they were planned when the library changes later
  fs.writeFileSync(path.join(d, 'docs', 'standards', 'general', 'definition-of-done.md'), HEAD + row('DOD-M9', 'must', 'Something new.', 'milestone', ''));
  assert.deepEqual(verificationOf(d, readSlice(d, 'r1')).map(i => i.id), ['DOD-M1', 'DOD-M2', 'DOD-M3', 'DOD-M4', 'DOD-M5']);
});

test('a suite run from before the milestone was planned does not fill its suite item (trial 3)', () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'mver-')); fs.mkdirSync(path.join(d, 'docs', 'standards', 'general'), { recursive: true });
  fs.writeFileSync(path.join(d, 'docs', 'standards', 'general', 'definition-of-done.md'), DOD);
  G(d, 'init', '-q', '-b', 'main'); fs.writeFileSync(path.join(d, 'package.json'), JSON.stringify({ name: 'x', scripts: { validate: 'node -e "0"' } })); G(d, 'add', '-A'); G(d, 'commit', '-qm', 'base');
  assert.equal(runSuite({ repo: d, now: () => new Date(Date.now() - 60000) }).passed, true);   // a minute before the milestone, on the same code
  startMilestone({ repo: d, title: 'Release 1', name: 'r1', request: 'Ship it', ...goal });
  const s = byId(verificationOf(d, readSlice(d, 'r1')), 'DOD-M1'); assert.equal(s.done, false); assert.equal(s.filled, undefined);
  assert.equal(runSuite({ repo: d }).passed, true);
  assert.equal(byId(verificationOf(d, readSlice(d, 'r1')), 'DOD-M1').done, true, 'a run after it was planned fills it');
});
test('the board asks for the state of the suite once, however many milestones are open: each reading of the whole tree took 10 s on a busy machine (2027-01-01)', () => {
  const o = planned(project()); const { d } = o;
  startMilestone({ repo: d, title: 'Release 2', name: 'r2', request: 'Ship more', ...goal });
  assert.equal(runSuite({ repo: d }).passed, true);
  const trace = path.join(d, '..', `${path.basename(d)}-trace.txt`); const was = process.env.GIT_TRACE2_EVENT;
  let b; process.env.GIT_TRACE2_EVENT = trace; try { b = loadBoard(d); } finally { if (was === undefined) delete process.env.GIT_TRACE2_EVENT; else process.env.GIT_TRACE2_EVENT = was; }
  const adds = fs.readFileSync(trace, 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l)).filter(e => e.event === 'start' && e.argv.includes('add'));
  assert.equal(adds.length, 1, 'the working tree is read once');
  for (const id of ['r1', 'r2']) assert.ok(!b.milestones.find(m => m.id === id).verification.open.some(i => i.id === 'DOD-M1'), `${id}: the suite is seen as passed`);
});
test('AC2: each item is filled from the evidence that exists, with who, when, its result and where; an item with no evidence shows as open', () => {
  const o = planned(project()); const { d } = o;
  let v = verificationOf(d, readSlice(d, 'r1'));
  assert.ok(v.every(i => !i.done && !i.filled), 'nothing ran yet: every item is open');
  assert.equal(runSuite({ repo: d }).passed, true);
  const c = startSlice({ repo: d, title: 'Add it', request: 'r', ...goal, milestone: 'r1' });
  fs.mkdirSync(path.join(path.dirname(c.file), 'qa')); fs.writeFileSync(path.join(path.dirname(c.file), 'qa', 'report.md'), '# QA audit: Add it (add-it), 2026-12-08\n\n## Findings\n\n### [High] A broken button\n\n### [Note] A hunch\n');
  v = verificationOf(d, readSlice(d, 'r1'));
  const suite = byId(v, 'DOD-M1'); assert.equal(suite.done, true); assert.equal(suite.filled.who, 'a program (buddy suite)'); assert.match(suite.filled.at, /^\d{4}-/); assert.match(suite.filled.where, /evidence-.*suite\.json/);
  const qa = byId(v, 'DOD-M2'); assert.equal(qa.done, true); assert.equal(qa.filled.at, '2026-12-08'); assert.equal(qa.filled.result, '1 report, 1 problem found'); assert.match(qa.filled.where, /changes\/[^/]+-add-it\/qa\/report\.md$/);
  assert.equal(byId(v, 'DOD-M4').done, false, "the example that does not meet it: the client's tests, with no sign-off, are open");
  fs.mkdirSync(path.join(d, 'docs', 'review', 'r1'), { recursive: true }); const signOff = t => fs.writeFileSync(path.join(d, 'docs', 'review', 'r1', 'uat-sign-off.md'), `# Sign-off\n\n- **Who tested:** Ana, 2026-12-01\n${t}`);
  const uatNow = () => byId(verificationOf(d, readSlice(d, 'r1')), 'DOD-M4');
  signOff('- **Client decision:** approved, Ana (Acme), 2026-12-09\n');
  const uat = uatNow(); assert.equal(uat.done, true); assert.equal(uat.filled.at, '2026-12-09'); assert.equal(uat.filled.where, 'docs/review/r1/uat-sign-off.md'); assert.equal(uat.filled.result, 'approved: Ana (Acme), 2026-12-09');
  // the example that does not meet it: the value says rejected, whatever language its free text is in
  signOff('- **Client decision:** rejected: Rechazado por Noé el 2026-12-09, los totales no cuadran\n');
  const no = uatNow(); assert.equal(no.done, false); assert.equal(no.filled.ok, false); assert.equal(no.filled.result, 'rejected: Rechazado por Noé el 2026-12-09, los totales no cuadran');
  assert.match(milestoneCard(d, 'r1'), /DOD-M4 {2}NOT MET {2}The client's tests\.\n {8}the client, by your word, 2026-12-09: rejected: Rechazado por Noé/);
  // a sign-off without the value stays open, even if its free text reads as an approval: no program guesses what a text means
  signOff('- **Client approval:** Aprobado por Noé, 2026-12-09\n');
  const none = uatNow(); assert.equal(none.done, false); assert.equal(none.filled.result, "the client's decision is not recorded as approved or rejected: Buddy asks the owner");
  assert.match(milestoneCard(d, 'r1'), /DOD-M4 {2}OPEN {2}The client's tests\.\n {8}the client, by your word, [^:]+: the client's decision is not recorded/);
  const card = milestoneCard(d, 'r1');
  assert.match(card, /DOD-M2 {2}done, mandatory {2}The QA audit ran\.\n {8}the QA audit, 2026-12-08: 1 report, 1 problem found; evidence: docs\/buddy\/milestones\/[^\n]+qa\/report\.md/);
  assert.match(card, /DOD-M3 {2}OPEN, mandatory {2}The independent review of the whole delivery\./);
});

test('AC3: with an open item the milestone does not show as done; a mandatory one stops its acceptance, an optional one does not', () => {
  const { d } = planned(project()); accepted(d);
  const b = loadBoard(d, new Date().toISOString());
  assert.deepEqual(b.milestones[0].verification, { done: 0, total: 5, open: ['DOD-M1', 'DOD-M2', 'DOD-M3', 'DOD-M4', 'DOD-M5'].map(id => ({ id, text: byId(readSlice(d, 'r1').data.verification, id).text, must: id !== 'DOD-M4' })) });
  assert.match(boardText(b), /\n {2}verification: 0 of 5 done · open: DOD-M1 \(mandatory\), DOD-M2 \(mandatory\), DOD-M3 \(mandatory\), DOD-M4, DOD-M5 \(mandatory\)\n/);
  assert.equal(runSuite({ repo: d }).passed, true);
  assert.throws(() => moveSlice(d, 'r1', 'accepted', { by: 'owner' }), e => /3 mandatory item\(s\) of its verification are open: DOD-M2 The QA audit ran\./.test(e.message) && !/DOD-M4|DOD-M1/.test(e.message) && /buddy milestone verify r1 <item>/.test(e.message));
  for (const id of ['DOD-M2', 'DOD-M3', 'DOD-M5']) recordVerification(d, 'r1', id, { found: 'it held', where: 'the delivery of r1', by: 'owner' });
  assert.match(boardText(loadBoard(d, new Date().toISOString())), /verification: 4 of 5 done · open: DOD-M4\n/);
  assert.equal(moveSlice(d, 'r1', 'accepted', { by: 'owner' }).data.status, 'accepted', "the example that meets it: only the client's tests, not mandatory, are open");
  const after = loadBoard(d, new Date().toISOString());
  assert.match(boardText(after), /MILESTONE {2}r1 {2}Release 1 {2}· accepted, its verification open\n/, 'accepted with an item open, it does not show as done');
  assert.deepEqual(verify([path.join(d, 'docs')], { canonical: true }).problems, []);
});

test('AC3: the owner departs from a mandatory item with a recorded reason, and the milestone is accepted', () => {
  const { d } = planned(project({ git: false })); accepted(d);   // a project with no test suite: the suite's item is met as at acceptance, nothing to run
  assert.match(byId(verificationOf(d, readSlice(d, 'r1')), 'DOD-M1').filled.result, /the project has no test suite/);
  for (const id of ['DOD-M2', 'DOD-M3']) recordVerification(d, 'r1', id, { found: 'ok', where: 'here', by: 'owner' });
  assert.throws(() => moveSlice(d, 'r1', 'accepted', { by: 'owner' }), /1 mandatory item\(s\) of its verification are open: DOD-M5 The XYZ-3 review\./);
  decideV0({ title: 'No XYZ-3 review for r1', requested_by: 'owner', decided_by: 'human', slice: 'r1', context: 'c', options: 'a; b', outcome: 'a', reason: 'the client waived it', rules: [{ text: 'x', origin: 'human' }], departs: ['docs/standards/general/definition-of-done.md: DOD-M5'] }, d);
  assert.match(milestoneCard(d, 'r1'), /DOD-M5 {2}open, you departed from it \[D-[^\]]+\], mandatory/);
  assert.equal(moveSlice(d, 'r1', 'accepted', { by: 'owner' }).data.status, 'accepted');
  assert.match(acceptCard(d, 'r1'), /Its verification \(3 of 5 done\):/);
});

test('AC2: an item the owner records as not met stays open; the record keeps who, when, what he found and where', () => {
  const { d } = planned(project());
  assert.throws(() => recordVerification(d, 'r1', 'DOD-M3', { found: 'x', where: 'y' }), /only the Product Owner records/);
  assert.throws(() => recordVerification(d, 'r1', 'DOD-1', { found: 'x', where: 'y', by: 'owner' }), /DOD-1 is not an item of the verification of Release 1 \[r1\]: DOD-M1, DOD-M2/);
  assert.throws(() => recordVerification(d, 'r1', 'DOD-M3', { found: 'x', by: 'owner' }), /where the evidence is/);
  recordVerification(d, 'r1', 'DOD-M3', { found: 'two screens break on a phone', where: 'the review of 2026-12-09', failed: true, by: 'owner' });
  const i = byId(verificationOf(d, readSlice(d, 'r1')), 'DOD-M3');
  assert.equal(i.done, false); assert.deepEqual({ ...i.filled, at: 'x' }, { who: 'owner', at: 'x', result: 'two screens break on a phone', where: 'the review of 2026-12-09', ok: false, channel: 'cli' });
  assert.match(milestoneCard(d, 'r1'), /DOD-M3 {2}NOT MET, mandatory/);
});

test('AC1: an Evidence word Buddy does not read is warned of, and its item is filled by the owner\'s word', () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'mver-')); fs.mkdirSync(path.join(d, 'docs', 'standards'), { recursive: true });
  fs.writeFileSync(path.join(d, 'docs', 'standards', 'definition-of-done.md'), HEAD + row('DOD-M1', 'must', 'Something.', 'milestone', 'jira'));
  assert.match(definitionWarnings(readRules(d)).join('\n'), /DOD-M1 is filled from "jira", which Buddy does not read \(suite, qa, uat\)/);
});

test("AC4: in Buddy's own repository a milestone's verification includes being tried on a real case, filled with the project used and what the owner found", { skip: fs.existsSync(path.join(REPO, 'docs', 'standards', 'general', 'definition-of-done.md')) ? false : "the workshop's own records are not in the public copy" }, () => {
  const own = readRules(REPO).filter(r => r.def === 'done' && r.scope === 'milestone');
  const real = own.find(r => /real case/.test(r.text)); assert.ok(real, 'the real-case item is in Buddy\'s own definition of done');
  assert.equal(real.zone, 'must'); assert.deepEqual(real.by, ['owner']); assert.match(real.text, /R362/);
  // in a copy of that definition, the owner's word fills it through the command
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'mver-')); fs.mkdirSync(path.join(d, 'docs', 'standards', 'general'), { recursive: true });
  fs.copyFileSync(path.join(REPO, real.file), path.join(d, real.file));
  startMilestone({ repo: d, title: 'Buddy 9', name: 'v9', request: 'Better', ...goal }); moveSlice(d, 'v9', 'ready');
  const r = spawnSync(process.execPath, [BUDDY, 'milestone', 'verify', 'v9', real.id, '--found', 'the board told the truth on every change', '--where', "a client's test project", '--by', 'owner', '--repo', d], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr); assert.match(r.stdout, new RegExp(`${real.id} of v9 recorded as met`));
  assert.match(milestoneCard(d, 'v9'), new RegExp(`${real.id} {2}done, mandatory {2}Buddy was tried on a real case[^\\n]*\\n {8}owner, \\d{4}-\\d{2}-\\d{2}: the board told the truth on every change; evidence: a client's test project`));
  const no = spawnSync(process.execPath, [BUDDY, 'milestone', 'verify', 'v9', real.id, '--found', 'x', '--where', 'y', '--repo', d], { encoding: 'utf8' });
  assert.notEqual(no.status, 0, 'the example that does not meet it: without the owner\'s word it is not recorded'); assert.match(no.stderr, /only the Product Owner/);
});

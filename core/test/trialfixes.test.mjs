import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { readRules } from '../src/rules.mjs';
import { startSlice, startMilestone, moveSlice, readSlice, acceptCard, changeDirOf } from '../src/slicestore.mjs';
import { createBatch, writeBatchFile } from '../src/queue.mjs';
import { loadBoard, boardText, boardHtml, nowLine } from '../src/board.mjs';
import { withWays } from './_ready.helper.mjs';
import { tryCopy, tryCopyText } from '../src/proc.mjs';

// fix-what-the-trial-found: what the trial of 0.7.0 on a throwaway project found (docs/research/2026-12-10-trial-0-7-0-findings.md).
const G = (d, ...a) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...a], { cwd: d, encoding: 'utf8', stdio: 'pipe' });
const HEAD = '| Id | Zone | Rule | Checked by | Prevents |\n| :-- | :-- | :-- | :-- | :-- |\n';
const DOR = HEAD
  + '| DOR-1 | must | The change has criteria. | program: Buddy\'s ready rule; Buddy, while the change refines | x |\n'
  + '| DOR-3 | must | A criterion about money carries an example with numbers. | Buddy, while the change refines | x |\n'
  + '| DOR-5 | must | Where the data comes from is known. | Buddy, while the change refines | x |\n'
  + '| DOR-6 | must | Buddy asked about duplicates, ranges, meanings and states. | owner, when the change is made ready, after Buddy asked while it refined | x |\n';
function refining() {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'trial-')); G(d, 'init', '-q', '-b', 'main');
  fs.mkdirSync(path.join(d, 'docs', 'standards', 'general'), { recursive: true }); fs.writeFileSync(path.join(d, 'docs/standards/general/definition-of-ready.md'), DOR);
  const s = startSlice({ repo: d, title: 'Charge the fee', request: 'Charge a fee', criteria: ['The fee is charged'], excludes: ['Nothing beyond the criteria above'] }); withWays(d, s.id);
  return { d, id: s.id };
}

// AC1: once the owner gave the go-ahead, a ready rule Buddy checks himself is recorded as met by Buddy, with what he checked, and never waits for the owner
const CHECKED = 'AC1 carries an example with numbers; the fee comes from the price list';
test('AC1: an item whose Checked by says Buddy, and not the owner, is one Buddy checks himself', () => {
  const r = readRules(refining().d); const one = id => r.find(x => x.id === id);
  assert.equal(one('DOR-3').buddy, true); assert.equal(one('DOR-5').buddy, true);
  assert.equal(one('DOR-6').buddy, undefined, 'the owner checks it, even if Buddy asked first');
});
const noOwnerItem = d => { const f = path.join(d, 'docs/standards/general/definition-of-ready.md'); fs.writeFileSync(f, fs.readFileSync(f, 'utf8').replace(/\| DOR-6 .*\n/, '')); };
test('AC1, the example that meets it: Buddy records his items met, with what he checked, without the owner\'s word, and the change is ready', () => {
  const { d, id } = refining(); noOwnerItem(d);
  assert.equal(moveSlice(d, id, 'ready', { met: ['DOR-3', 'DOR-5'], checked: CHECKED }).data.status, 'ready');
  assert.deepEqual(readSlice(d, id).data.ready_met, ['DOR-3', 'DOR-5'].map(i => ({ id: i, by: 'buddy', checked: CHECKED })));
});
test('AC1, the example that does not meet it: before, an item Buddy checks himself waited for the owner\'s word; now the refusal says Buddy records it, and the owner\'s apart', () => {
  const { d, id } = refining();
  assert.throws(() => moveSlice(d, id, 'ready'), e => e.message.includes(`buddy move ${id} ready --met DOR-3,DOR-5 --checked "<what you checked>"`) && e.message.includes(`buddy move ${id} ready --met DOR-6 --by owner`)
    && e.message.includes('both in one move: --met DOR-3,DOR-5,DOR-6 --checked "<what you checked>" --by owner'));
  assert.throws(() => moveSlice(d, id, 'ready', { met: ['DOR-6'], checked: 'I asked' }), /only the Product Owner confirms an item of the Definition of Ready is met \(--met <ids> --by owner\): DOR-6 is his/);
  assert.throws(() => moveSlice(d, id, 'ready', { met: ['DOR-3', 'DOR-5'] }), /say what you checked/);
  assert.equal(readSlice(d, id).data.status, 'refining');
  moveSlice(d, id, 'ready', { met: ['DOR-3', 'DOR-5', 'DOR-6'], checked: CHECKED, by: 'owner' });
  assert.deepEqual(readSlice(d, id).data.ready_met, [{ id: 'DOR-3', by: 'buddy', checked: CHECKED }, { id: 'DOR-5', by: 'buddy', checked: CHECKED }, 'DOR-6'], 'each recorded as who met it');
});
test('AC1: the summary to accept shows the ready rules Buddy checked himself, with what he checked', () => {
  const { d, id } = refining(); noOwnerItem(d); moveSlice(d, id, 'ready', { met: ['DOR-3', 'DOR-5'], checked: CHECKED });
  assert.match(acceptCard(d, id), /Ready before building, checked by Buddy himself \(2\):\n {2}DOR-3 {2}AC1 carries an example with numbers; the fee comes from the price list\n {2}DOR-5 {2}AC1 carries/);
});

// AC5: the test copy is started when the first change is delivered, also in a project of the default library, which has no `start` (the trial's had none, so no copy was made)
test('AC5: a project of the default library gets its test copy at delivery: its own setup, its migrations and sample data, started with npm run dev:pages', () => {
  const top = fs.mkdtempSync(path.join(os.tmpdir(), 'try-')); const d = path.join(top, 'bakery'); fs.mkdirSync(d); G(d, 'init', '-q', '-b', 'main');
  fs.writeFileSync(path.join(d, 'package.json'), JSON.stringify({ name: 'bakery', scripts: { setup: 'node setup.mjs', dev: 'vite', 'dev:pages': 'vite build && wrangler pages dev', 'db:migrate:local': 'm', 'db:seed:local': 's' }, dependencies: { x: '1' } }));
  G(d, 'add', '-A'); G(d, 'commit', '-qm', 'first'); const seen = [];
  const t = tryCopy(d, { launch: (cmd, cwd) => { seen.push(cmd); return 7; } });
  assert.deepEqual(seen, ['npm run setup && npm run db:migrate:local && npm run db:seed:local && npm run dev:pages']);
  assert.match(tryCopyText(t), /^TRY COPY: .*bakery-try at [0-9a-f]{7}, starting with npm run dev:pages, sample data from npm run db:seed:local; where to open it, once it answers, or why it did not start, is in /);
  G(d, 'worktree', 'remove', '--force', t.dir);
});

// AC3, AC4, AC8: what the board says, read from the records
const goal = { request: 'Sell cakes', criteria: ['Works'], excludes: ['Nothing beyond the criteria above'] };
function milestone(n = 2) {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'trialm-')); G(d, 'init', '-q', '-b', 'main'); fs.mkdirSync(path.join(d, 'docs'));
  const m = startMilestone({ repo: d, title: 'Cake orders', name: 'cakes', ...goal });
  const cs = Array.from({ length: n }, (_, i) => startSlice({ repo: d, title: `Change ${i + 1}`, milestone: m.id, ...goal }));
  return { d, m: m.id, cs: cs.map(c => c.id) };
}
const toBuilding = (d, m, cs) => { for (const c of cs) { withWays(d, c); moveSlice(d, c, 'ready'); } moveSlice(d, m, 'ready'); moveSlice(d, m, 'building'); };
const NOW = '2026-12-10T18:00:00Z';
test('AC3: a costly question Buddy asks during the build, even one the work goes on without, is listed under Waiting for you with the default meanwhile', () => {
  const { d, m, cs } = milestone(1); toBuilding(d, m, cs); moveSlice(d, cs[0], 'building');
  const b = createBatch({ slice: cs[0], questions: [{ situation: 'May anyone order without an account?', options: [{ id: 'a', label: 'yes, a public form', cost: 'spam orders' }, { id: 'b', label: 'no, sign in first', cost: 'fewer orders' }], recommended: 'a' }] }, { date: '2026-12-10', rand: () => 'c0de' });
  writeBatchFile(path.join(changeDirOf(d, cs[0]), 'questions-1.md'), b);
  const t = boardText(loadBoard(d, NOW));
  assert.doesNotMatch(t, /Nothing is waiting for you/);
  assert.match(t, /answer: May anyone order without an account\? \[Q-2026-12-10-c0de\] \(for Change 1 \[change-1\]\); meanwhile the work goes on with yes, a public form/);
});
test('AC4: once a milestone is planned the board no longer says it is discovering; before, it does', () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'trialdisc-')); G(d, 'init', '-q', '-b', 'main'); fs.mkdirSync(path.join(d, 'docs', 'discovery'), { recursive: true });
  fs.writeFileSync(path.join(d, 'docs/discovery/brief.md'), '# Brief\n');
  assert.match(nowLine(loadBoard(d, NOW)), /Discovering the product: stage 1 of 3/);
  startMilestone({ repo: d, title: 'Cake orders', name: 'cakes', ...goal });
  const b = loadBoard(d, NOW); assert.equal(b.discovery, null); assert.equal(nowLine(b), 'Now: nothing is being built');
});
test('AC4: an accepted change is described in plain words, never "recorded only"', () => {
  const { d, m, cs } = milestone(2); toBuilding(d, m, cs); for (const to of ['building', 'delivered']) moveSlice(d, cs[0], to); moveSlice(d, cs[0], 'accepted', { by: 'owner', channel: 'chat' });
  const b = loadBoard(d, NOW); const t = boardText(b); const h = boardHtml(b);
  assert.match(t, /Change 1 {2}· accepted by you/); assert.match(h, /accepted by you/);
  for (const x of [t, h]) assert.doesNotMatch(x, /recorded only|solo registrada/);
});
test('AC8: accepting the last change of a milestone being built says its review is next, and the board lists it under Waiting for you; not before', () => {
  const { d, m, cs } = milestone(2); toBuilding(d, m, cs);
  for (const c of cs) for (const to of ['building', 'delivered']) moveSlice(d, c, to);
  const first = moveSlice(d, cs[0], 'accepted', { by: 'owner' }); assert.equal(first.review_next, undefined);
  assert.doesNotMatch(boardText(loadBoard(d, NOW)), /review the milestone/);
  const last = moveSlice(d, cs[1], 'accepted', { by: 'owner' }); assert.deepEqual(last.review_next, { id: m, title: 'Cake orders' });
  assert.match(boardText(loadBoard(d, NOW)), /review the milestone with Buddy, then accept it: Cake orders \[cakes\] \(every change of it is accepted\)/);
});

// What lives in Buddy's judgment, pinned in his instructions (buddy.md is read whole by every session; the skills when their stage comes)
const text = (...p) => fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), '..', ...p), 'utf8');
const BUDDY = () => text('agents', 'buddy.md'); const VIBE = () => text('skills', 'vibe', 'SKILL.md'); const TRY = () => text('skills', 'try-while-building', 'SKILL.md');
test('AC2: a question only when a wrong answer is hard to undo; the rest as at most five assumptions, each with what changes if otherwise, defaults included', () => {
  const b = BUDDY();
  assert.match(b, /\*\*Ask only what is hard to undo; assume what is cheap to reverse\.\*\* A question goes to the owner only when a wrong answer is costly to undo/);
  assert.match(b, /Anything cheap to reverse is no question: it is an assumption, at most five, each in one line that says what changes for the owner if it is otherwise, and so is every default you pick/);
});
test('AC7, the example that meets it: a phone number that can be tapped to call, asked on a change not yet accepted, is a quick fix accepted with the change', () => {
  for (const t of [BUDDY(), VIBE()]) {
    assert.match(t, /changes nothing already specified, touches nothing `docs\/context\.md` marks as risky and fits the [^.]*quick[- ]fix/);
    assert.match(t, /A phone number that can be tapped to call is (one|such a wish)/i); assert.match(t, /D-2026-12-10-c18d/);
  }
  assert.match(BUDDY(), /is done as a quick fix \(vibe\), tried and accepted with the change/); assert.match(VIBE(), /he tries it with the change and accepts them together/);
});
test('AC7, the example that does not meet it: letting customers create accounts is a change of its own, never an extension', () => {
  assert.match(BUDDY(), /letting customers create accounts is not\. Anything else becomes a candidate change for the owner to rank, never an extension of the current one/);
  assert.match(VIBE(), /letting customers create accounts is not: that is a change of its own \(`buddy start`\)/);
});
test('AC3: every costly decision goes through the queue, so the board lists it, and a proposed dependency is said in the reply', () => {
  assert.match(BUDDY(), /Every costly decision you ask, also in the conversation and also during the build, goes through `buddy queue new`[^.]*so the board lists it under what waits for the owner; and when you propose a dependency between requests, say so in that same reply\./);
});
test('AC5, AC6: the test copy runs from the first delivery; the owner\'s data in it is never reset without telling him; Buddy reports only what he did', () => {
  assert.match(TRY(), /It is started at the first delivery of a milestone and moved at each one after it, never offered only at the end/);
  assert.match(TRY(), /never reset, clear or reseed its data without telling him first what would be lost and having his yes; and tell him only what you really did/);
  assert.match(VIBE(), /A fix never resets or clears what he made in the test copy/);
  assert.match(BUDDY(), /\*\*Say only what you did\.\*\* Report an action only once its command has run and you saw its result[^\n]*Never clear or reset what the owner made in the test copy \(an order, an account\) without telling him first\./);
});
test('AC8: when the owner accepts the last change of a milestone, Buddy offers its review unasked', () => {
  assert.match(BUDDY(), /when the owner accepts the last of them \(offer the review then, unasked: accepting each change is not accepting the milestone\)/);
});
test('R367: the Agile Manifesto\'s four values guide Buddy, not its rituals; process stays only where it protects what is costly or risky, hard to undo', () => {
  assert.match(BUDDY(), /The four values of the Agile Manifesto guide you, not the rituals built around them: when ceremony and agility pull apart, a step of process stays only when it protects something costly or risky, hard to undo\./);
});

import { agentRef } from './_instructions.helper.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { setup, run, clean } from './_checkpointslice.helper.mjs';
import { loadBoard, boardText } from '../src/board.mjs';
import os from 'node:os';
import { execFileSync } from 'node:child_process';
import { reclassifyDecision, moveSlice, startMilestone, startSlice, assumeAdd } from '../src/slicestore.mjs';
import { milestoneCard } from '../src/startcard.mjs';

// fix-what-the-second-trial-found: what the second trial of 0.7.0 found (docs/research/2026-12-10-trial-2-0-7-0-findings.md).
const NOW = '2026-12-10T18:00:00Z';
const RATE = 'Dev added a limit of 5 orders per minute from one address';
const costly = () => ({ ...clean(), unspecified_decisions: [{ text: RATE, costly: true }, { text: 'The confirmation is shown in a box', costly: false }] });

// AC1: a decision the independent reviewer marked costly waits for the owner on the board, with its change, until he answers it
test('AC1, the example that meets it: the rate limit Dev added unasked is listed under Waiting for you, naming its change; a cheap one is not', () => {
  const { d, id } = setup(); run(d, id, { review: costly });
  const t = boardText(loadBoard(d, NOW));
  assert.match(t, new RegExp(`decide: ${RATE} \\(a costly decision nobody specified, in Do a thing \\[${id}\\]; it stays, or it changes: buddy slice accept-card ${id}\\)`));
  assert.doesNotMatch(t, /decide: The confirmation is shown in a box/);
});
test('AC1, the example that does not meet it: once the owner answers (he lowers it, or accepts the change), it leaves the list', () => {
  const a = setup(); run(a.d, a.id, { review: costly }); reclassifyDecision(a.d, a.id, 1, 'cheap', { by: 'owner' });
  assert.doesNotMatch(boardText(loadBoard(a.d, NOW)), /decide: Dev added a limit/);
  const b = setup(); const r = run(b.d, b.id, { review: costly });
  if (r.slice?.status !== 'delivered') moveSlice(b.d, b.id, 'delivered');
  moveSlice(b.d, b.id, 'accepted', { by: 'owner' }); assert.doesNotMatch(boardText(loadBoard(b.d, NOW)), /decide: Dev added a limit/);
});

// AC2: what the owner reads at once carries at most five assumptions; the milestone's plan takes each change's costliest first and counts the rest
function plan(counts) {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'plan-')); execFileSync('git', ['init', '-q'], { cwd: d }); fs.mkdirSync(path.join(d, 'docs/buddy/backlog'), { recursive: true });
  const m = startMilestone({ repo: d, title: 'Cake orders', request: 'Sell cakes', criteria: ['Orders arrive'], excludes: ['Payments'] });
  counts.forEach((n, i) => { const c = startSlice({ repo: d, title: `Change ${i + 1}`, request: 'r', milestone: m.id, criteria: ['Works'], excludes: ['Nothing else'] });
    for (let k = 1; k <= n; k++) assumeAdd(d, c.id, `C${i + 1} assumption ${k}`, `if not, change ${i + 1} differs (${k})`); });
  return milestoneCard(d, m.id);
}
test('AC2, the example: seven assumptions across three changes show as five, each change\'s costliest first, plus "two more in the changes"', () => {
  const card = plan([3, 2, 2]);
  assert.ok(card.includes(['What I assumed, the five costliest to correct first, and will build on unless you correct it (5 of 7):',
    '  - Change 1: C1 assumption 1  (if it is not so: if not, change 1 differs (1))', '  - Change 2: C2 assumption 1  (if it is not so: if not, change 2 differs (1))',
    '  - Change 3: C3 assumption 1  (if it is not so: if not, change 3 differs (1))', '  - Change 1: C1 assumption 2  (if it is not so: if not, change 1 differs (2))',
    '  - Change 2: C2 assumption 2  (if it is not so: if not, change 2 differs (2))', '  and two more in the changes, each in its own summary to accept.'].join('\n')), card);
  assert.doesNotMatch(card, /C3 assumption 2|C1 assumption 3/);
});
test('AC2: five or fewer are all shown, with no line of more', () => {
  const card = plan([3, 2]); assert.match(card, /What I assumed, and will build on unless you correct it \(5\):/); assert.doesNotMatch(card, /more in the changes/);
});

// AC2 and AC3 in Buddy's instructions (read whole by every session)
const BUDDY = () => fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'agents', 'buddy.md'), 'utf8');
test('AC2: at a milestone\'s start Buddy announces at most five assumptions at once, the costliest first, and says how many more are in the changes', () => {
  // what a milestone's start asks moved with its text into agents/references/milestone-start.md, which buddy.md names (lighten-what-the-owner-confirms)
  assert.match(BUDDY(), /`buddy help milestone-start`/);
  assert.match(agentRef('milestone-start.md'), /Announce at most five at once, the costliest to correct first across all its changes, each with what changes for the owner if it is otherwise, say how many more are recorded in the changes/);
});
test('AC3, the example: told "at most 8 cakes a day, otherwise another date", Buddy does not ask what happens at the ninth', () => {
  assert.match(BUDDY(), /Never ask what the owner already stated in the conversation, even in the same message, nor what the context, standards, records or earlier answers settle: told "at most 8 cakes a day, otherwise another date", do not ask what happens at the ninth\./);
});

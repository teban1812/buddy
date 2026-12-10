import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseDocument } from '../src/frontmatter.mjs';
import { startMilestone, startSlice, moveSlice, acceptCard } from '../src/slicestore.mjs';
import { withWays } from './_ready.helper.mjs';
import { skillWithRefs } from './_instructions.helper.mjs';

const CORE = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
// The review's stages before the test environment and of UAT, and the release notes, moved with their text into the skill's references/ (lighten-what-the-model-reads): the skill is read whole with them.
const mrSkill = skillWithRefs('milestone-review');

const makeRepo = () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'uat-signoff-'));
  fs.mkdirSync(path.join(d, 'docs'));
  return d;
};
let tick = 0;
const clock = () => () => new Date(Date.UTC(2026, 10, 26, 12, 0, tick++));
const goal = { criteria: ['Works'], excludes: ['Nothing beyond the criteria above'] };

test('AC1: milestone-review gathers UAT results in conversation and records them per scenario in uat-results.md', () => {
  const d = parseDocument(mrSkill);
  assert.ok(!d.error, d.error);
  assert.equal(d.data.name, 'milestone-review');
  assert.match(d.data.description, /client UAT results.*sign-off/);

  for (const must of [
    'User acceptance testing (UAT): results, triage and client sign-off',
    'docs/review/<milestone>/uat-results.md',
    '`passed`',
    '`failed`',
    '`surprised`',
    'tester\'s name',
    'date',
  ]) assert.ok(mrSkill.includes(must), `milestone-review UAT results missing: ${must}`);
});

test('AC2: milestone-review triages failures and surprises with owner agreement and records retests after fixes', () => {
  for (const must of [
    'only with the owner\'s agreement',
    'buddy move <name> rework',
    'buddy requests add',
    'docs/review/<milestone>/known-issues.md',
    'retest',
    'keeping the earlier result',
  ]) assert.ok(mrSkill.includes(must), `milestone-review UAT triage/retest missing: ${must}`);
});

test('AC3, A1, A2, X1: milestone-review records client approval from owner word in uat-sign-off.md, allows no client testing, and excludes post-release outcome measurement', () => {
  for (const must of [
    'docs/review/<milestone>/uat-sign-off.md',
    'From the owner\'s word only',
    'never asks for a signature',
    'Who tested',
    'What passed',
    'What failed and was fixed',
    'Known issues accepted',
    'Client approval',
    'without client testing can still be accepted',
    'measuring the business outcome after release is out of scope',
  ]) assert.ok(mrSkill.includes(must), `milestone-review UAT sign-off missing: ${must}`);
});

test('AC3 (with sign-off): acceptCard on a milestone with uat-sign-off.md includes who tested, passed, failed & fixed, known issues, and client approval', () => {
  const d = makeRepo();
  startMilestone({ repo: d, title: 'First release', name: 'mvp', request: 'Ship the MVP', ...goal, now: clock() });
  startSlice({ repo: d, title: 'Save books', request: 'r', milestone: 'mvp', ...goal, now: clock() });

  const reviewDir = path.join(d, 'docs', 'review', 'mvp');
  fs.mkdirSync(reviewDir, { recursive: true });
  fs.writeFileSync(path.join(reviewDir, 'uat-sign-off.md'), [
    '---',
    'milestone: mvp',
    '---',
    '# UAT Sign-off',
    '- **Who tested:** Ana Ruiz (Operations), 2026-11-26',
    '- **What passed:** Add book, Search catalogue, Export CSV',
    '- **What failed and was fixed:** Duplicate ISBN warning (fixed in save-books, retest passed 2026-11-26)',
    '- **Known issues accepted:** Minor alignment shift on narrow print margins (accepted by owner 2026-11-26)',
    '- **Client approval:** Approved by Ana Ruiz on 2026-11-26 (reported by owner in conversation)',
    '',
  ].join('\n'));

  const card = acceptCard(d, 'mvp');
  assert.match(card, /Client testing \(UAT\) and sign-off \(docs\/review\/mvp\/uat-sign-off\.md\):/);
  assert.match(card, /Who tested:.*Ana Ruiz/);
  assert.match(card, /What passed:.*Add book/);
  assert.match(card, /What failed and was fixed:.*Duplicate ISBN warning/);
  assert.match(card, /Known issues accepted:.*Minor alignment shift/);
  assert.match(card, /Client approval:.*Ana Ruiz on 2026-11-26/);
  assert.doesNotMatch(card, /Client testing \(UAT\): missing/);
  assert.doesNotMatch(card, /milestone: mvp/);
});

test('AC3 and A2 (without client testing): acceptCard on a milestone with no uat-sign-off.md states client testing is missing and still allows acceptance', () => {
  const d = makeRepo();
  startMilestone({ repo: d, title: 'First release', name: 'mvp', request: 'Ship the MVP', ...goal, now: clock() });
  const ch = startSlice({ repo: d, title: 'Save books', request: 'r', milestone: 'mvp', ...goal, now: clock() });
  withWays(d, 'mvp');
  for (const to of ['ready', 'building', 'delivered']) moveSlice(d, 'mvp', to);
  moveSlice(d, ch.id, 'abandoned');

  const card = acceptCard(d, 'mvp');
  assert.match(card, /Client testing \(UAT\): missing — no client test sign-off recorded in docs\/review\/mvp\/ \(you may still accept the milestone\)\./);

  const accepted = moveSlice(d, 'mvp', 'accepted', { by: 'owner' });
  assert.equal(accepted.data.status, 'accepted');
});

test('acceptCard on a regular change does not show milestone UAT sign-off notice', () => {
  const d = makeRepo();
  const ch = startSlice({ repo: d, title: 'Loose fix', request: 'r', kind: 'fix', ...goal, now: clock() });
  const card = acceptCard(d, ch.id);
  assert.doesNotMatch(card, /Client testing \(UAT\)/);
});

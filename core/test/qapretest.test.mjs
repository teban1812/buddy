import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseDocument } from '../src/frontmatter.mjs';
import { skillWithRefs } from './_instructions.helper.mjs';

const CORE = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
// The review's stages before the test environment and of UAT, and the release notes, moved with their text into the skill's references/ (lighten-what-the-model-reads): the skill is read whole with them.
const mrSkill = skillWithRefs('milestone-review');
const qaSkill = fs.readFileSync(path.join(CORE, 'skills', 'qa-audit', 'SKILL.md'), 'utf8');

test('AC1 (milestone-review): runs QA audit and security check after demonstration or on pre-test handoff request', () => {
  const d = parseDocument(mrSkill);
  assert.ok(!d.error, d.error);
  assert.equal(d.data.name, 'milestone-review');
  assert.match(d.data.description, /QA and security check before passing to the test environment/);
  assert.match(d.data.description, /prepare a handoff to the test environment before a milestone closes/);

  for (const must of [
    'after the owner\'s demonstration',
    'prepare a handoff to the test environment before a milestone closes',
    'changes that cover screens or carry costly decisions',
    'offer to audit the whole milestone instead',
    '`qa-audit` skill',
    'never in parallel',
    'Project\'s security scan',
    'Profile\'s security record',
    'buddy context approve <record> --by owner',
    'QA audit\'s code review',
    'docs/steps/*/step.md',
    'name plainly any part the project lacks',
  ]) assert.ok(mrSkill.includes(must), `milestone-review missing: ${must}`);
});

test('AC1 (qa-audit): supports milestone pre-test scope without becoming a cycle stage or blocking', () => {
  const d = parseDocument(qaSkill);
  assert.ok(!d.error, d.error);
  assert.equal(d.data.name, 'qa-audit');
  assert.match(d.data.description, /before passing a milestone to the test environment/);
  assert.match(d.data.description, /screens or costly decisions by default, or the whole milestone on request/);
  assert.match(d.data.description, /Never a stage of the cycle/);
  assert.match(d.data.description, /never blocks passing to test/);

  for (const must of [
    '**A milestone (before passing to test)**',
    'milestone-review',
    'prepare a handoff to the test environment before a milestone closes',
    'changes that cover screens or carry costly decisions',
    'audit the whole milestone',
    'one change at a time, never in parallel',
    'never block passing to the test environment',
  ]) assert.ok(qaSkill.includes(must), `qa-audit missing: ${must}`);
});

test('AC2: findings are triaged with the owner into rework, a new request, or an accepted known issue under docs/review/', () => {
  for (const must of [
    'Triage findings with the owner',
    'buddy move <name> rework',
    'buddy requests add',
    'docs/review/<milestone>/known-issues.md',
    'docs/review/known-issues.md',
    'only on the owner\'s decision',
  ]) assert.ok(mrSkill.includes(must), `milestone-review triage missing: ${must}`);
});

test('AC3 and X1: readiness report states both conditions and what is missing, follows library rule when present, and never deploys or blocks', () => {
  for (const must of [
    'Readiness report and library passage-to-test rule',
    'the owner has tried the milestone',
    'no open security problems remain',
    'what is missing',
    'docs/standards/',
    '.agents/skills/',
    '.claude/skills/',
    'When the library sets none',
    'Never deploy and never block or stop the passage to the test environment',
  ]) assert.ok(mrSkill.includes(must), `milestone-review readiness missing: ${must}`);
});

test('hygiene: neither updated skill contains internal requirement ids', () => {
  const ID = /\b(R|Q)\d{1,3}\b|\bdesign\/\d{2}|§\s*\d/;
  assert.doesNotMatch(mrSkill, ID);
  assert.doesNotMatch(qaSkill, ID);
});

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

test('AC1: milestone-review drafts docs/review/<milestone>/uat-plan.md for owner confirmation with scope, testers, entry and exit criteria', () => {
  const d = parseDocument(mrSkill);
  assert.ok(!d.error, d.error);
  assert.equal(d.data.name, 'milestone-review');
  assert.match(d.data.description, /UAT test plan and tester guides/);

  for (const must of [
    'User acceptance testing (UAT): test plan and tester guides',
    'docs/review/<milestone>/uat-plan.md',
    'every acceptance criterion and key example',
    'confirmed quality goals from `docs/context.md`',
    'grouped by the work the user does',
    'never by internal slice IDs',
    'Who tests',
    'When testing can start (entry criteria)',
    'Exit criterion',
    'no open blocking or serious defect',
    'known issues',
    'confirm',
  ]) assert.ok(mrSkill.includes(must), `milestone-review UAT plan missing: ${must}`);
});

test('AC2 and A1: milestone-review writes one printable tester guide per tester in docs/review/<milestone>/ in their language and words', () => {
  for (const must of [
    'docs/review/<milestone>/uat-guide-<tester>.html',
    'printable',
    '@media print',
    'tester\'s own language and business words',
    'What to do',
    'What you should see',
    'discovery\'s prototype-test guide',
  ]) assert.ok(mrSkill.includes(must), `milestone-review tester guide missing: ${must}`);
});

test('A2: realistic invented data comes from the project seed when present, else invented, never real or personal data', () => {
  for (const must of [
    'Realistic, invented data',
    'project\'s seed',
    'invented directly in the guide',
    'never real or personal data',
  ]) assert.ok(mrSkill.includes(must), `milestone-review test data rule missing: ${must}`);
});

test('X1: tester guide is strictly a page to read or print with no result-gathering controls on the page', () => {
  for (const must of [
    'Read-only page',
    'strictly a page to read or print',
    'forms',
    'inputs',
    'checkboxes that submit',
    'result-gathering mechanism',
  ]) assert.ok(mrSkill.includes(must), `milestone-review X1 exclusion missing: ${must}`);
});

test('hygiene: milestone-review skill contains no internal requirement ids', () => {
  const ID = /\b(R|Q)\d{1,3}\b|\bdesign\/\d{2}|§\s*\d/;
  assert.doesNotMatch(mrSkill, ID);
});

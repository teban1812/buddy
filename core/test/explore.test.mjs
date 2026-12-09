import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseDocument } from '../src/frontmatter.mjs';
import { reviewInputs, reviewerPrompt } from '../src/checkpoint.mjs';

const CORE = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = rel => fs.readFileSync(path.join(CORE, rel), 'utf8');

test('AC1-AC6, A1, X2: explore skill ships with valid frontmatter and covers the existing-project flow', () => {
  const text = read('skills/explore/SKILL.md');
  const d = parseDocument(text);
  assert.ok(!d.error, d.error);
  assert.equal(d.data.name, 'explore');
  assert.match(d.data.description, /Use when/);
  assert.match(d.data.description, /no docs\/context\.md/);
  // AC1: read repo first, summarize without re-asking
  assert.match(text, /Read the repository first/);
  assert.match(text, /Never ask a question the repository already answers/);
  // AC2: draft context as assumed
  assert.match(text, /--assumed/);
  assert.match(text, /never `human` until the owner confirms it/i);
  // AC3: surface standard clashes for owner decision (apply to new code vs set aside with ADR)
  assert.match(text, /Applies to new code/);
  assert.match(text, /Set aside for this project/);
  assert.match(text, /--departs/);
  // AC4, A1, X2: propose init and validate command, create nothing until owner agrees, never touch existing code/tests/CI
  assert.match(text, /never modify the project's existing code, its tests or its CI/i);
  assert.match(text, /Create nothing until the owner agrees/);
  assert.match(text, /validate/);
  // AC5: pending work offered as candidate requests, never added without owner's yes
  assert.match(text, /candidate requests/);
  assert.match(text, /Never add any item to `docs\/buddy\/requests\.md`.*without the owner's explicit yes/);
  // AC6: record rule arrival in ORIGIN.md
  assert.match(text, /- Rules arriving on YYYY-MM-DD/);
  assert.match(text, /docs\/standards\/ORIGIN\.md/);
});

test('A1: buddy.md and new-project/SKILL.md wire the explore skill for existing projects', () => {
  const buddy = read('agents/buddy.md');
  assert.match(buddy, /already holds a project[^\n]*load the `explore` skill of this plugin/);
  const newProj = read('skills/new-project/SKILL.md');
  assert.match(newProj, /load the `explore` skill of this plugin instead/);
});

test('AC6: dev.md reads Rules arriving from docs/standards/ORIGIN.md', () => {
  const dev = read('agents/dev.md');
  assert.match(dev, /docs\/standards\/ORIGIN\.md/);
  assert.match(dev, /Rules arriving/);
  assert.match(dev, /untouched older code as aspirational/);
  assert.match(dev, /suggested improvements/);
  assert.match(dev, /ADR/);
});

test('AC6: reviewerPrompt omits Rules arriving section when ORIGIN.md is absent or has no Rules arriving line', () => {
  const empty = fs.mkdtempSync(path.join(os.tmpdir(), 'exp-none-'));
  const g0 = reviewInputs(empty, {});
  assert.deepEqual(g0.rulesArriving, []);
  assert.doesNotMatch(reviewerPrompt('req', 'diff', { agent: true, given: g0 }), /When rules arrived/);

  const noLine = fs.mkdtempSync(path.join(os.tmpdir(), 'exp-noline-'));
  fs.mkdirSync(path.join(noLine, 'docs/standards'), { recursive: true });
  fs.writeFileSync(path.join(noLine, 'docs/standards/ORIGIN.md'), '# Standards origin\n- Library: `example`\n');
  const g1 = reviewInputs(noLine, {});
  assert.deepEqual(g1.rulesArriving, []);
  assert.doesNotMatch(reviewerPrompt('req', 'diff', { agent: true, given: g1 }), /When rules arrived/);
});

test('AC6: reviewerPrompt includes Rules arriving lines from ORIGIN.md (both existing-project and library-update formats)', () => {
  const repo = fs.mkdtempSync(path.join(os.tmpdir(), 'exp-rules-'));
  fs.mkdirSync(path.join(repo, 'docs/standards'), { recursive: true });
  const joinLine = '- Rules arriving on 2026-11-26 (existing project): all must rules in docs/standards/; they bind the code written from this join on; older code is that of `abc1234` and before';
  const moveLine = '- Rules arriving with `v1.2.0` on 2026-11-27: SEC-9; they bind the code written from this move on; older code is that of `def5678` and before';
  fs.writeFileSync(path.join(repo, 'docs/standards/ORIGIN.md'), `# Standards origin\n- Library: \`example\`\n${joinLine}\n${moveLine}\n`);
  const g = reviewInputs(repo, { criteria: [{ id: 'AC1', text: 'Works' }] });
  assert.deepEqual(g.rulesArriving, [joinLine, moveLine]);
  const prompt = reviewerPrompt('req', 'diff', { agent: true, given: g });
  assert.match(prompt, /When rules arrived \(from docs\/standards\/ORIGIN\.md\):/);
  assert.ok(prompt.includes(joinLine));
  assert.ok(prompt.includes(moveLine));
  assert.match(prompt, /Hold the code this change writes to every `must` rule/);
  assert.match(prompt, /untouched older code as aspirational.*in "notes" as suggested improvements, never in "standards_broken"/);
  assert.match(prompt, /Older code this change touches must comply where cheap; otherwise an ADR/);
});

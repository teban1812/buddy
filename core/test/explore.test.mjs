import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseDocument } from '../src/frontmatter.mjs';
import { reviewInputs, reviewerPrompt } from '../src/checkpoint.mjs';
import { briefText, rulesArriving } from '../src/resume.mjs';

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

// Which skill loads is decided once, in buddy.md, before any skill is read; new-project's copy of it was removed (lighten-what-the-model-reads, row 2 of new-project).
test('A1: buddy.md wires the explore skill for existing projects', () => {
  const buddy = read('agents/buddy.md');
  assert.match(buddy, /already holds a project[^\n]*load the `explore` skill of this plugin first; otherwise load the `new-project` skill/);
});

// What Dev does with a Rules arriving line now comes in its hand-over, only when ORIGIN.md has one (lighten-what-the-model-reads, row 3c of dev.md).
test('AC6: Dev\'s hand-over carries the Rules arriving lines of docs/standards/ORIGIN.md and what to do with them, only when there are some', () => {
  const b = { title: 'T', id: 't', kind: 'feat', status: 'building', age: '1 h', request: 'r', criteria: [], howto: [], steps: [], answered: [], decisions: [], workers: [], open: [], divergences: [], git: { changed: [] } };
  const line = '- Rules arriving on 2026-01-01 (existing project): all must rules in docs/standards/; they bind the code written from this join on; older code is that of `abc1234` and before';
  const dev = briefText({ ...b, arriving: [line] });
  assert.match(dev, /docs\/standards\/ORIGIN\.md/); assert.ok(dev.includes(line));
  assert.match(dev, /untouched older code as aspirational/); assert.match(dev, /suggested improvements/); assert.match(dev, /ADR/);
  assert.doesNotMatch(briefText({ ...b, arriving: [] }), /Rules arriving|aspirational/);
  assert.doesNotMatch(read('agents/dev.md'), /Rules arriving/, 'Dev reads it in the hand-over, not in every session');
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'exp-arr-')); fs.mkdirSync(path.join(d, 'docs/standards'), { recursive: true });
  fs.writeFileSync(path.join(d, 'docs/standards/ORIGIN.md'), `# Origin\n${line}\n`); assert.deepEqual(rulesArriving(d), [line]);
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

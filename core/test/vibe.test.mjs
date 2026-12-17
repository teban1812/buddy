import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseDocument } from '../src/frontmatter.mjs';

const CORE = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const skill = fs.readFileSync(path.join(CORE, 'skills', 'vibe', 'SKILL.md'), 'utf8');
const buddy = fs.readFileSync(path.join(CORE, 'agents', 'buddy.md'), 'utf8');

test('the vibe playbook is a skill of the plugin that says when to load it, keeps the standards and the commit check, and settles', () => {
  const d = parseDocument(skill); assert.equal(d.data.name, 'vibe'); assert.match(d.data.description, /fix a bug or adjust a screen fast/);
  for (const must of ['docs/context.md', 'must', 'buddy settle', 'commit check', 'Do not skip, silence or delete a check', 'no `Slice:` trailer', 'do not ask permission']) assert.ok(skill.toLowerCase().includes(must.toLowerCase()), must);
  assert.match(skill, /this is turning into a feature/i); assert.match(skill, /in a separate `test:` commit/);
  // eval case 06 after lighten-what-the-model-reads: a session that cannot commit or settle says it is done and asks nothing; the trailer's form is in the skill itself
  assert.match(skill, /cannot commit or settle it[^\n]*do not ask the owner how to go on[^\n]*settled at the next commit or when they ask/);
  assert.match(skill, /one line, `Buddy-Fix: <what already states the behaviour it restores>`/);
});
test('Buddy tells a feature from a planned fix from a small correction, and a small correction opens no change', () => {
  const sec = buddy.slice(buddy.indexOf('## What the owner asks'), buddy.indexOf('## Milestones'));
  for (const must of ['A new feature', 'A planned fix', 'A small correction', 'no change at all', '`vibe` skill', 'buddy settle', 'inside that change']) assert.ok(sec.includes(must), must);
  assert.match(sec, /never make them pick from a menu/);
});
test('a small new behaviour with nothing risky goes as a quick fix, a risky one as a change (D-2026-12-17-5b94)', () => {
  const sec = buddy.slice(buddy.indexOf('## What the owner asks'), buddy.indexOf('## Milestones'));
  for (const must of ['small new behaviour', 'money, data, security or a dependency', 'costly doubt', 'quick-fix size', 'ask them to try it']) assert.ok(sec.includes(must), must);
  assert.match(skill, /A small new behaviour is a `feat:` commit with no `Slice:` and no `Buddy-Fix:`/);
  assert.match(skill, /money, data, security or a dependency/);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { skillRef } from './_instructions.helper.mjs';

test("Buddy's instructions: with no remote he asks for it at two moments only, notes 'later', connects one given at any time and never asks a project that has one", () => {
  const md = fs.readFileSync(fileURLToPath(new URL('../agents/buddy.md', import.meta.url)), 'utf8');
  const rule = md.slice(md.indexOf('**The remote.**'));
  assert.match(rule, /When `git remote` lists none, ask the owner for its address at two moments only/);
  assert.match(rule, /when he accepts a change and `docs\/context\.md` has no line saying he was asked, and before the project passes to the test environment/);
  assert.match(rule, /If he says later or does not answer, record it with `buddy context add --section "Constraints"/);
  assert.match(rule, /A remote he gives at any time, connect \(`git remote add origin <address>`\)/);
  assert.match(rule, /When it is Azure DevOps, offer the library's saved prompt that sets the project up there/);
  assert.match(rule, /A project that has a remote is never asked/);
  assert.match(md.slice(md.indexOf('6. **Accept**'), md.indexOf('7. **Integrate**')), /with no remote, see \*\*The remote\*\* under Git/);
  assert.match(skillRef('milestone-review', 'qa-and-security-before-test.md'), /no remote[^\n]*\*\*The remote\*\*/);
});

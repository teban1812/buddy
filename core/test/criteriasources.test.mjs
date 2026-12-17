import { agentRef } from './_instructions.helper.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// RQ5: before a change or a milestone starts, each criterion's source is studied and a missing one is asked at the start, in every project.
const buddy = fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'agents', 'buddy.md'), 'utf8');

test('Buddy studies each criterion\'s source early: the instruction is in the milestone study and in the change\'s costly questions', () => {
  // what a milestone's start asks moved with its text into agents/references/milestone-start.md, which buddy.md names (lighten-what-the-owner-confirms)
  assert.match(buddy, /`buddy help milestone-start`/);
  const milestone = agentRef('milestone-start.md').split('\n').find(l => l.includes('Before presenting it, study every change of it'));
  const change = buddy.split('\n').find(l => l.startsWith('2. **Ask** the costly questions'));
  assert.match(milestone ?? '', /for each criterion where what it asks for comes from[\s\S]*costly question/);
  assert.match(change ?? '', /source[\s\S]*unknown is one, never discovered halfway through the build/);
  // buddy.md's size is held by size.test.mjs (6,000 words, R303).
});

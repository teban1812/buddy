import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { run, tmp, put, g, fakeLibrary } from './_init.helper.mjs';

// check-prerequisites (R294, R316): a library declares each profile's prerequisites in a table in the rules' format, standards/<profile>/prerequisites.md;
// Buddy reads it when the template is chosen, before the project is born (init --questions --profile prints it), checks each and installs only with the owner's yes.
const CORE = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = f => fs.readFileSync(path.join(CORE, f), 'utf8');
const TABLE = '---\nlifecycle: birth\nset: x\n---\n# Prerequisites: x\n\n| Tool | How to check it | Minimum version | Windows (winget id) | Mac (Homebrew) | Needed for |\n| :-- | :-- | :-- | :-- | :-- | :-- |\n'
  + '| .NET SDK | `dotnet --list-sdks` | 10 | `Microsoft.DotNet.SDK.10` | cask `dotnet-sdk@10` | building the API |\n';

test('AC1, AC3: init --questions --profile prints the chosen profile\'s prerequisites table from the library, before the project is born; a profile without one says so', () => {
  const { lib } = fakeLibrary({ scripts: null }); put(lib, { 'standards/x/prerequisites.md': TABLE }); g(lib, 'add -A'); g(lib, 'commit -q -m prerequisites');
  const q = run(['init', '--questions', '--profile', 'x', '--library', lib], tmp()); assert.equal(q.status, 0, q.stderr);
  assert.match(q.stdout, /\nPrerequisites of the profile x, from the library's standards\/x\/prerequisites\.md \(check each on this machine before the project is born\):\n# Prerequisites: x\n\n\| Tool \| How to check it \| Minimum version \| Windows \(winget id\) \| Mac \(Homebrew\) \| Needed for \|\n/);
  assert.match(q.stdout, /\| \.NET SDK \| `dotnet --list-sdks` \| 10 \| `Microsoft\.DotNet\.SDK\.10` \| cask `dotnet-sdk@10` \| building the API \|\n/);
  assert.doesNotMatch(q.stdout, /lifecycle: birth/, 'the front matter is the library\'s, not the owner\'s');
  assert.match(run(['init', '--questions', '--profile', 'y', '--library', lib], tmp()).stdout, /\nPrerequisites of the profile y: none declared \(the library has no standards\/y\/prerequisites\.md\)\.\n/);
  const p = tmp(); const r = run(['init', '--profile', 'x', '--host', 'none', '--library', lib], p); assert.equal(r.status, 0, r.stderr);
  assert.equal(fs.readFileSync(path.join(p, 'docs/standards/x/prerequisites.md'), 'utf8'), TABLE, 'the table reaches the project with the profile\'s standards');
});

test('AC1: the new-project skill has Buddy check each prerequisite before init and install one at a time only with the owner\'s yes, saying what it touches', () => {
  const s = read('skills/new-project/SKILL.md');
  const at = s.indexOf('prerequisites'); assert.ok(at >= 0, 'the skill says nothing of the prerequisites');
  assert.ok(at < s.indexOf('`buddy init --profile <their choice>'), 'the prerequisites are checked before the project is born');
  for (const w of ['How to check it', 'Minimum version', 'in plain words', 'one at a time', 'yes', 'the internet', 'undone', 'cost', 'winget', 'Homebrew', 'by hand', 'never installs']) assert.ok(s.includes(w), `the skill says nothing of "${w}"`);
});

test('AC2: the library guide says where and how a library declares each profile\'s prerequisites', () => {
  const guide = read('LIBRARY-GUIDE.md');
  assert.match(guide, /\n## The prerequisites\n/);
  assert.match(guide, /standards\/<profile>\/prerequisites\.md/);
  assert.match(guide, /`buddy init --questions --profile <profile>`[^\n]*prerequisites/);
});

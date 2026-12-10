import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Buddy stays small (the owner's purpose, and R178 froze its growth on 2026-11-05): ceremony and machinery must earn their place, and growing into a framework is a design failure.
// This is not a measure of quality, it is a speed bump: past a budget the test fails and says so. To raise a number the owner decides it and the decision is recorded in the log;
// the agent building Buddy does not raise it on its own. The numbers were the state on 2026-11-05 plus a little room for fixes.
const CORE = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const BUDGET = { lines: 8800, modules: 52, commands: 28, words: 5000, skillWords: 2000 };   // lines (now reported, not a limit) 6000 to 7000 for 0.4.0 (R188); lines 8000, modules 52, commands 28 for 0.5.0 by the owner (R230); lines 8800 for 0.6.0 (R302); words of the main instructions 6000 (R303), 5000 and each skill 2000 (lighten-what-the-model-reads, AC3)
const src = fs.readdirSync(path.join(CORE, 'src')).filter(f => f.endsWith('.mjs'));
const coreLines = src.reduce((n, f) => n + fs.readFileSync(path.join(CORE, 'src', f), 'utf8').split('\n').length, 0);
// The panels' code (panel/, buddy-mod AC7) counts in the same budget of lines: every file under panel/ except the panels' tests and the typings Claude Code
// generates for a mod (`.claude-plugin/types`, ignored by git), Antigravity's generated bundle (`dist/`), its licence notices and its lockfile, counting each file's lines as the source above does (what split('\n') gives).
const PANEL = path.join(CORE, '..', 'panel');
const panelFiles = !fs.existsSync(PANEL) ? [] : fs.readdirSync(PANEL, { recursive: true, withFileTypes: true }).filter(e => e.isFile())
  .map(e => path.join(e.parentPath ?? e.path, e.name)).filter(f => !/[\\/](tests|node_modules)[\\/]/.test(f) && !/[\\/]\.claude-plugin[\\/]types[\\/]/.test(f)
  && !/[\\/]antigravity[\\/]dist[\\/]/.test(f) && !/[\\/]antigravity[\\/](package-lock\.json|THIRD_PARTY_NOTICES\.md)$/.test(f));
const panelLines = panelFiles.reduce((n, f) => n + fs.readFileSync(f, 'utf8').split('\n').length, 0);
const lines = coreLines + panelLines;
const commands = (/const COMMANDS = \{([\s\S]*?)\n\};/.exec(fs.readFileSync(path.join(CORE, 'bin', 'buddy.mjs'), 'utf8')) || [, ''])[1].split('\n').filter(l => /^  [a-z-]+: /.test(l)).length;
// Buddy's main instructions are read in full by every session, so their size is what is held in check (R302, R303); each skill is read whole when it loads,
// so it is held too; what a stage needs only sometimes lives in a reference file, read when needed (lighten-what-the-model-reads). Dev's instructions are counted.
const wordsOf = f => fs.readFileSync(f, 'utf8').split(/\s+/).filter(Boolean).length;
const words = wordsOf(path.join(CORE, 'agents', 'buddy.md'));
const devWords = wordsOf(path.join(CORE, 'agents', 'dev.md'));
const skills = fs.readdirSync(path.join(CORE, 'skills')).filter(d => fs.existsSync(path.join(CORE, 'skills', d, 'SKILL.md'))).map(d => ({ name: d, words: wordsOf(path.join(CORE, 'skills', d, 'SKILL.md')) }));
const WHY = 'Buddy grows past his budget only if the owner decides it (R185, R188). Record the decision in docs/requirements-log.md, then raise the number here.';

// The program's lines are a figure reported, no longer a limit (R360): the owner confirmed (lighten-what-the-model-reads, A3) that the first change of 0.7.0
// needing more lines than were left brings this switch forward; define-ready-and-done-per-library did. Modules, commands and words stay limits.
test('Buddy stays within its size budget: modules, commands, words of the main instructions and of each skill; Dev\'s words and the lines of source are reported', t => {
  t.diagnostic(`lines of source: core/src ${coreLines} and panel/ ${panelLines}, ${lines} in all (a figure, not a limit; it was ${BUDGET.lines} until R360)`);
  t.diagnostic(`words: main instructions ${words} (limit ${BUDGET.words}); Dev's instructions ${devWords} (counted, no limit); skills ${skills.map(s => `${s.name} ${s.words}`).join(', ')} (limit ${BUDGET.skillWords} each)`);
  assert.ok(src.length <= BUDGET.modules, `core/src has ${src.length} modules; the budget is ${BUDGET.modules}. ${WHY}`);
  assert.ok(commands <= BUDGET.commands, `buddy has ${commands} commands; the budget is ${BUDGET.commands}. ${WHY}`);
  assert.ok(commands >= 20 && src.length >= 40, 'the counts themselves are being read right');
  assert.ok(words <= BUDGET.words, `core/agents/buddy.md has ${words} words; the budget is ${BUDGET.words}. Move what only one stage needs into its skill. ${WHY}`);
  assert.ok(words >= 1000, 'the main instructions are being counted');
  for (const s of skills) assert.ok(s.words <= BUDGET.skillWords, `core/skills/${s.name}/SKILL.md has ${s.words} words; the budget is ${BUDGET.skillWords}. Move what the stage needs only sometimes into a file of its references/, and say in the skill when to read it. ${WHY}`);
  assert.ok(skills.length >= 8 && devWords >= 300, 'the skills and Dev\'s instructions are being counted');
  assert.ok(panelLines >= 100, 'panel/ is being counted (its code is part of the budget)');
});

// The instructions the models read, as the tests read them (lighten-what-the-model-reads): a skill or Buddy's main instructions keep what every
// reading needs, and what a stage needs only sometimes lives in a reference file they name, read when needed. A sentence a test pins moved with its
// text into such a file; the test reads it there, never a weaker check.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const CORE = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (...p) => fs.readFileSync(path.join(CORE, ...p), 'utf8');
const refsOf = dir => { const d = path.join(CORE, dir, 'references'); return fs.existsSync(d) ? fs.readdirSync(d).filter(f => f.endsWith('.md')).sort().map(f => read(dir, 'references', f)) : []; };
// A reference file of Buddy's main instructions (core/agents/references/) or of a skill (core/skills/<skill>/references/).
export const agentRef = name => read('agents', 'references', name);
export const skillRef = (skill, name) => read('skills', skill, 'references', name);
// A skill whole: its SKILL.md first, then each of its reference files.
export const skillWithRefs = skill => [read('skills', skill, 'SKILL.md'), ...refsOf(path.join('skills', skill))].join('\n');

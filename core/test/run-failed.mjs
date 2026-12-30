// `npm run validate:failed` (R378): repeats only the tests that failed in the last quick run. Buddy names them in BUDDY_FAILED_TESTS (a JSON array);
// the files and the names run here are the ones that run recorded, so a line a test printed that looks like a failure changes nothing. It fails
// when none of the named tests is among them, or when one of them does not run: a run of nothing is never a pass.
import path from 'node:path';
import { dir, runTests, readRecord } from './_run.mjs';

const wanted = JSON.parse(process.env.BUDDY_FAILED_TESTS || '[]');
const failed = readRecord('quick-tests.jsonl').filter(t => !t.ok);
if (!failed.some(t => wanted.includes(t.name))) {
  console.error(`validate:failed: none of the tests asked for is among those that failed in the last quick run: ${wanted.join(', ') || '(none asked for)'}`);
  process.exit(1);
}
const core = path.dirname(dir);
const whole = t => path.resolve(core, t.name) === path.resolve(t.file);   // a file that failed as a whole is named by its path: its files run whole
const escape = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const patterns = failed.some(whole) ? [] : [...new Set(failed.map(t => `--test-name-pattern=^${escape(t.name)}$`))];
const r = runTests([...patterns, ...new Set(failed.map(t => path.relative(core, t.file)))], 'repeated-tests.jsonl');
const notRun = failed.filter(f => !r.tests.some(t => t.file === f.file && (whole(f) || t.name === f.name)));
if (notRun.length) console.error(`validate:failed: these did not run again: ${notRun.map(t => t.name).join(', ')}`);
process.exit(r.status || (notRun.length ? 1 : 0));

// Runs the fast test level (R200, R239): all core test files except the slowest integration suites, which run in validate:full (`--full`: every file).
// What each test did is left in .buddy/quick-tests.jsonl, for test/run-failed.mjs to repeat the ones that failed.
import fs from 'node:fs';
import path from 'node:path';
import { dir, runTests } from './_run.mjs';

const SLOW = /^(checkpointslice|init)(-\d+)?\.test\.mjs$|^(settle|prototypeinputs|milestonereview)\.test\.mjs$/;
const full = process.argv.includes('--full');
const files = fs.readdirSync(dir).filter(f => f.endsWith('.test.mjs') && (full || !SLOW.test(f))).sort().map(f => path.join('test', f));
process.exit(runTests(files, full ? 'all-tests.jsonl' : 'quick-tests.jsonl').status);

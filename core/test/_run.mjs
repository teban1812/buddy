// How Buddy's quick tests are started, by test/run-fast.mjs and by its repeat of the failed ones (test/run-failed.mjs): the same settings for both.
import './_start-again.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync, execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const dir = path.dirname(fileURLToPath(import.meta.url));
const local = path.join(dir, '..', '..', '.buddy');   // ignored by git, and no part of the code's fingerprint

// Runs `node --test` with `args` in core/ and returns its exit status and what each test did: [{ ok, name, file }], kept in .buddy/<record>.
export function runTests(args, record) {
  // Two settings for the tests' processes, to start fewer programs; nothing is written to anyone's git configuration.
  // On Windows the `git` found first may be a wrapper (cmd\git.exe) that starts the real one, two programs for each call: the real one's folder goes first.
  if (process.platform === 'win32') {
    const real = path.resolve(execFileSync('git', ['--exec-path'], { encoding: 'utf8' }).trim(), '..', '..', 'bin');
    if (fs.existsSync(path.join(real, 'git.exe'))) process.env.PATH = `${real}${path.delimiter}${process.env.PATH}`;
  }
  // No maintenance after a commit (a program more each time): the tests' repositories last seconds. Added to whatever configuration is already given this way.
  for (const [key, value] of [['maintenance.auto', 'false'], ['gc.auto', '0']]) {
    const n = Number(process.env.GIT_CONFIG_COUNT) || 0;
    Object.assign(process.env, { GIT_CONFIG_COUNT: String(n + 1), [`GIT_CONFIG_KEY_${n}`]: key, [`GIT_CONFIG_VALUE_${n}`]: value });
  }
  process.env.NODE_OPTIONS = `${process.env.NODE_OPTIONS ?? ''} --import=${pathToFileURL(path.join(dir, '_start-again.mjs')).href}`.trim();   // a program the system refused to start is asked for again
  fs.mkdirSync(local, { recursive: true }); const file = path.join(local, record);
  // Six files at a time, not one per core: where the machine limits how many programs start (an antivirus), more files at once mostly make each file, and each
  // program, slower, which the tests that time something notice. Measured on such a machine: the whole run took less at six than at four.
  const once = asked => {
    fs.rmSync(file, { force: true });
    const r = spawnSync(process.execPath, ['--test', '--test-concurrency=6', '--test-reporter=spec', '--test-reporter-destination=stdout',
      `--test-reporter=${pathToFileURL(path.join(dir, '_failed-reporter.mjs')).href}`, `--test-reporter-destination=${file}`, ...asked], { cwd: path.dirname(dir), stdio: 'inherit' });
    return { status: r.status ?? 1, tests: readRecord(record) };
  };
  const r = startedAgain(args, once);
  fs.writeFileSync(file, r.tests.map(t => `${JSON.stringify(t)}\n`).join(''));   // what a later repeat of the failed ones reads: every round
  return r;
}
// Runs `once(args)`, and again only the files the system refused to start (_failed-reporter.mjs), up to three times: they ran nothing, so no failure is hidden.
export function startedAgain(args, once) {
  let r = once(args);
  for (let i = 0; i < 3; i++) {
    const files = r.tests.filter(t => t.refused).map(t => t.file);
    if (!files.length) break;
    console.log(`The system refused to start ${files.length} test file(s); asked for again: ${files.map(f => path.basename(f)).join(', ')}`);
    const rest = r.tests.filter(t => !t.refused); const next = once([...args.filter(a => a.startsWith('--')), ...files.map(f => path.relative(path.dirname(dir), f))]);
    r = { status: rest.some(t => !t.ok) ? r.status : next.status, tests: [...rest, ...next.tests] };
  }
  return r;
}
export function readRecord(record) {
  try { return fs.readFileSync(path.join(local, record), 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l)); } catch { return []; }
}

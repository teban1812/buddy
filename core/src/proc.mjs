// Portable process helpers (Windows and Linux). Git is always run with an argument array, never through a shell string,
// so quoting, pipes and pathspecs behave the same on cmd.exe, PowerShell and POSIX shells.
import { spawn, spawnSync as spawnOnce } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const MAX = 1 << 27;

// `spawnSync` as Node has it, but a program the system refused to start is asked for again, a little later: Windows does it now and then (EPERM) when an
// antivirus is busy with many starts, and nothing ran, so asking again is safe. Without it a question to git went unanswered and Buddy read it as an answer
// ("the code changed"). A program that started, whatever it answered, is never run twice. Buddy's modules start programs with this one.
export const refusedStart = e => ['EPERM', 'EAGAIN', 'EBUSY'].includes(e?.code) && /^spawn/.test(e.syscall ?? '');
export const START_WAITS = [250, 1000, 3000];   // ms before each new try
const pause = ms => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
export function spawnSync(cmd, args, options, { spawn = spawnOnce, wait = pause } = {}) {
  let r = spawn(cmd, args, options);
  for (const ms of START_WAITS) { if (!refusedStart(r.error)) break; wait(ms); r = spawn(cmd, args, options); }
  return r;
}

// Runs `git <args>` in cwd and returns stdout, or '' on failure (with `stdoutOnError`, whatever stdout had; with `orNull`, null, to tell a failure from an
// empty answer); `env` adds variables (e.g. GIT_INDEX_FILE).
export function git(args, cwd, { stdoutOnError = false, orNull = false, env } = {}) {
  const r = spawnSync('git', args.filter(a => a !== ''), { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: MAX, ...(env ? { env: { ...process.env, ...env } } : {}) });
  return !r.error && r.status === 0 ? r.stdout : stdoutOnError ? r.stdout || '' : orNull ? null : '';
}

// True when `git <args>` exits with 0 (for questions such as "is this branch merged?").
export function gitOk(args, cwd) {
  return spawnSync('git', args, { cwd, stdio: 'ignore' }).status === 0;
}

// Where a branch stands against the trunk, read from git when asked and never stored (R63): 'merged' (the branch exists and is in main),
// 'pending' (it exists and is not), 'unknown' (no trunk, or the branch is not in this clone: it may have been merged and deleted on the host),
// 'none' (no branch named).
export function branchState(repo, branch) {
  if (!branch) return { state: 'none', trunk: null };
  const trunk = ['main', 'master'].find(t => gitOk(['rev-parse', '--verify', '--quiet', t], repo)) ?? null;
  if (!trunk || !gitOk(['rev-parse', '--verify', '--quiet', branch], repo)) return { state: 'unknown', trunk };
  return { state: gitOk(['merge-base', '--is-ancestor', branch, trunk], repo) ? 'merged' : 'pending', trunk };
}

// Which of `files` git says have changed, and which of them it does not know: asked in one call for all, not one per file (each is a program started). When one
// call cannot answer as one per file would (a path outside the repository or in a submodule fails the whole call, a nested repository is named as its folder,
// git names a path otherwise than it was given), each file is asked apart.
const covers = (f, p) => p === f || p.startsWith(`${f}/`);
function changedAmong(repo, prefix, files) {
  const each = () => files.filter(f => git(['status', '--porcelain', '--', f], repo).trim());
  if (files.length < 2) return each();
  const out = git(['--literal-pathspecs', 'status', '--porcelain', '-z', '--no-renames', '--untracked-files=all', '--', ...files], repo, { orNull: true });
  const paths = out?.split('\0').filter(Boolean).map(l => l.slice(3));   // named from the top of the repository, after two letters of state and a space
  if (!paths || paths.some(p => !files.some(f => covers(prefix + f, p)))) return each();
  return files.filter(f => paths.some(p => covers(prefix + f, p)));
}
function unknownAmong(repo, files) {
  const each = () => files.filter(f => !gitOk(['ls-files', '--error-unmatch', '--', f], repo));
  if (files.length < 2) return each();
  const paths = git(['--literal-pathspecs', 'ls-files', '-z', '--', ...files], repo, { orNull: true })?.split('\0').filter(Boolean);   // named from the folder asked in
  if (!paths || paths.some(p => !files.some(f => covers(f, p)))) return each();
  return files.filter(f => !paths.some(p => covers(f, p)));
}

// Commits at once the files an approval of the owner wrote, and only those (R281): `git commit --only`, so whatever else is changed or staged
// (Dev's work in progress) stays as it was. A file new to git is marked first so git knows it. Returns { committed, sha, files } or, when git
// cannot make the commit (not a repository, a hook refuses, .git read-only), { committed: false, why, files }: the approval stays written, it is
// never retried another way. approvalNote is the line the commands print about it.
export const APPROVAL = "chore: record the owner's ";   // the subject every such commit starts with: settle leaves them out
export function commitApproval(repo, files, what) {
  const [top = '', prefix = ''] = git(['rev-parse', '--show-toplevel', '--show-prefix'], repo).split('\n').map(l => l.trim()); const rel = [...new Set(files.filter(Boolean).map(f => path.relative(repo, path.resolve(repo, f)).split(path.sep).join('/')))];
  if (!top) return { committed: false, why: 'this folder is not a git repository', files: rel };
  const changed = changedAmong(repo, prefix, rel); if (!changed.length) return { committed: false, nothing: true, files: rel };
  const run = args => spawnSync('git', args, { cwd: repo, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  const fresh = unknownAmong(repo, changed); if (fresh.length) run(['add', '--intent-to-add', '--', ...fresh]);
  const c = run(['commit', '--only', '-q', '-m', `${APPROVAL}${what}`.slice(0, 100), '--', ...changed]);
  if (c.status !== 0) { if (fresh.length) run(['reset', '-q', '--', ...fresh]); return { committed: false, why: (`${c.stderr || ''}${c.stdout || ''}`.trim().split('\n').filter(Boolean).pop() || c.error?.message || 'git refused the commit').slice(0, 200), files: changed }; }
  return { committed: true, sha: git(['rev-parse', '--short', 'HEAD'], repo).trim(), files: changed };
}
export const approvalNote = r => r.nothing ? '' : r.committed ? `committed the owner's approval (${r.sha}): ${r.files.join(', ')}`
  : `the owner's approval is recorded but not committed (${r.why}): commit only ${r.files.join(', ')}, or tell the owner`;
// Commits the approval and prints its line: on standard error, so a command's --json output stays one JSON document.
export const recordApproval = (repo, files, what) => { const r = commitApproval(repo, files, what); const n = approvalNote(r); if (n) console.error(n); return r; };

// True when the project's package.json has that script.
export function hasNpmScript(repo, name) {
  try { return !!JSON.parse(fs.readFileSync(path.join(repo, 'package.json'), 'utf8')).scripts?.[name]; } catch { return false; }
}

// How to run `npm run <name>`: { cmd, args, shell, label }, or null when package.json has no such script. npm is run through
// the shell on Windows (npm is npm.cmd there), with a fixed command line: the name is one of ours, never user input.
export function npmScriptCommand(repo, name) {
  if (!/^[a-z][a-z0-9:-]*$/.test(name) || !hasNpmScript(repo, name)) return null;
  const label = `npm run ${name}`;
  return process.platform === 'win32' ? { cmd: label, args: [], shell: true, label } : { cmd: 'npm', args: ['run', name], shell: false, label };
}

// How to run the project's validate command for a test level (`fast`, `full` or `deep`), or null when there is none (R200, R239):
// `fast` (default) uses validate.sh or npm `validate`; `full` uses npm `validate:full` and falls back to `fast` when absent;
// `deep` uses npm `validate:deep` with no fallback. `failed` is npm `validate:failed`, the project's way to repeat only the tests named to it.
export function validateCommand(repo, level = 'fast') {
  if (level === 'failed') return npmScriptCommand(repo, 'validate:failed');
  if (level === 'deep') return npmScriptCommand(repo, 'validate:deep');
  if (level === 'full') { const full = npmScriptCommand(repo, 'validate:full'); if (full) return full; }
  const sh = fs.existsSync(path.join(repo, 'validate.sh'));
  if (sh && !(process.platform === 'win32' && hasNpmScript(repo, 'validate'))) return { cmd: 'bash', args: ['./validate.sh'], shell: false, label: 'validate.sh' };
  return npmScriptCommand(repo, 'validate');
}

// The names of the tests a run reports as failed (R155), read line by line from its output in the common formats: node --test (TAP "not ok N - name"
// and the spec reporter's "✖ name (12ms)"), dotnet test ("Failed Name [12 ms]"), xUnit v3's own runner ("Name [FAIL]") and vitest ("FAIL file > name", "× name");
// `reported` is how many failed by the runner's own count ("fail 3", "Failed: 3", "Errors: 1, Failed: 3", "Tests 3 failed"), null when it says none, to
// know whether every name was read: xUnit's errors (a clean-up that failed) name no test, so counting them has everything repeated.
const ANSI = /\x1b\[[0-9;]*[A-Za-z]/g;
const VITEST_LONG = /^\s*FAIL\s+(\S.*?)\s*$/, VITEST_SHORT = /^\s*[×✗] (.+?)(?: \d+(?:\.\d+)?m?s)?\s*$/;
const FAILED = [/^\s*not ok \d+ - (.+?)\s*(?:#.*)?$/, /^\s*✖ (.+?)(?: \(\d+(?:\.\d+)?m?s\))?\s*$/, /^\s*Failed (\S.*?) \[[^\]]*\]\s*$/, /^\s*(\S.*) \[FAIL\]\s*$/, VITEST_LONG, VITEST_SHORT];
const COUNTED = [/^\s*(?:ℹ|#) fail (\d+)\s*$/, /^\s*(?:Failed!|Passed!).*?\bFailed:\s*(\d+)/, /^\s*Failed:\s*(\d+)\s*$/, /\bTotal: \d+, Errors: (\d+), Failed: (\d+),/, /^\s*Tests\s+(\d+) failed\b/];
// vitest prints a failed test twice, "FAIL file > group > name" and "× name": the short one is dropped, or a name read twice would hide one not read.
function failureReader() {
  const names = new Set(), long = new Set(), short = new Set(); let reported = null;
  return {
    line(raw) {
      const line = raw.replace(ANSI, '').replace(/\r$/, '');
      for (const re of COUNTED) { const m = re.exec(line); if (m) { reported = (reported ?? 0) + Number(m[1]) + Number(m[2] ?? 0); return; } }
      if (/^\s*✖ failing tests:?\s*$/.test(line)) return;
      for (const re of FAILED) { const m = re.exec(line); if (m) { const name = m[1].trim(); if (name) { names.add(name); if (re === VITEST_LONG) long.add(name); if (re === VITEST_SHORT) short.add(name); } return; } }
    },
    result: () => ({ names: [...names].filter(n => !short.has(n) || ![...long].some(l => l.endsWith(` > ${n}`))), reported }),
  };
}
export function readFailures(output) { const r = failureReader(); for (const l of String(output || '').split('\n')) r.line(l); return r.result(); }
export const failedTestNames = output => readFailures(output).names;

// One check at a time tests on the computer (queue-checks-on-one-machine). The turn is one small file in the system's temporary folder naming who tests;
// validaterun.mjs takes it, waiting while another check holds it, and touches it while the tests run. One not touched for `staleMs` is left over from a
// check that was cut, and the next takes it. It belongs to the process of the check, not to one run: the parts and the repeat of the failed tests are
// one turn, given back by `inTurn` when the check's tests end. Queueing is a help, never a reason not to test: where the file cannot be written, or after
// `maxWaitMs`, the check tests anyway. What the tests run is told it is inside a turn (BUDDY_IN_TURN), so a check of theirs does not wait for its parent;
// a test under `node --test` queues only with a file of its own (BUDDY_TURN_FILE).
export const TURN = { touchMs: 5000, staleMs: 40_000, pollMs: 2000, maxWaitMs: 60 * 60_000 };
export const turnFile = (env = process.env) => env.BUDDY_IN_TURN ? null : env.BUDDY_TURN_FILE || (env.NODE_TEST_CONTEXT ? null : path.join(os.tmpdir(), 'buddy-testing.json'));
const readTurn = file => {
  let at; try { at = fs.statSync(file).mtimeMs; } catch { return null; }
  let held = {}; try { held = JSON.parse(fs.readFileSync(file, 'utf8')) ?? {}; } catch { /* being written: its date says whether it is alive */ }
  return { ...held, at };
};
const touch = file => { try { const now = new Date(); fs.utimesSync(file, now, now); } catch { /* gone: nothing to keep */ } };
export function giveBack(file, id) { try { if (readTurn(file)?.id === id) fs.rmSync(file); } catch { /* left over: it grows stale */ } }

// One try to take the turn for `me` ({ id, project, pid }): { got }, { holder } (another has it), { cannot } (the file cannot be written) or {} (ask again).
export function tryTurn(file, me, { staleMs = TURN.staleMs } = {}) {
  const sign = () => JSON.stringify({ ...me, since: new Date().toISOString() });
  try { fs.writeFileSync(file, sign(), { flag: 'wx' }); return { got: true }; } catch (e) { if (e.code !== 'EEXIST' && !fs.existsSync(file)) return { cannot: true }; }
  const held = readTurn(file);
  if (!held) return {};
  if (held.id === me.id) { touch(file); return { got: true }; }
  if (Date.now() - held.at < staleMs) return { holder: held };
  // Left over. Of those that see it at once only one may take it: each claim is a file made once (never removed to be made again while the left-over is there),
  // and a claim that was itself cut is passed over with the next number. Whoever claims looks again before writing.
  const claim = `${file}.taking-${String(held.id).replace(/[^\w-]/g, '')}`;
  for (let n = 1; n <= 20; n++) {
    const mine = `${claim}-${n}`;
    try { fs.writeFileSync(mine, '', { flag: 'wx' }); } catch (e) {
      if (e.code !== 'EEXIST') return { cannot: true };
      try { if (Date.now() - fs.statSync(mine).mtimeMs < staleMs) return { holder: held }; } catch { return {}; }
      continue;
    }
    try {
      const again = readTurn(file);
      if (!again || again.id !== held.id || Date.now() - again.at < staleMs) return {};
      fs.writeFileSync(file, sign()); return { got: true };
    } catch { return { cannot: true }; } finally { fs.rmSync(mine, { force: true }); }
  }
  return { cannot: true };
}
// Waits for the turn, saying once for whom, and returns { got?, gaveUp?, cut?, waitedMs }: `cut` when `alive` says the check that asked is gone.
export async function waitTurn(file, me, { say = () => {}, alive = () => true, pollMs = TURN.pollMs, maxWaitMs = TURN.maxWaitMs, staleMs } = {}) {
  const t0 = Date.now(); const said = new Set(); let waited = false, cannot = 0;
  const took = () => (waited ? Date.now() - t0 : 0);
  for (;;) {
    if (!alive()) return { cut: true };
    const r = tryTurn(file, me, { staleMs });
    if (r.got) return { got: true, waitedMs: took() };
    cannot = r.cannot ? cannot + 1 : 0;
    if (cannot >= 3) return { waitedMs: took() };
    if (r.holder) {
      waited = true; const who = r.holder.project;
      if (who && !said.has(who)) { said.add(who); say(`Waiting for the tests of ${who} to end on this computer`); }
    }
    if (waited && Date.now() - t0 >= maxWaitMs) { say(`Waited ${Math.round(maxWaitMs / 60_000)} minutes for the tests of ${[...said].pop() ?? 'another check'}: testing without waiting any longer`); return { gaveUp: true, waitedMs: took() }; }
    await new Promise(done => setTimeout(done, r.cannot || r.holder ? pollMs : 20));
  }
}
// Keeps the turn fresh while the tests run; gives it back if the check that asked for them is gone. -> stop(), which touches it a last time.
export function holdTurn(file, me, alive, { touchMs = TURN.touchMs } = {}) {
  const beat = setInterval(() => {
    if (!alive()) { clearInterval(beat); giveBack(file, me.id); } else if (readTurn(file)?.id === me.id) touch(file);
  }, touchMs);
  return () => { clearInterval(beat); if (readTurn(file)?.id === me.id) touch(file); };
}

const MY_TURN = `${process.pid}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
let gaveUp = false;   // one longest wait for each check, not one for each of its scripts
// Runs `fn`, which runs the tests of one check, and gives the turn back when they end.
export function inTurn(fn) {
  try { return fn(); } finally { gaveUp = false; const file = turnFile(); if (file) giveBack(file, MY_TURN); }
}

// Runs the project's validate command and returns { status, stdout, stderr, timedOut, failed }. It is stopped after `timeoutSec` seconds (default
// 30 minutes; the environment variable BUDDY_VALIDATE_TIMEOUT, in seconds, changes it) and everything it started is ended with it.
// A stopped validate has status 124 and says so in stderr.
export const VALIDATE_TIMEOUT_SEC = 30 * 60;
export const validateLimit = timeoutSec => { const env = Number(process.env.BUDDY_VALIDATE_TIMEOUT); return timeoutSec ?? (env > 0 ? env : VALIDATE_TIMEOUT_SEC); };
// `script` names an npm script to run in place of the level's command (a part of the quick tests).
export function runValidate(repo, { timeoutSec, level = 'fast', env: extra, script } = {}) {
  const c = script ? npmScriptCommand(repo, script) : validateCommand(repo, level);
  if (!c) return { status: 127, missing: true, stdout: '', stderr: level === 'deep' ? 'no npm validate:deep script found in package.json' : 'no validate.sh and no npm validate script found' };
  const sec = validateLimit(timeoutSec);
  const file = gaveUp ? null : turnFile();
  const turn = file ? { file, me: { id: MY_TURN, pid: process.pid, project: path.basename(path.resolve(repo)) } } : undefined;
  // the time limit is of the tests: the wait for the turn is added to it, and what validaterun says while it waits goes straight to standard error
  const run = spawnSync(process.execPath, [fileURLToPath(new URL('./validaterun.mjs', import.meta.url)), JSON.stringify({ c, cwd: repo, timeoutMs: sec * 1000, turn })], { env: { ...process.env, ...extra }, encoding: 'utf8', stdio: ['pipe', 'pipe', turn ? 'inherit' : 'pipe'], maxBuffer: MAX, timeout: sec * 1000 + 30000 + (turn ? TURN.maxWaitMs : 0), killSignal: 'SIGKILL' });
  let r; try { r = JSON.parse(run.stdout); } catch { return { status: 124, timedOut: true, stdout: '', stderr: `validate did not report back after ${sec} seconds and was stopped` }; }
  gaveUp ||= !!r.gaveUp;
  const waited = r.waitedMs ? { waitedMs: r.waitedMs } : {};
  if (r.timedOut) return { ...waited, status: 124, timedOut: true, failed: r.failed, stdout: r.stdout, stderr: `${r.stderr}\nvalidate was stopped after ${sec} seconds (BUDDY_VALIDATE_TIMEOUT or --validate-timeout, in seconds, changes the limit); everything it started was ended` };
  return { ...waited, status: r.status, stdout: r.stdout, stderr: r.stderr, timedOut: false, failed: r.failed };
}

// The same for a program that is not waited for: Node throws this refusal when it is started.
export async function startAgain(start, { wait = ms => new Promise(r => setTimeout(r, ms)) } = {}) {
  for (const ms of START_WAITS) { try { return start(); } catch (e) { if (!refusedStart(e)) throw e; await wait(ms); } }
  return start();
}

// Runs a command given by npmScriptCommand/validateCommand with a time limit, so it never hangs silently. On timeout the
// whole process tree is stopped (taskkill /T on Windows, the process group elsewhere): npm runs its script in a child
// shell, and stopping npm alone would leave that shell running. Resolves { status, stdout, stderr, timedOut, ms, failed };
// status is null when it was stopped. Only the end of the output is kept; `failed` (readFailures) is read from all of it as it arrives.
export async function runWithTimeout(c, { cwd, timeoutMs }) {
  const child = await startAgain(() => spawn(c.cmd, c.args, { cwd, shell: c.shell, windowsHide: true, detached: process.platform !== 'win32', stdio: ['ignore', 'pipe', 'pipe'] }));
  const win = process.platform === 'win32'; const t0 = Date.now(); const KEEP = 1 << 16;
  return new Promise(resolve => {
    let out = '', err = '', timedOut = false, done = false;
    const keep = (s, d) => (s + d).slice(-KEEP);
    const failures = failureReader(); const half = { out: '', err: '' };   // the line of each stream not yet ended
    const read = (k, d) => { const lines = (half[k] + d).split('\n'); half[k] = lines.pop().slice(-KEEP); for (const l of lines) failures.line(l); };
    const finish = status => { if (done) return; done = true; clearTimeout(timer); failures.line(half.out); failures.line(half.err); resolve({ status, stdout: out, stderr: err, timedOut, ms: Date.now() - t0, failed: failures.result() }); };
    child.stdout.setEncoding('utf8'); child.stderr.setEncoding('utf8');   // a character cut between two pieces stays whole
    child.stdout.on('data', d => { out = keep(out, d); read('out', d); }); child.stderr.on('data', d => { err = keep(err, d); read('err', d); });
    const timer = setTimeout(() => {
      timedOut = true;
      try { if (win) spawnSync('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore' }); else process.kill(-child.pid, 'SIGKILL'); } catch { /* already gone */ }
      setTimeout(() => finish(null), 3000).unref();   // a pipe held by a process that could not be stopped must not hang us
    }, timeoutMs);
    child.on('error', e => { err = keep(err, e.message); finish(127); });
    child.on('close', code => finish(timedOut ? null : code));
  });
}

// A copy of the repository's index at `to`, to read the working tree through it (`git add -A` into the copy stages nothing in the real index).
// git trusts an entry's size and modification time (to the second) to say a file did not change, unless the entry is as new as the index file
// ("racy"): a file edited within a second of being staged, with the same size, would then keep its old content in the copy. The copy is dated
// the first second of 1970, so every entry counts as racy and git reads the files' content. That costs seconds in a large repository, so what is only
// shown (the board, read again and again) passes `quick`: the copy keeps the index's own date and git reads only what it would for `git status`.
export function copyIndex(repo, to, { quick = false } = {}) {
  const real = git(['rev-parse', '--path-format=absolute', '--git-path', 'index'], repo).trim();
  if (real && fs.existsSync(real)) { const at = quick ? Math.floor(fs.statSync(real).mtimeMs / 1000) : 1; fs.copyFileSync(real, to); fs.utimesSync(to, at, at); }
}

// The test copy (try-while-buddy-builds, AC1): a worktree of the delivered commit beside the project (`<project>-try`), never inside it, where the project's
// own tests, linters and watchers would find a second copy of it; one per project, moved to each delivered commit, so the owner tries while Buddy builds on in
// his own copy. It is started with the project's own start command (npm `start`, after installing its dependencies and loading its seed), detached, its output in the copy's
// .buddy/try.log; whatever it started last time is stopped first, only when it is still the copy's (else the log says why). A project with no start command gets no copy and is tried as before.
export function tryCopy(repo, { launch = launchDetached, commandOf = commandLineOf, ports = { free: freePort, busy: portBusy } } = {}) {
  // the project's start command, or the default library's (`dev:pages`, which has no `start`: fix-what-the-trial-found, AC5)
  const run = hasNpmScript(repo, 'start') ? 'start' : hasNpmScript(repo, 'dev:pages') ? 'dev:pages' : null; if (!run) return { why: 'no start command' };
  const common = git(['rev-parse', '--path-format=absolute', '--git-common-dir'], repo).trim(); const commit = git(['rev-parse', 'HEAD'], repo).trim();
  if (!common || !commit) return { why: 'not a git repository with a commit' };
  const dir = `${path.dirname(common)}-try`; const local = path.join(dir, '.buddy'); const pid = path.join(local, 'try.pid');
  const mine = fs.existsSync(dir) && git(['-C', dir, 'rev-parse', '--path-format=absolute', '--git-common-dir'], repo).trim() === common;
  const ok = fs.existsSync(dir) ? mine && gitOk(['-C', dir, 'checkout', '-q', '--detach', '--force', commit], repo) : gitOk(['worktree', 'add', '-q', '--detach', dir, commit], repo);
  if (!ok) return { dir, why: fs.existsSync(dir) ? `${dir} exists and is not a copy git can move to the delivered commit` : `git could not add a worktree at ${dir}` };
  fs.mkdirSync(local, { recursive: true }); fs.writeFileSync(path.join(local, '.gitignore'), '*\n');
  // what it started last time is stopped only when the saved process is still the copy's: its command line names the copy's folder (launchDetached starts it there)
  const log = path.join(local, 'try.log'); let note = ''; let old = 0; try { old = Number(fs.readFileSync(pid, 'utf8')); } catch { /* nothing started */ }
  const line = old ? commandOf(old) : ''; if (line === null) note = `the process ${old} saved last time could not be checked, so it was not stopped\n`;
  else if (line && !line.includes(dir)) note = `the process ${old} saved last time is no longer the test copy, so it was not stopped\n`;
  else if (line) try { if (process.platform === 'win32') spawnSync('taskkill', ['/pid', String(old), '/T', '/F'], { stdio: 'ignore' }); else process.kill(-old, 'SIGTERM'); } catch { /* already gone */ }
  fs.writeFileSync(log, note);
  return { commit, ...startCopy(dir, run, log, { launch, ports }) };
}
// Starts the copy where it is, with its own start command; `data` first installs what it needs and loads its sample data, as for a newly delivered commit.
function startCopy(dir, run, log, { launch, ports, data = true }) {
  const pid = path.join(dir, '.buddy', 'try.pid'); let p = {}; try { p = JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf8')); } catch { /* read as none */ }
  // the sample data: the project's own seed (`seed`, or the default library's `db:seed:local` after its `db:migrate:local`), before the start
  const seed = ['seed', 'db:seed:local'].find(n => p.scripts?.[n]) ?? null; const pre = seed === 'db:seed:local' && p.scripts['db:migrate:local'] ? ['db:migrate:local', seed] : seed ? [seed] : [];
  // its dependencies: the project's own setup when it has one (the default library's also writes the local settings the app needs, such as its sign-in secret), else npm install
  const command = run === 'start' ? 'npm start' : `npm run ${run}`; const deps = p.scripts?.setup ? ['npm run setup'] : p.dependencies || p.devDependencies ? ['npm install --no-audit --no-fund'] : [];
  const cmd = [...(data ? [...deps, ...pre.map(n => `npm run ${n}`)] : []), command].join(' && ');
  // free ports for the copy, never the ones development uses (A2): PORT, and each `<NAME>_PORT` the start script reads; a port the script keeps (written in it) that is busy stops the copy
  const script = String(p.scripts?.[run] || ''); const env = { PORT: String(ports.free()) };
  for (const n of new Set(script.match(/\b[A-Z][A-Z0-9_]*_PORT\b/g) || [])) env[n] = String(ports.free());
  const kept = [...new Set([...script.matchAll(/(?:--port|-p|--listen|\bPORT=)[= ]*(\d{2,5})\b|localhost:(\d{2,5})\b/g)].map(m => m[1] || m[2]))].filter(n => !Object.values(env).includes(n));
  const busy = kept.filter(n => ports.busy(Number(n)));
  fs.appendFileSync(log, `TRY COPY: starting; its address is written here once it answers; Buddy asks it for ${Object.entries(env).map(([k, v]) => `${k}=${v}`).join(', ')}${kept.length ? `; its start command keeps port ${kept.join(', ')}` : ''}\n`);
  if (busy.length) { fs.appendFileSync(log, `not started: port ${busy.join(', ')} kept by the start command ${busy.length === 1 ? 'is' : 'are'} busy (development may be using ${busy.length === 1 ? 'it' : 'them'}); stop what uses it or read PORT in the start command\n`); return { dir, command, seed, setup: !!p.scripts?.setup, log, started: false, busy }; }
  const started = launch(cmd, dir, log, env, [kept[0] || env.PORT]); if (started) fs.writeFileSync(pid, String(started));
  return { dir, command, seed, setup: !!p.scripts?.setup, log, started: !!started };
}
// The test copy as it is now, opened again when it is off (`buddy try open`): it stops with the computer or with the tool that started it, and its log then still names
// an address nobody answers at. It stays at its commit and only its start command runs, never its setup nor its sample data, so what the owner made in it stays.
export function openCopy(repo, { launch = launchDetached, commandOf = commandLineOf, ports = { free: freePort, busy: portBusy } } = {}) {
  const common = git(['rev-parse', '--path-format=absolute', '--git-common-dir'], repo).trim(); const dir = `${path.dirname(common)}-try`; const log = path.join(dir, '.buddy', 'try.log');
  if (!common || !fs.existsSync(log) || git(['-C', dir, 'rev-parse', '--path-format=absolute', '--git-common-dir'], repo).trim() !== common) return { state: 'none' };
  const run = ['start', 'dev:pages'].find(n => hasNpmScript(dir, n)); if (!run) return { state: 'none' };
  const url = [...fs.readFileSync(log, 'utf8').matchAll(/^TRY COPY: open (https?:\/\/[^\s;]+)/gm)].pop()?.[1] ?? null; const answers = !!url && ports.busy(Number(new URL(url).port || (url.startsWith('https') ? 443 : 80)));
  let old = 0; try { old = Number(fs.readFileSync(path.join(dir, '.buddy', 'try.pid'), 'utf8')); } catch { /* nothing started */ }
  const line = old ? commandOf(old) : ''; const alive = !!line && line.includes(dir);
  if (alive && (answers || !url)) return { state: answers ? 'open' : 'starting', dir, url, log };
  if (answers) return { state: 'unsure', dir, url, log };   // the owner may have started it himself; or another program took its port
  if (alive) return { state: 'silent', dir, url, log };
  fs.writeFileSync(log, ''); return { state: 'started', ...startCopy(dir, run, log, { launch, ports, data: false }) };
}
export const openCopyText = t => ({ none: () => 'TRY COPY: none to open: it is prepared when a change is delivered, in a project with a start command',
  open: () => `TRY COPY: open ${t.url}, it answers`, starting: () => `TRY COPY: still starting; ${t.log} says where to open it once it answers`,
  unsure: () => `TRY COPY: ${t.url} answers, but not from what Buddy started: look whether it is the copy (${t.dir}, perhaps started by the owner) before giving the address; nothing was started`,
  silent: () => `TRY COPY: its process still runs but ${t.url} does not answer; nothing was started: look at ${t.log}`,
  started: () => (t.busy ? `TRY COPY: it was off and could not be opened again: port ${t.busy.join(', ')} is busy` : t.started ? `TRY COPY: it was off; opened again with ${t.command}, at the same version and with the data it had; where, once it answers, is in ${t.log}` : `TRY COPY: it was off and ${t.command} did not start`) })[t.state]();
// A port nobody uses, asked of the system (a server that listens on port 0); a port is busy when something answers on it, on either loopback address.
const nodeOut = code => spawnSync(process.execPath, ['-e', code], { encoding: 'utf8' }).stdout.trim();
export const freePort = () => Number(nodeOut("const s=require('net').createServer().listen(0,()=>{console.log(s.address().port);s.close()})"));
export const portBusy = n => nodeOut(`let o=0;for(const h of ['127.0.0.1','::1'])require('net').connect(${Number(n)},h).on('connect',function(){console.log('busy');this.destroy()}).on('error',()=>{})`).includes('busy');
// trywatch.mjs starts it, keeps its output in the log and says there where it answers; it leads the process group, and the copy's folder is on its command line.
function launchDetached(cmd, cwd, log, env = {}, ports = []) {
  const c = spawn(process.execPath, [fileURLToPath(new URL('./trywatch.mjs', import.meta.url)), cwd, log, JSON.stringify({ cmd, ports })], { cwd, detached: true, windowsHide: true, env: { ...process.env, ...env }, stdio: 'ignore' });
  c.on('error', () => {}); c.unref(); return c.pid;
}
// A process's command line, '' when it is not running, null when it cannot be read (ps, or PowerShell on Windows).
function commandLineOf(pid) {
  const r = process.platform === 'win32' ? spawnSync('powershell', ['-NoProfile', '-Command', `(Get-CimInstance Win32_Process -Filter "ProcessId=${Number(pid)}").CommandLine`], { encoding: 'utf8', windowsHide: true })
    : spawnSync('ps', ['-o', 'command=', '-p', String(Number(pid))], { encoding: 'utf8' });
  return r.error || (r.status && r.stderr.trim()) ? null : r.stdout.trim();
}
export const tryCopyText = t => (t.why === 'no start command' ? 'TRY COPY: none: this project has no start command (npm start, or npm run dev:pages); the owner tries it as before'
  : t.why ? `TRY COPY: not prepared: ${t.why}; the owner tries it as before` : `TRY COPY: ${t.dir} at ${t.commit.slice(0, 7)}, ${t.busy ? `not started, port ${t.busy.join(', ')} is busy` : t.started ? `starting with ${t.command}` : `${t.command} did not start`}${t.seed ? `, sample data from npm run ${t.seed}` : t.setup ? ', no seed script of its own, its setup may load sample data: look at the copy before telling the owner what to enter' : ', with no sample data (no seed script): tell the owner what to enter for each criterion that needs data'}; ${t.started ? 'where to open it, once it answers, or why it did not start,' : 'why'} is in ${t.log}`);
// A command's usage is the comment at the head of its script, its one source: `buddy help <command>` prints it whole, written as `buddy <command>`
// (the identifiers of Buddy's own construction left out); a refusal prints its first part, the lines before the first empty comment line.
export function usageOf(file, { short = false } = {}) {
  const head = [];
  for (const l of fs.readFileSync(file, 'utf8').split('\n').slice(1)) { if (!l.startsWith('//')) break; head.push(l.replace(/^\/\/ ?/, '')); }
  const end = short && head.includes('') ? head.indexOf('') : head.length; const cmd = path.basename(file, '.mjs');
  return head.slice(0, end).join('\n').replace(new RegExp(`(?:node core/bin/)?\\b${cmd}\\.mjs\\b`, 'g'), `buddy ${cmd}`).replace(/ ?\((?:RQ|R|Q)\d+(?:, (?:RQ|R|Q)\d+)*\)/g, '');
}

// The first option in `args` that the command's script does not have (its usage and its code name every option it reads), or null; `--help` is always known.
// A command refuses an option it does not know, never ignores it (link-question-batch-to-slice): a mistyped --slice must not run as if it were not there.
export function unknownOption(file, args) {
  const known = new Set(['--help', ...(fs.readFileSync(file, 'utf8').match(/--[a-z][a-z-]*/g) ?? [])]);
  for (const a of args) { if (a === '--') return null; const m = /^--[A-Za-z][\w-]*/.exec(a); if (m && !known.has(m[0])) return m[0]; }
  return null;
}

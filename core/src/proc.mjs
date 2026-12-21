// Portable process helpers (Windows and Linux). Git is always run with an argument array, never through a shell string,
// so quoting, pipes and pathspecs behave the same on cmd.exe, PowerShell and POSIX shells.
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const MAX = 1 << 27;

// Runs `git <args>` in cwd and returns stdout, or '' on failure (with `stdoutOnError`, whatever stdout had); `env` adds variables (e.g. GIT_INDEX_FILE).
export function git(args, cwd, { stdoutOnError = false, env } = {}) {
  try { return execFileSync('git', args.filter(a => a !== ''), { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: MAX, ...(env ? { env: { ...process.env, ...env } } : {}) }); }
  catch (e) { return stdoutOnError ? (e.stdout || '').toString() : ''; }
}

// True when `git <args>` exits with 0 (for questions such as "is this branch merged?").
export function gitOk(args, cwd) {
  try { execFileSync('git', args, { cwd, stdio: 'ignore' }); return true; } catch { return false; }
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

// Commits at once the files an approval of the owner wrote, and only those (R281): `git commit --only`, so whatever else is changed or staged
// (Dev's work in progress) stays as it was. A file new to git is marked first so git knows it. Returns { committed, sha, files } or, when git
// cannot make the commit (not a repository, a hook refuses, .git read-only), { committed: false, why, files }: the approval stays written, it is
// never retried another way. approvalNote is the line the commands print about it.
export const APPROVAL = "chore: record the owner's ";   // the subject every such commit starts with: settle leaves them out
export function commitApproval(repo, files, what) {
  const top = git(['rev-parse', '--show-toplevel'], repo).trim(); const rel = [...new Set(files.filter(Boolean).map(f => path.relative(repo, path.resolve(repo, f)).split(path.sep).join('/')))];
  if (!top) return { committed: false, why: 'this folder is not a git repository', files: rel };
  const changed = rel.filter(f => git(['status', '--porcelain', '--', f], repo).trim()); if (!changed.length) return { committed: false, nothing: true, files: rel };
  const run = args => spawnSync('git', args, { cwd: repo, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  const fresh = changed.filter(f => !gitOk(['ls-files', '--error-unmatch', '--', f], repo)); if (fresh.length) run(['add', '--intent-to-add', '--', ...fresh]);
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
// `deep` uses npm `validate:deep` with no fallback.
export function validateCommand(repo, level = 'fast') {
  if (level === 'deep') return npmScriptCommand(repo, 'validate:deep');
  if (level === 'full') { const full = npmScriptCommand(repo, 'validate:full'); if (full) return full; }
  const sh = fs.existsSync(path.join(repo, 'validate.sh'));
  if (sh && !(process.platform === 'win32' && hasNpmScript(repo, 'validate'))) return { cmd: 'bash', args: ['./validate.sh'], shell: false, label: 'validate.sh' };
  return npmScriptCommand(repo, 'validate');
}

// Runs the project's validate command and returns { status, stdout, stderr, timedOut }. It is stopped after `timeoutSec` seconds (default
// 30 minutes; the environment variable BUDDY_VALIDATE_TIMEOUT, in seconds, changes it) and everything it started is ended with it.
// A stopped validate has status 124 and says so in stderr.
export const VALIDATE_TIMEOUT_SEC = 30 * 60;
export function runValidate(repo, { timeoutSec, level = 'fast' } = {}) {
  const c = validateCommand(repo, level);
  if (!c) return { status: 127, missing: true, stdout: '', stderr: level === 'deep' ? 'no npm validate:deep script found in package.json' : 'no validate.sh and no npm validate script found' };
  const env = Number(process.env.BUDDY_VALIDATE_TIMEOUT); const sec = timeoutSec ?? (env > 0 ? env : VALIDATE_TIMEOUT_SEC);
  const run = spawnSync(process.execPath, [fileURLToPath(new URL('./validaterun.mjs', import.meta.url)), JSON.stringify({ c, cwd: repo, timeoutMs: sec * 1000 })], { encoding: 'utf8', maxBuffer: MAX, timeout: sec * 1000 + 30000, killSignal: 'SIGKILL' });
  let r; try { r = JSON.parse(run.stdout); } catch { return { status: 124, timedOut: true, stdout: '', stderr: `validate did not report back after ${sec} seconds and was stopped` }; }
  if (r.timedOut) return { status: 124, timedOut: true, stdout: r.stdout, stderr: `${r.stderr}\nvalidate was stopped after ${sec} seconds (BUDDY_VALIDATE_TIMEOUT or --validate-timeout, in seconds, changes the limit); everything it started was ended` };
  return { status: r.status, stdout: r.stdout, stderr: r.stderr, timedOut: false };
}

// Runs a command given by npmScriptCommand/validateCommand with a time limit, so it never hangs silently. On timeout the
// whole process tree is stopped (taskkill /T on Windows, the process group elsewhere): npm runs its script in a child
// shell, and stopping npm alone would leave that shell running. Resolves { status, stdout, stderr, timedOut, ms };
// status is null when it was stopped.
export function runWithTimeout(c, { cwd, timeoutMs }) {
  const win = process.platform === 'win32'; const t0 = Date.now(); const KEEP = 1 << 16;
  return new Promise(resolve => {
    let out = '', err = '', timedOut = false, done = false;
    const keep = (s, d) => (s + d).slice(-KEEP);
    const finish = status => { if (done) return; done = true; clearTimeout(timer); resolve({ status, stdout: out, stderr: err, timedOut, ms: Date.now() - t0 }); };
    const child = spawn(c.cmd, c.args, { cwd, shell: c.shell, windowsHide: true, detached: !win, stdio: ['ignore', 'pipe', 'pipe'] });
    child.stdout.on('data', d => { out = keep(out, d); }); child.stderr.on('data', d => { err = keep(err, d); });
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
// the first second of 1970, so every entry counts as racy and git reads the files' content.
export function copyIndex(repo, to) {
  const real = git(['rev-parse', '--path-format=absolute', '--git-path', 'index'], repo).trim();
  if (real && fs.existsSync(real)) { fs.copyFileSync(real, to); fs.utimesSync(to, 1, 1); }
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
  let p = {}; try { p = JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf8')); } catch { /* read as none */ }
  // the sample data: the project's own seed (`seed`, or the default library's `db:seed:local` after its `db:migrate:local`), before the start
  const seed = ['seed', 'db:seed:local'].find(n => p.scripts?.[n]) ?? null; const pre = seed === 'db:seed:local' && p.scripts['db:migrate:local'] ? ['db:migrate:local', seed] : seed ? [seed] : [];
  // its dependencies: the project's own setup when it has one (the default library's also writes the local settings the app needs, such as its sign-in secret), else npm install
  const command = run === 'start' ? 'npm start' : `npm run ${run}`; const deps = p.scripts?.setup ? ['npm run setup'] : p.dependencies || p.devDependencies ? ['npm install --no-audit --no-fund'] : [];
  const cmd = [...deps, ...pre.map(n => `npm run ${n}`), command].join(' && ');
  // free ports for the copy, never the ones development uses (A2): PORT, and each `<NAME>_PORT` the start script reads; a port the script keeps (written in it) that is busy stops the copy
  const script = String(p.scripts?.[run] || ''); const env = { PORT: String(ports.free()) };
  for (const n of new Set(script.match(/\b[A-Z][A-Z0-9_]*_PORT\b/g) || [])) env[n] = String(ports.free());
  const kept = [...new Set([...script.matchAll(/(?:--port|-p|--listen|\bPORT=)[= ]*(\d{2,5})\b|localhost:(\d{2,5})\b/g)].map(m => m[1] || m[2]))].filter(n => !Object.values(env).includes(n));
  const busy = kept.filter(n => ports.busy(Number(n)));
  const opens = `http://localhost:${kept[0] || env.PORT}`;
  fs.appendFileSync(log, `TRY COPY: open ${opens}; it asks for ${Object.entries(env).map(([k, v]) => `${k}=${v}`).join(', ')}${kept.length ? `; its start command keeps port ${kept.join(', ')}` : ''}\n`);
  if (busy.length) { fs.appendFileSync(log, `not started: port ${busy.join(', ')} kept by the start command ${busy.length === 1 ? 'is' : 'are'} busy (development may be using ${busy.length === 1 ? 'it' : 'them'}); stop what uses it or read PORT in the start command\n`); return { dir, commit, command, seed, setup: !!p.scripts?.setup, log, started: false, busy, opens }; }
  const started = launch(cmd, dir, log, env); if (started) fs.writeFileSync(pid, String(started));
  return { dir, commit, command, seed, setup: !!p.scripts?.setup, log, started: !!started, opens };
}
// A port nobody uses, asked of the system (a server that listens on port 0); a port is busy when something answers on it, on either loopback address.
const nodeOut = code => spawnSync(process.execPath, ['-e', code], { encoding: 'utf8' }).stdout.trim();
export const freePort = () => Number(nodeOut("const s=require('net').createServer().listen(0,()=>{console.log(s.address().port);s.close()})"));
export const portBusy = n => nodeOut(`let o=0;for(const h of ['127.0.0.1','::1'])require('net').connect(${Number(n)},h).on('connect',function(){console.log('busy');this.destroy()}).on('error',()=>{})`).includes('busy');
// The shell keeps the copy's folder on its command line (and, on POSIX, stays the group's leader: `; exit` keeps it from handing itself over to the last command).
function launchDetached(cmd, cwd, log, env = {}) {
  const fd = fs.openSync(log, 'a'); const c = spawn(process.platform === 'win32' ? `cd /d "${cwd}" && ${cmd}` : `cd "${cwd}" && ${cmd}; exit $?`, { cwd, shell: true, detached: true, windowsHide: true, env: { ...process.env, ...env }, stdio: ['ignore', fd, fd] });
  c.on('error', () => {}); c.unref(); fs.closeSync(fd); return c.pid;
}
// A process's command line, '' when it is not running, null when it cannot be read (ps, or PowerShell on Windows).
function commandLineOf(pid) {
  const r = process.platform === 'win32' ? spawnSync('powershell', ['-NoProfile', '-Command', `(Get-CimInstance Win32_Process -Filter "ProcessId=${Number(pid)}").CommandLine`], { encoding: 'utf8', windowsHide: true })
    : spawnSync('ps', ['-o', 'command=', '-p', String(Number(pid))], { encoding: 'utf8' });
  return r.error || (r.status && r.stderr.trim()) ? null : r.stdout.trim();
}
export const tryCopyText = t => (t.why === 'no start command' ? 'TRY COPY: none: this project has no start command (npm start, or npm run dev:pages); the owner tries it as before'
  : t.why ? `TRY COPY: not prepared: ${t.why}; the owner tries it as before` : `TRY COPY: ${t.dir} at ${t.commit.slice(0, 7)}, ${t.busy ? `not started, port ${t.busy.join(', ')} is busy` : t.started ? `started with ${t.command}` : `${t.command} did not start`}${t.seed ? `, sample data from npm run ${t.seed}` : t.setup ? ', no seed script of its own, its setup may load sample data: look at the copy before telling the owner what to enter' : ', with no sample data (no seed script): tell the owner what to enter for each criterion that needs data'}; where to open it is in ${t.log}`);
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

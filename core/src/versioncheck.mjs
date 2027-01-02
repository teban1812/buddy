// The version checks the board, the digest and the panels start and never wait for (keep-board-from-waiting): the library and Buddy's published versions
// are asked in a process of their own that goes on when its starter ends, and keeps its answer in .buddy/ for a later board. One check of each kind at a
// time in a project: `.buddy/<kind>-check.lock` says one is under way, and a check that was killed stops counting (its process is gone, or it is too old).
// Two processes, both this file: `launch` is detached (it outlives its starter) and only waits for `work`, started with a hidden console, so the git it
// runs opens no window on Windows.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { buddyDir, ensureBuddyDir, isGitRepo } from './gitdir.mjs';
import { libraryNews, buddyVersions, newestTag, newestTags, BUDDY_REPO } from './libupdate.mjs';

const SELF = fileURLToPath(import.meta.url);
// Nobody waits for this process, so a slow host gets the time `buddy library update` gives it to say its versions, not the 20 s of a check somebody waits for.
export const ASK_MS = 2 * 60_000;
// Longer than any check, past which one is taken as lost: asking (2 min), then, for a newer library, its two versions fetched one after the other, each with
// up to 5 min to fetch and 1 min for each of its other three git calls (init.mjs, fetchLibrary): 18 min at the very worst.
export const LIMIT_MS = 20 * 60_000;
const STARTING_MS = 60_000;            // a lock with no process written in it yet
const lockOf = (repo, kind) => path.join(buddyDir(repo), `${kind}-check.lock`);
const age = f => { try { return Date.now() - fs.statSync(f).mtimeMs; } catch { return null; } };
const held = f => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return null; } };
const alive = pid => { try { process.kill(pid, 0); return true; } catch (e) { return e.code === 'EPERM'; } };
function running(f) {
  const ms = age(f); if (ms == null || ms > LIMIT_MS) return false;
  const pid = held(f)?.pid; return pid ? alive(pid) : ms < STARTING_MS;
}
export const underWay = (repo, kind) => isGitRepo(repo) && running(lockOf(repo, kind));

const create = (f, token) => { try { fs.writeFileSync(f, JSON.stringify({ token }), { flag: 'wx' }); return true; } catch { return false; } };
// Takes the lock: true when this caller holds it. A lost check's lock is replaced by one caller only: the one that creates the mark named after it.
function take(f, token) {
  if (create(f, token)) return true;
  let st; try { st = fs.statSync(f); } catch { return create(f, token); }
  if (running(f)) return false;
  const mark = `${f}.${Math.floor(st.mtimeMs)}`;
  if (!create(mark, token)) { if (age(mark) > STARTING_MS) fs.rmSync(mark, { force: true }); return false; }
  fs.rmSync(f, { force: true }); return create(f, token);
}
function release(repo, kind, token) {
  const f = lockOf(repo, kind); if (held(f)?.token !== token) return;
  fs.rmSync(f, { force: true });
  for (const n of fs.readdirSync(path.dirname(f))) if (n.startsWith(`${path.basename(f)}.`)) fs.rmSync(path.join(path.dirname(f), n), { force: true });
}

// The check itself, in the `work` process.
export function work(kind, repo, now, { newest = newestTag, askMs = ASK_MS } = {}) {
  if (kind === 'library') libraryNews(repo, now, pin => newest(pin, askMs), true);
  else buddyVersions(repo, '0.0.0', now, () => (newest === newestTag ? newestTags : newest)({ library: BUDDY_REPO, local: false }, askMs), true);   // the running version only matters when the answer is read
}

const detached = args => spawn(process.execPath, [SELF, ...args], { detached: true, stdio: 'ignore', windowsHide: true, cwd: os.tmpdir() }).on('error', () => {}).unref();
// Starts the check of `kind` (library or buddy) unless one is under way; it never waits and never fails its caller. True when a check is under way.
export function startCheck(repo, kind, now, launch = detached) {
  if (!isGitRepo(repo)) return false;   // nowhere to keep the answer
  const token = `${process.pid}.${Date.now()}.${Math.random().toString(36).slice(2)}`;
  try {
    ensureBuddyDir(repo); if (!take(lockOf(repo, kind), token)) return underWay(repo, kind);
    try { launch(['launch', kind, path.resolve(repo), now, token]); } catch { release(repo, kind, token); return false; }
    return true;
  } catch { return false; }
}

if (process.argv[1] && path.resolve(process.argv[1]) === SELF) {
  const [mode, kind, repo, now, token] = process.argv.slice(2);
  if (mode === 'launch') {
    const f = lockOf(repo, kind);
    if (held(f)?.token === token) fs.writeFileSync(f, JSON.stringify({ token, pid: process.pid }));
    spawnSync(process.execPath, [SELF, 'work', kind, repo, now, token], { stdio: 'ignore', windowsHide: true, timeout: LIMIT_MS });
    release(repo, kind, token);
  } else if (mode === 'work') work(kind, repo, now);
}

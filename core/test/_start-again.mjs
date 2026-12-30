// Loaded in every process of Buddy's tests (test/_run.mjs): the tests start many programs themselves, and a start the system refused for an instant
// (src/proc.mjs, `spawnSync`) is asked for again here too. Nothing ran, so no test's result changes: only the ones that failed for that no longer do. It does not reach the start of a whole test file: Node's runner keeps its own `spawn`, and _run.mjs asks for that file again.
import cp from 'node:child_process';
import { syncBuiltinESMExports } from 'node:module';

// The same words as src/proc.mjs, which it does not load: it runs in every process, also in a copy of these files alone.
const refusedStart = e => ['EPERM', 'EAGAIN', 'EBUSY'].includes(e?.code) && /^spawn/.test(e.syscall ?? '');
const START_WAITS = [250, 1000, 3000];
const pause = ms => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
const { spawn, spawnSync, execFileSync, execSync } = cp;
cp.spawnSync = (...a) => { let r = spawnSync(...a); for (const ms of START_WAITS) { if (!refusedStart(r.error)) break; pause(ms); r = spawnSync(...a); } return r; };
const throwing = f => (...a) => { for (const ms of START_WAITS) { try { return f(...a); } catch (e) { if (!refusedStart(e)) throw e; pause(ms); } } return f(...a); };
cp.spawn = throwing(spawn); cp.execFileSync = throwing(execFileSync); cp.execSync = throwing(execSync);   // `spawn` is what npm starts a script with
syncBuiltinESMExports();

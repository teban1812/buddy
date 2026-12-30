// Runs the project's validate command with a time limit and prints the result as JSON. It is a separate process so that the checkpoint,
// which is synchronous, can wait for it and still have the whole process tree of validate stopped when the time is over (runWithTimeout).
// Before the tests it takes this computer's turn to test (`turn`, in proc.mjs), and keeps it fresh while they run; the check gives it back.
import { runWithTimeout, waitTurn, holdTurn } from './proc.mjs';
const { c, cwd, timeoutMs, turn } = JSON.parse(process.argv[2]);
let waited = {}, stop;
if (turn) {
  const alive = () => { try { process.kill(turn.me.pid, 0); return true; } catch (e) { return e.code === 'EPERM'; } };
  process.stderr.on('error', () => {});   // the check that was listening may be gone
  const t = await waitTurn(turn.file, turn.me, { alive, say: line => process.stderr.write(`${line}\n`) });
  if (t.cut) process.exit(1);
  waited = { waitedMs: t.waitedMs, ...(t.gaveUp ? { gaveUp: true } : {}) };
  if (t.got) stop = holdTurn(turn.file, turn.me, alive);
}
process.env.BUDDY_IN_TURN = '1';   // a check the tests run does not wait for this one
const r = await runWithTimeout(c, { cwd, timeoutMs });
stop?.();
process.stdout.write(JSON.stringify({ ...r, ...waited }), () => process.exit(0));

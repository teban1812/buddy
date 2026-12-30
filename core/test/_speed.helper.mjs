import { execFileSync } from 'node:child_process';

// A time limit judges the code and not the machine: it is a free machine's limit, grown as far as five plain git spawns are slower at that moment, at most to double.
const FREE_MS = 500;   // what the five take, at most, on a free machine
const five = () => { const t = Date.now(); for (let i = 0; i < 5; i++) execFileSync('git', ['--version'], { stdio: 'ignore' }); return Date.now() - t; };
export function timed(freeLimit, what) {
  const before = five(); const t = Date.now(); what(); const took = Date.now() - t; const yard = Math.max(before, five());
  const limit = Math.round(freeLimit * Math.min(2, Math.max(1, yard / FREE_MS)));
  return { ok: took < limit, said: `took ${took} ms, limit ${limit} ms (free machine ${freeLimit} ms; five git spawns ${yard} ms)` };
}

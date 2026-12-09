import { readSlice, moveSlice, howtoSet } from '../src/slicestore.mjs';

// From 0.6.0 a change is made ready only once each criterion says how the owner will try it (write-the-way-to-try-first): Buddy writes them while it
// refines. Tests that are about something else make a change ready through this, which writes the ways to try still missing first; a milestone needs none.
export const HOWTO = { steps: 'Use it as a reader would', expect: 'It does what the criterion says' };
export function withWays(d, id) {
  const s = readSlice(d, id); if (s.data.kind === 'milestone' || String(s.data.created || '') < '2026-11-26') return;   // as the rule: opened before 0.6.0, none is asked
  for (const c of s.data.criteria || []) if (!(s.data.howto || []).some(h => h.criterion === c.id)) { try { howtoSet(d, id, c.id, HOWTO); } catch { return; } }   // a state where none is written: the move says why
}
export const toReady = (d, id, opts) => { withWays(d, id); return moveSlice(d, id, 'ready', opts); };

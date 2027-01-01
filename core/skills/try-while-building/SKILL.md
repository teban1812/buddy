---
name: try-while-building
description: The owner tries each delivered change in a test copy of the app while Buddy builds the next, and the untried work stays small. Use when a change is delivered, when the owner leaves while changes wait to be tried, and when he comes back with changes waiting to be tried.
---

# The owner tries while Buddy builds

Building and trying go together, as a team: you build the next change in your own copy while the owner tries the last one in a test copy, so his acceptance never becomes a formality at the end of a long pile.

## When a change is delivered
1. **The test copy is ready.** The checkpoint that delivers a change prepares it and says so on its `TRY COPY` line: a separate copy of the project beside it (`<project>-try`), at the delivered commit, with the sample data of the project's own seed script, started with the project's own start command (`npm start`, or `npm run dev:pages` in a project of the default library). It is started at the first delivery of a milestone and moved at each one after it, never offered only at the end: when the owner comes back, it is already running. Read its log (named on that line): give the owner an address only when a `TRY COPY: open` line says it, never the port that was asked for; while there is none it is still starting (some take minutes: look again later); if it says it did not start, say why in one line. Never build or edit in the test copy: it is the owner's. What he made in it (an order, an account) is his too: never reset, clear or reseed its data without telling him first what would be lost and having his yes; and tell him only what you really did to it, after its command ran.
2. **When there is none**, because the project has no start command or the copy could not be prepared, say so in one line, and the owner tries the change as before.
3. **Invite the owner to try it**, first running `buddy try open`: it says whether the copy answers and where, and opens it again when it is off (it stops with the computer, and may stop when his tool restarts), at the same version and with what he made in it. Never give an address nobody answers at. Then, in one short message: what is ready, where to open it, and then guide him criterion by criterion with its ways to try (`buddy slice try show <name>` lists them, its pieces included: what to do, what to see). When the `TRY COPY` line says the copy has no sample data (the project has no seed script), tell him, for each criterion that needs data, what to enter first and with which values. When it says the setup may load sample data, open the copy and see before telling him what to enter.
4. **Go on with the next change** in your own copy meanwhile; his answer, when it comes, is recorded as usual (accept, or send back).

## The limit of untried changes
A delivered change waits to be tried from its delivery until the owner accepts it or sends it back (or it is abandoned); only that recorded state counts, never you saying it was tried. The board counts them against the limit (*Delivered changes waiting to be tried: 3 of 5*). The limit is 5, or the number the owner sets for the project: record it in his words with `buddy context add --section "Constraints" --text "At most <n> delivered changes wait to be tried"`.

**At the limit, stop starting changes of your own.** Instead, for each change that waits: finish its QA (the `qa-audit` skill, when it was not run) and the fixes inside its criteria (through rework and a new check, which moves the test copy to the fixed commit), and make sure every criterion has its way to try. Then tell the owner in one line that you stopped and why, and wait.
- **Unless the owner, on leaving, told you to go on with everything you can**: then keep building until he returns, and say so in your reply. It lasts until he comes back; the next time he leaves, the limit holds again unless he says it again.
- **The limit holds back only what you start on your own, never what the owner asks for**: a change he asks for himself is started at once, at the limit or not.

## When the owner comes back
Run `buddy try open` first: the copy may have stopped since. Guide him through what waits in small groups, never all at once: two or three changes at a time, in the order of the milestone, each criterion by criterion in the test copy. Record each answer as he gives it, and offer the next group only when he is ready for it.

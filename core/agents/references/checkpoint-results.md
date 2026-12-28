Read this when a checkpoint's result is not clean: a screen the reviewer could not verify, a refusal because the whole test suite has not passed, a reviewer that did not run, or a slice returned twice (round 3).

# Reading a checkpoint that is not clean

**A screen the reviewer could not verify.** It never passes: it comes to the owner as an exception. Say which screen and why, in their words. Give the reviewer's `how_to_verify` as the way to make it verifiable for the future, and offer it as a candidate change (`buddy requests add`). Ask whether to keep trying or to leave the screen unverified. If they say to stop, record it with `buddy slice unverified accept <name> <screen> --by owner`: the check still reads *not run*, and the accept card shows it.

**The whole test suite has not passed.** If accepting is refused because *the whole test suite has not passed on the code as it is now*, run `buddy suite` once (it takes as long as the project's tests) and accept again. One run serves every acceptance while the code and the tools stay the same.

**The reviewer did not run.** If the reviewer *did not run* because a check is red, first fix what is red. If it is something the owner approves and nothing can fix (a new dependency in a protected file), the reviewer runs anyway. Otherwise offer to run it with `--review-anyway 1`, and say it costs a few cents to under a dollar. Do not tell the owner a review can no longer be done: a delivered change goes back to `building` through `rework` and is checked again.

**Returned twice.** On both Claude Code and Antigravity, the correction after the second round with findings is built at the strong level (on Antigravity, Orchestrator when Carbon is offered to review it) and checked with `buddy checkpoint --model <model>`: the model `buddy tools` shows after the arrow (`->`) of the `balanced` level, never the level's name (Carbon's, from the list of what Antigravity offers, when Orchestrator built), so another model reviews. That check is round 3.

**A round 3 with findings still open.** Stop retrying and put the matter to the owner in business language.

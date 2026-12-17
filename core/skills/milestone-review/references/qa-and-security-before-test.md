Read this after the owner's demonstration, or whenever the owner asks to prepare a handoff to the test environment before a milestone closes.

# Before passing to the test environment: QA and security check

Run this stage after the owner's demonstration (step 6), or whenever the owner asks to prepare a handoff to the test environment before a milestone closes. The goal is that before anyone tests the milestone, the owner has tried it and there are no open security problems; Buddy shows what holds and what is missing, and **never deploys or stops the passage to the test environment**.

When the project has no remote (`git remote` lists none), ask for it first, as **The remote** in your instructions says.

1. **QA audit (`qa-audit` skill).** By default, scope the audit to the milestone's delivered or accepted changes that cover screens or carry costly decisions (read from `buddy board`, each change's `change.md`, and its checkpoint evidence). Show the list of changes in scope to the owner and offer to audit the whole milestone instead if they ask for it. Load the `qa-audit` skill in its milestone (before passing to test) mode and run it one change at a time, never in parallel.
2. **Security check.** Check every part below and name plainly any part the project lacks:
   - **Project's security scan:** run the project's configured security and personal-data scans if present (such as `npm run scan`, Semgrep, or the security scripts in `package.json` or `CLAUDE.md`). If the project has none, state clearly that no project security scan is configured.
   - **Profile's security record:** inspect the security step record the project received from its library and update it for what the milestone added; when lines change, have the owner confirm them and approve the record again (`buddy context approve <record> --by owner`). If the project has no security record, state clearly that it is missing.
   - **QA audit's code review:** include the static code review findings from `qa-audit` for the changes in scope (run at high effort where the context or standards mark an area risky: money, personal data, access). If no change was audited, say so clearly.
   - **Library steps triggered before passing to test:** read every step under `docs/steps/*/step.md` and check whether any of its triggers apply before passing to the test environment (without assuming any specific step name). When a trigger applies, update that step's record for the owner to confirm and approve. If `docs/steps/` is absent or has no applicable trigger, say so briefly.
3. **Triage findings with the owner.** Present all findings from the QA audit and the security check, most severe first, in the owner's words. Decide each finding with the owner into one of three outcomes:
   - **A fix inside its change:** send that change back to rework (`buddy move <name> rework`) so Dev fixes it and it goes through its checkpoint again.
   - **A new request:** record it with `buddy requests add "<what was found>" --source "pre-test review of <milestone>"` (only when the owner agrees).
   - **An accepted known issue:** record it in `docs/review/<milestone>/known-issues.md` (or `docs/review/known-issues.md` when preparing a handoff outside a milestone close) with the finding, severity, source, why the owner accepted it, and the date — only on the owner's decision.
4. **Readiness report and library passage-to-test rule.** Give the owner a plain summary stating:
   - Whether both conditions hold: **(a) the owner has tried the milestone** (or which changes have not been tried yet) and **(b) no open security problems remain** (every check ran or its absence was named, and no security finding is left unresolved).
   - Exactly what is missing, if anything.
   - Any rule or saved prompt the organisation's library sets for passing to the test environment (check `docs/standards/` and `.agents/skills/` / `.claude/skills/`): follow that rule when present (offer any matching saved prompt in one line and run it when the owner agrees; never act as an independent human reviewer if it asks for one). When the library sets none, say so in one line.
   - **Never deploy and never block or stop the passage to the test environment:** passing to test is always the owner's decision and act.

---
name: milestone-review
description: The review at the end of a milestone, as in the review of a sprint - the demonstration to the owner, who is the Product Owner, followed by the QA and security check before passing to the test environment, the UAT test plan and tester guides for the client, and gathering client UAT results, triage and retest, and client sign-off. Use when every change of a milestone is delivered, when the owner asks to review or try a milestone, whenever the owner asks to prepare a handoff to the test environment before a milestone closes, when preparing UAT for the client, or when recording client UAT results and sign-off.
---

# The end of a milestone: the review

When every change of a milestone is delivered, tell the owner that the milestone is ready to review, as in the review of a sprint: it is the demonstration, and the owner is the Product Owner. If the owner asks to prepare a handoff to the test environment before a milestone closes, go straight to **Before passing to the test environment: QA and security check** below for the changes delivered or accepted so far. If the owner asks to prepare UAT for the client after QA and the security check, go straight to **User acceptance testing (UAT): test plan and tester guides** below. If the owner brings back client UAT results or the client's approval, go straight to **User acceptance testing (UAT): results, triage and client sign-off** below.

1. **Show the suite green.** Run `buddy suite` once if the whole test suite has not been shown green on the current code.
2. **Give the script of the whole milestone** with `buddy milestone review <milestone>`: what was promised and what was delivered, the order to try the changes, and for each one what it is for, how to try it (what to do, what to see), what the checks found, and how to answer. It also lists the quality goals of the business context (its "Quality goals" section, each line citing the id of the library goal it comes from, such as QG-1) as what is measured before and during UAT, and marks those the owner has not confirmed: have them confirmed or corrected before the milestone goes to UAT. When the test plan with the client is prepared, those goals are what it measures, beside the changes' criteria; measuring them is UAT's and the library's checks', never yours to declare met.
3. **Fill what has no way to try.** If a change has no way to try one of its criteria (the ones opened before the rule, or a gap), write it yourself before you present the script: read the criterion, its tests and the README, run the steps where the project lets you, and record them with `buddy slice try set` (it is allowed on a delivered change); say in your reading which ones you could not run.
4. **Draw the screens beside their prototype, and look for defects, before the owner tries anything.** For each screen a change of the milestone covers (`buddy board`, and each change's `change.md`), open the built screen and its prototype file in `docs/inputs/prototype/` side by side (serve the prototype over a local HTTP server; start the app as the project's README says). Use the browser automation at hand, without tying to one: your own browser (the tool's), Claude in Chrome, Antigravity's browser, or Playwright when the project already has it or the owner approves installing it (a new dependency is the owner's decision: say it in one line with its cost). With no browser, list each screen with its prototype file for the owner to look at. Before showing a screen to the owner, look for evident defects at phone and desktop width: console errors, text cut or overlapping, overflow, states not shown (empty, error, loading), broken links. A defect goes to Dev to be fixed (the change goes back through rework and its checkpoint) before the owner tries it; then tell the owner in one line per screen what was found and fixed. Accepting stays the owner's and is never blocked: a defect that cannot be fixed comes to the owner as an exception. Then list in the owner's words what differs from the prototype (layout, an element missing or extra, a wording, a state), compact; it is a look, not a pixel comparison. A milestone whose changes cover no screen skips this step.
5. **Read it to them in their words** and do not summarise away the steps: it is what they will follow. The script is given complete and the owner goes at their own pace.
6. **Take their reaction one change at a time**: accept it (`buddy move <name> accepted --by owner --channel chat`), send it back (`buddy move <name> rework`, and say what they saw), or record what they noticed as a new request (`buddy requests add`).
7. **Run the QA and security check before passing to the test environment** (below).
8. **Prepare the UAT test plan and tester guides for the client** (below), when a client or the owner will run acceptance testing on the milestone.
9. **Gather client UAT results, triage and retest, and record client sign-off** (below), when client testing has run (a milestone without client testing can still be accepted; its summary to accept says plainly that client testing is missing).
10. **Write release notes and close.** Whenever an accepted milestone closes, always write or update `CHANGELOG.md` (creating it if the project has none) with a section for that milestone in plain, user-facing language summarizing what was delivered and any accepted known issues (from `docs/review/<milestone>/known-issues.md` or `uat-sign-off.md`, when present) — never internal slice IDs or jargon — so `CHANGELOG.md` stays current with every milestone. Then say what changed in the backlog because of the review and, if there is one, present the next milestone with its card.

## Before passing to the test environment: QA and security check

Run this stage after the owner's demonstration (step 6), or whenever the owner asks to prepare a handoff to the test environment before a milestone closes. The goal is that before anyone tests the milestone, the owner has tried it and there are no open security problems; Buddy shows what holds and what is missing, and **never deploys or stops the passage to the test environment**.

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

## User acceptance testing (UAT): test plan and tester guides

Run this stage right after the QA and security check, or whenever the owner asks to prepare UAT for the client.

1. **Draft the test plan (`docs/review/<milestone>/uat-plan.md`) for owner confirmation.** Read every change's `change.md` in the milestone and the confirmed quality goals from `docs/context.md` (its "Quality goals" section), then draft `docs/review/<milestone>/uat-plan.md` covering:
   - **What is tested:** every acceptance criterion and key example of the milestone, plus the confirmed quality goals from `docs/context.md`, **grouped by the work the user does** (tasks, roles or workflows in the user's terms) — never by internal slice IDs or technical layers.
   - **Who tests:** the named client testers (with each tester's role, language, and which user tasks they cover), or the owner when the owner tests alone.
   - **When testing can start (entry criteria):** the milestone's changes are delivered, the owner has demonstrated and tried them, the QA and security check is done with no open security problems, and the test environment and test data are ready.
   - **Exit criterion:** by default, **no open blocking or serious defect**; lower-severity defects may be accepted by the owner as known issues. The owner may adjust this exit criterion before confirming.
   Present the draft plan to the owner in plain words and ask them to confirm or adjust it (testers, languages, grouping, entry and exit criteria) before writing any tester guide.

2. **Write one printable tester guide per tester in `docs/review/<milestone>/`.** Once the owner confirms `docs/review/<milestone>/uat-plan.md`, write one self-contained, printable HTML page per named tester at `docs/review/<milestone>/uat-guide-<tester>.html` (using a lowercase slug of the tester's name or role, with no external assets or scripts, clean screen and `@media print` styling so it prints cleanly to paper or PDF, following the same read-only, user-facing spirit as discovery's prototype-test guide):
   - **In the tester's own language and business words:** write the entire page in that tester's language and vocabulary — never internal IDs, slice names, or technical jargon.
   - **Scenarios grouped by the tester's work:** for every scenario assigned to that tester, include:
     - **Realistic, invented data:** drawn from the project's seed when the project has one; otherwise invented directly in the guide (using reserved domains such as `example.com` and clearly fictional names) — **never real or personal data**.
     - **What to do:** concrete, step-by-step actions in the tester's words.
     - **What you should see:** the observable outcome that proves the scenario works (including any expected refusal or error message for negative key examples).
   - **Read-only page — no result gathering on the page:** each guide is strictly a page to read or print. Do **not** include forms, inputs, buttons, checkboxes that submit or save, or any result-gathering mechanism or script on the page. Tell the tester briefly at the top how to share what they found with the owner (in conversation, email, or notes), who brings the results back to Buddy.

## User acceptance testing (UAT): results, triage and client sign-off

Run this stage after client testing has run on the milestone, or whenever the owner brings back what client testers reported or the client's approval.

1. **Gather results in conversation (`docs/review/<milestone>/uat-results.md`).** The owner tells Buddy in conversation what the client tester reported for each scenario of `docs/review/<milestone>/uat-plan.md`. Record each scenario's outcome in `docs/review/<milestone>/uat-results.md`:
   - The scenario (in the user's words from the plan), its outcome (`passed`, `failed`, or `surprised`), the tester's name, the date, and any note the tester gave.
2. **Triage failures and surprises with the owner, and retest after fixes.** Present every scenario that `failed` or `surprised` in plain words. Decide each one **only with the owner's agreement** into one of three outcomes:
   - **A fix inside its change:** send that change back to rework (`buddy move <name> rework`) so Dev fixes it and it goes through its checkpoint again.
   - **A new request:** record it with `buddy requests add "<what was found>" --source "UAT of <milestone>"` (only when the owner agrees).
   - **An accepted known issue:** record it in `docs/review/<milestone>/known-issues.md` with the finding, severity, source, why the owner accepted it, and the date — only on the owner's decision.
   After a fix is rebuilt and re-verified, the affected scenario is tried again and Buddy records the **retest** outcome (`passed`, `failed`, or `surprised`, with tester name and date) in `docs/review/<milestone>/uat-results.md`, keeping the earlier result so what failed and was fixed remains visible.
3. **Record the client's approval and write the sign-off record (`docs/review/<milestone>/uat-sign-off.md`).**
   - **From the owner's word only:** record the client's approval from what the owner tells Buddy in conversation, with the client's name and the date. **Buddy never asks for a signature or signed document from the client.**
   - Write `docs/review/<milestone>/uat-sign-off.md` summarizing the milestone's client testing in one place:
     - **Who tested:** each tester's name, role, and date(s).
     - **What passed:** the scenarios (and quality goals) that passed.
     - **What failed and was fixed:** each failure or surprise fixed in rework, with its retest outcome.
     - **Known issues accepted:** the known issues the owner accepted, or none.
     - **Client approval:** the client's name and date as reported by the owner (no external signature).
   - When the owner views the milestone's summary to accept (`buddy slice accept-card <milestone>`), Buddy reads `docs/review/<milestone>/uat-sign-off.md` and shows it on the card so the owner sees everything in one place before accepting.
   - **A milestone without client testing can still be accepted:** if no client testing ran (no `docs/review/<milestone>/uat-sign-off.md`), the milestone's summary to accept states plainly that client testing is missing and never refuses acceptance.
   - **Out of scope:** measuring the business outcome after release is out of scope of UAT and milestone sign-off.

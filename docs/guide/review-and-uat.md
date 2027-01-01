# Review, QA and client UAT

When every change in a milestone is delivered — or whenever you are ready to hand work to a test environment — Buddy guides you through **Act 3: Verification & Testing**. From the owner's demonstration to the QA and security check, the UAT plan and printable client guides, and client sign-off, every step produces plain markdown or HTML under `docs/review/` and leaves every decision to you.

This page covers the milestone-level verification flow in detail. For the per-slice checkpoint during development and on-demand audits, see [Working alone](working-alone.md#when-the-checkpoint-stops-you). For the first project setup and initial milestone, see [Getting started](getting-started.md).

## 1. Milestone review and owner demonstration

When every change in a milestone is delivered, ask Buddy to review the milestone (he also offers it automatically):

1. **The full suite passes.** Buddy runs `buddy suite` once if the whole test suite has not passed on the current code. One green run covers acceptance while the code and tools stay the same.
2. **The review script.** Buddy prepares the script (`buddy milestone review <milestone>`): what was promised and delivered, the order to try each change, how to try every acceptance criterion (what to do and what to see), what the checks found (a criterion a change and its pieces share is written once), and the **quality goals** from `docs/context.md` that UAT will measure (marking any you have not confirmed yet). If a criterion is missing its way to try, he fills it in before presenting the script (`buddy slice try set`).
3. **Built screens beside the prototype.** When the milestone covers prototype screens, Buddy opens each built screen beside its original in `docs/inputs/prototype/` using the browser at hand, at phone and desktop width, *before* you try anything. He looks for evident defects (console errors, cut or overlapping text, overflow, missing states, broken links), sends them back to Dev to be fixed through the checkpoint, and reports in one line per screen what he found and fixed plus a compact list of any remaining differences from the prototype.
4. **Your demonstration.** You try each change at your own pace and react one change at a time: accept it (`buddy move <change> accepted --by owner`), send it back to rework (`buddy move <change> rework`) with what you saw, or log something new you noticed as a request (`buddy requests add`).

## 2. Pre-test QA and security check

Right after your demonstration — or **whenever you ask to prepare a handoff to the test environment, even before a milestone closes** — Buddy runs the QA and security check for the delivered or accepted changes:

- **QA audit.** By default, Buddy runs the `qa-audit` skill on the changes that cover screens or carry costly decisions (or on the whole milestone if you ask), one change at a time, looking for functional bugs, edge cases and code issues.
- **Security check.** Buddy runs every applicable check and states plainly anything the project lacks:
  - **Project's security scan:** your configured security and personal-data scans (such as `npm run scan`, Semgrep, or the security scripts in `package.json`).
  - **Profile's security record:** updates the security checklist record the project received from its library for what the milestone added; any changed lines are confirmed by you and the record is approved again (`buddy context approve`).
  - **QA audit's static code review:** the security and code-quality findings from `qa-audit`, with extra care in areas your context or standards mark as risky (money, personal data, access).
  - **Library steps triggered before test:** Buddy inspects every step under `docs/steps/*/step.md` and runs any whose triggers apply before passing to the test environment, updating its record for your confirmation and approval.

### Triage and readiness report

Buddy presents all findings, most severe first, in your words. With your agreement, each finding becomes one of three outcomes:

- **A fix inside its change:** sent back to rework (`buddy move <change> rework`) so Dev fixes it and it passes the checkpoint again.
- **A new request:** logged in the backlog (`buddy requests add`) for a later milestone.
- **An accepted known issue:** recorded in `docs/review/<milestone>/known-issues.md` (or `docs/review/known-issues.md` outside a milestone close) with its severity, source, your reason and the date.

Buddy then gives you a plain **readiness report** stating whether both conditions hold — **(a) you have tried the work** and **(b) no open security problems remain** — and naming anything still missing. If your organisation's library sets a rule or saved prompt for passing to the test environment, Buddy follows it or offers it in one line. **Buddy never deploys and never blocks the passage to test:** moving to the test environment is always your decision.

## 3. UAT test plan and printable client guides

When a client (or you) will run user acceptance testing (UAT), Buddy drafts the test plan and, once you confirm it, generates a guide for each tester:

1. **Test plan (`docs/review/<milestone>/uat-plan.md`).** Buddy drafts a plan covering every acceptance criterion, every key example and every confirmed quality goal in `docs/context.md`, **grouped by the work the user does** (tasks, roles or workflows — never by internal slice IDs or technical layers). It names who tests (and in which language), the entry criteria (delivered, demonstrated, QA/security clean, test environment and data ready) and the default exit criterion (**no open blocking or serious defect**; lower-severity defects may be accepted as known issues). You confirm or adjust the plan before any guide is written.
2. **Printable tester guides (`docs/review/<milestone>/uat-guide-<tester>.html`).** For each named tester, Buddy writes one self-contained, printable HTML page in that tester's own language and business vocabulary:
   - Scenarios grouped by that tester's work, with concrete steps (**what to do**) and observable results (**what you should see**, including expected refusals for negative examples).
   - **Realistic invented data:** drawn from the project's seed when present, or invented directly in the guide (fictional names, reserved domains like `example.com`) — **never real or personal data**.
   - **Strictly read-only:** no forms, inputs, checkboxes or scripts that collect results on the page. Testers read or print the guide and share what they found with you in conversation, email or notes.

## 4. Results, triage, retest and client sign-off

As testers report back to you, tell Buddy in conversation what they found:

1. **Record results (`docs/review/<milestone>/uat-results.md`).** Buddy records each scenario's outcome — `passed`, `failed` or `surprised` — along with the tester's name, the date and any notes.
2. **Triage and retest.** Every `failed` or `surprised` scenario is decided only with your agreement into a fix inside its change (rework, rebuilt and re-verified), a new request, or an accepted known issue. Once a fix is ready and the scenario is tried again, Buddy records the **retest** outcome in `uat-results.md` while keeping the earlier result so what failed and was fixed stays visible.
3. **Client sign-off (`docs/review/<milestone>/uat-sign-off.md`).** When the client approves, tell Buddy the client's name and the date — **Buddy never asks for a signature or a signed document from the client.** Buddy writes `uat-sign-off.md` summarizing in one place who tested, what passed, what failed and was fixed, accepted known issues, and the client's approval.

When you review the milestone's summary to accept (`buddy slice accept-card <milestone>`), Buddy displays that sign-off record. **Client testing is never a forced gate:** if none ran, the accept card states plainly that client testing is missing and still allows you to accept the milestone. Measuring business outcomes after release stays outside UAT and milestone sign-off.

## 5. Release notes at milestone close

Whenever an accepted milestone closes, Buddy always writes or updates `CHANGELOG.md` (creating it if the project has none) with a section for that milestone in plain, user-facing language: what was delivered and any accepted known issues. That keeps `CHANGELOG.md` current as the single source of release notes for every subsequent milestone.

## 6. Archiving accepted milestones

Once a release is in production, you can archive its accepted milestones with a short note of why:

```bash
buddy milestone archive <milestone> --note "Released to production" --by owner
```

Archiving marks each milestone in its own record without moving any folder. A milestone not yet accepted is refused. From then on, `buddy board`, the board page, the panels and `buddy minutes` measure the effort of what comes next separately, while archived milestones stay visible, folded by release batch with their note, date and counts.

Back to the [Overview](overview.md) or the [Guide index](README.md).

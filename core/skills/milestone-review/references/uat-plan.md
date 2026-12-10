Read this right after the QA and security check, or whenever the owner asks to prepare UAT for the client.

# User acceptance testing (UAT): test plan and tester guides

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

Read this after client testing has run on the milestone, or whenever the owner brings back what client testers reported or the client's approval.

# User acceptance testing (UAT): results, triage and client sign-off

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
     - **Client approval:** the line `Client decision: approved` or `Client decision: rejected`, exactly these English words whatever the sign-off's language, followed by the client's name, the date and any reason in the owner's words (no external signature). You choose the value from what the owner tells you and read it back for him to confirm before you write it; never write it on your own. The milestone's verification reads only this value: `approved` meets its client's-tests item, `rejected` shows it not met, and a sign-off without it leaves the item open until you ask him.
   - When the owner views the milestone's summary to accept (`buddy slice accept-card <milestone>`), Buddy reads `docs/review/<milestone>/uat-sign-off.md` and shows it on the card so the owner sees everything in one place before accepting.
   - **A milestone without client testing can still be accepted:** if no client testing ran (no `docs/review/<milestone>/uat-sign-off.md`), the milestone's summary to accept states plainly that client testing is missing and never refuses acceptance.
   - **Out of scope:** measuring the business outcome after release is out of scope of UAT and milestone sign-off.

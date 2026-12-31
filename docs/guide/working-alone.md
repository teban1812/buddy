# Development and day-to-day work

During **Act 2: Development**, Buddy and Dev build each change slice by slice while leaving every decision that matters to you — whether you are an independent developer wearing both hats or a Product Owner working with an agent.

## The decisions only you take

Buddy records these only after you say so in the conversation. The program marks each one `--by owner`. That mark is recorded, not signed: an agent could type it. So Buddy is told never to do it on his own, and you should never ask him to "just accept it" without looking.

| Decision | When | What Buddy runs after you say yes |
| :-- | :-- | :-- |
| Accept a change | after you tried it | `buddy move <change> accepted --by owner` |
| Confirm or correct an assumption | before the change is built | `buddy slice assume <change> confirm all --by owner` |
| Confirm a line of a step's record | after the project is born, or when a change touches the step | `buddy context confirm <record> --line <n> --says "<its first words>" --by owner` |
| Approve a step's record whole | after every line is decided or confirmed | `buddy context approve <record> --by owner` |
| Accept or reject a divergence from the prototype (an improvement stays unless you reject it) | at acceptance | `buddy slice divergence decide <change> <V id> accept --by owner` |
| Call a decision nobody specified cheap | when the reviewer marked it costly | `buddy slice decision <change> <n> cheap --by owner` |
| Start a milestone | after its card | `buddy move <milestone> building` |
| Reword a milestone's goal | whenever its words no longer say what you mean | `buddy milestone goal <milestone> "<your words>" --by owner` (the earlier wording stays in the record) |
| Reorder a change before or after another | whenever priorities change | `buddy slice rank <change> before\|after <other change>` |

Also yours: the risk appetite in `docs/context.md`, the criteria and exclusions of each change, and the answers to the costly questions. When you choose between options, Buddy writes your decision as a decision record (`buddy decide`) and tells you which file holds it.

## When the checkpoint stops you

Most slices pass clean and ask nothing. When one does not, Buddy brings it to you in plain words. The usual cases:

- **A check is red** (a test fails). The reviewer is not run. Dev fixes it and the slice is checked again.
- **A standard would be broken** (a `must` rule). Nothing is built around it. You decide: change the design, or depart from the rule. Buddy records your reason as a decision (an ADR), and the board and the digest list it for the Standards Owner to review afterwards.
- **A costly decision nobody specified.** The reviewer found a choice Dev made that would be costly to undo (a new library, a new pattern). Keep it, or ask for another.
- **A criterion is not met.** Send it back to Dev, or, if the finding shows the goal itself was wrong, move the change back to refining and correct its criteria. A change still being built goes back only on your word (`buddy move <change> refining --by owner`), and the steps Dev finished stay ticked.
- **Marking a change delivered by hand.** Refused while it is being built: only the check delivers it. Run the check, or, if its goal is wrong, send it back to refining as above.
- **A screen the reviewer could not verify.** It never counts as a pass. Keep trying, or decide that nobody tries again (it stays *not verified* on the summary you accept).
- **Round 3.** The same findings are still open after three checks of the same piece. Buddy stops retrying and asks you. Each piece counts its own rounds: a new piece starts at round 1, whatever the others went through.
- **Accepting a milestone is refused because the whole test suite has not passed on the code as it is now.** Accepting a change rests on the fast checks the checkpoint already ran; closing a milestone needs the whole suite green. Buddy runs `buddy suite` once; one run serves while the code and the tools stay the same.

When a decision makes one of a change's steps pointless, Buddy drops it with the reason (`buddy step drop <change> <n> --why "<the decision>"`): it stays in the record, marked dropped, and no longer counts as open.

Acceptance never blocks the work: while a change waits for you, Buddy builds the next one. A costly decision Buddy needs while you are away, and one the independent reviewer found that nobody specified, waits for you on the board, with the default he goes on with when the rest can go on without it. When you accept the last change of a milestone, Buddy offers to review the whole milestone with you: accepting each change is not accepting the milestone.

## The audits, on demand

Ask for them when they would help:

- **A QA audit** (*"try to break this change"*, a milestone before passing to test, or the whole app). Buddy loads the `qa-audit` skill and writes a report with how to reproduce each finding. In a milestone review or when preparing a handoff to the test environment, it covers changes with screens or costly decisions by default (or the whole milestone on request) and never blocks passing to test.
- **A usability audit** (*"can people do their job with this screen?"*). Buddy loads the `ux-audit` skill: usability and accessibility, of the prototype, a change or the whole app. On a prototype it is not optional: it runs before the test with users in [discovery](discovery.md), and before the screens of a prototype you hand over are confirmed.

Their findings become requests only when you agree.

## Work outside a change

Not everything deserves a change. A typo, a dependency bump, a quick bug fix or a screen tweak that changes nothing specified is a **small correction**. Buddy works on it with you in the same conversation (the `vibe` skill): no ceremony, the standards still hold, and the existing tests stay green.

A **small new behaviour** goes the same way (a phone number that can be tapped to call) when it touches nothing your business context marks as risky, fits the size of a quick fix and leaves no costly doubt: Buddy says so in one line, builds it with its test and asks you to try it. No independent reviewer and no written criteria: the tests, the scan and your trial stand. When it touches money, data, security or a dependency, raises a costly doubt or is larger, Buddy proposes a change.

When you commit, or when you ask, Buddy **settles** those commits (`buddy settle`): it classifies them, runs the checks and says whether you have to look. If it grew past a quick fix, or changed something specified, Buddy says so and proposes a change, even after the fact.

## Trying while Buddy builds

Each change Buddy delivers is ready at once in a test copy of your app: a separate copy beside your project (its folder ends in `-try`), at the delivered version, with your project's own sample data (its seed script) and started with its own start command (`npm start`, or `npm run dev:pages` in a project of Buddy's default library), from the first change delivered, so it is already running when you come back; when the project has no seed script, Buddy tells you what to enter for each criterion that needs data. Buddy tells you where to open it (the copy's log gives its address once it answers there, or says why it did not start; it takes free ports, never the ones your development servers use, and does not start if a port its start command keeps is busy) and guides you criterion by criterion while he builds the next change in his own copy; you accept it or send it back as usual. If the copy stopped meanwhile (the computer or the tool restarted), Buddy opens it again before he asks you to try, with what you had entered. A project with no start command has no test copy, and Buddy says so: you try it as before. What you enter in the test copy (an order, an account) stays: Buddy never clears it without telling you first. So that trying never piles up into a formality, when 5 delivered changes wait to be tried Buddy stops starting changes of his own: he finishes their QA and the fixes inside their criteria and leaves each ready to try, unless, on leaving, you told him to go on with everything he can. What you ask for yourself is never held back. To change the number for this project, tell Buddy; he writes it in your business context (for example *At most 3 delivered changes wait to be tried*). When you come back, he takes you through what waits a few changes at a time.

## Reading where things stand

- **The board's page** (`buddy board --out .buddy/board.html`, then open that file in your browser): it refreshes itself every few seconds as Buddy works. At the very top, one line that says where you stand (the milestone and its stage) and the one thing to do now, for example *Try and accept 20 changes; start with «…»* or *Nothing: Buddy is building «…»*. Below it, what waits for you, counted once, with how many delivered changes wait to be tried against your limit (for example *3 of 5*) (the same number of changes in the line and the heading, and in the milestone's own count; a question, a merge, a request or a risk is listed under the heading but never added to that number), with the milestone that holds the first change to try open, what is being built now and what comes next, then what changed since you last looked; one row per milestone, and one more for the changes of no milestone, with how many of its changes are in specification (being defined or ready), in development (being built, blocked or sent back), built but not accepted, and in verification or done, as counts such as *3 of 8* and never a percentage (an abandoned change is not counted); a table of the rework of each milestone and of the changes of no milestone, counted and never timed: how many changes were built, how many came back after delivery, how many went back to definition while being built, how many review rounds came after the first, how many fixes corrected something already accepted and how many problems the QA audit found that break a rule already written (*partial* when part of the history was never recorded); the milestone in progress with its changes in four groups (waiting for you, being worked on, still to define, done), each open change saying how long it has been in its stage (for example *4 d in this stage*), with no forecast. Each change that waits for you is listed once, in that group, with what to decide and how to try it inside its own card. The page opens in the language you chose with `buddy tools language` (the buttons EN and ES still override it), its tab and heading carry the project's name, and a code (a requirement, a decision, a milestone, a change) always has its description beside it. Two colours run through it: one for what the agent does, one for what waits for you. Folded at the end, *How the process is going*: the average time a change spent in each stage, how many times you were asked and how long the work waited for you, and the mix of the last 14 days (product, tests, Buddy's records, process). The milestones you archived (`buddy milestone archive`, for example once a version is in production) are out of the rows; each batch is one fold with its note and date, how many changes it had, how many times you were asked and how long it waited for you, and inside each milestone with its changes. It reads on a phone and a wide screen, light or dark, in Spanish or English. You can also just ask Buddy for it.
- **The panel beside the conversation**: the same short view (what waits, now, next, the milestone), with a button for each thing that waits for you (more than three, each change of a milestone counted as one, fold behind one line of how many and of which kind, with the button to review each milestone still there, and unfold grouped by kind); the milestone's bar is drawn in the page's colours from the same four stages as the board, with the counts written beside it (for example *0 of 31 in specification · 1 of 31 in development · 18 of 31 built, not accepted · 12 of 31 in verification or done*), and its rework below, and under what waits how many delivered changes wait to be tried against your limit, so it moves while changes are built and wait for you, not only when you accept; see [Getting started](getting-started.md#the-panel-beside-the-conversation-optional).
- **`buddy board`**: the same as text: every milestone and change by state, with the same four stage counts under each milestone and under the changes of no milestone, how long each open change has been in its stage (*in development for 4 d*), the rework of each milestone and of the changes of no milestone, each change's review rounds after the first, and what is waiting for you, with how many delivered changes wait to be tried against your limit; each batch of archived milestones is one line at the end, with its note, date and how many changes it had.
- **The security scan's age**: when the last security scan is more than 7 days old, `buddy board` and `buddy digest` say so in one line and that it should be run again (a scan from yesterday adds no line); a project that never ran one is told once. To change the 7 days, tell Buddy; he writes it in your business context (for example *A security scan is valid for 14 days*). Buddy only warns: he never runs the scan for you.
- **`buddy digest`**: what changed since you last looked, what waits for you (and how many delivered changes wait to be tried against your limit), what may be stalled, where each milestone not yet accepted stands (the same four counts, and its rework), where the time of the checks went (minutes by part and by machine), and the work mix of the last 14 days.
- **`buddy minutes`**: how many times each change asked you something, and how long it waited for you, leaving out the archived milestones unless you name one.
- **`buddy view`**: the story of one change, as a page or a short summary.

You rarely need to run them yourself: ask Buddy *"what is waiting for me?"* and he reads them for you.

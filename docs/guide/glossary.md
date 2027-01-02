# Glossary

The words Buddy uses, in alphabetical order.

**Acceptance.** Your decision that a delivered change is what you asked for. Only you take it, after trying the change. Buddy shows you a summary first: what you asked for, what was built, the exceptions, the assumptions and any departure from the prototype.

**ADR (architecture decision record).** A short file in `docs/decisions/` that records one decision: the problem, the options weighed, the one chosen and why. Buddy writes one, unasked, each time you choose between options. Anyone can read it without Buddy. The project's first one, written at birth, says which library and profile it came from.

**Approval.** Your sign-off on a step's record as a whole, once every line is decided or confirmed. It is stored with a fingerprint of the record, so a later edit makes it stale and needs your approval again.

**Assumption.** Something Buddy will take as true to build a change without asking you more. He announces at most five before building, each with what changes for you if it is wrong. You confirm them or correct them.

**Brief.** The file `docs/discovery/brief.md` that discovery writes with you: the problem, who uses it, what is in and out, a glossary, the business rules with their examples and what it takes for true. You confirm it line by line; what you confirm becomes the business context and the map of requests.

**Board's page.** The board as a page in your browser, `.buddy/board.html`, which refreshes itself as the work moves. Local, never committed.

**Change.** One thing you asked for: a feature or a planned fix. It has your request, its criteria and its exclusions, and lives in its own folder under `docs/buddy/`.

**Checkpoint.** The check of a slice after Dev builds it: the project's tests, a scan for signs of cheating, and an independent reviewer. A clean slice asks nothing of you; anything else comes to you as an exception.

**Design rules.** The rules of how screens must look and behave (contrast, keyboard, forms...), in the `design.md` files among the standards (`docs/standards/**/design.md`). Read like any standard: a `must` is fixed unless you depart from it (see Departure from a rule).

**Discovery.** Finding out what to build when you have an idea but no PRD and no prototype: research, interviews, the brief, the flows, the wireframes and a prototype tested with users. See [Discovery](discovery.md).

**Costly decision.** A choice that would be expensive to undo later: a new library, a new pattern, an integration, a data model. Buddy asks these before building. When Dev makes one nobody specified, the reviewer says where it goes: to you only if, wrong, it would lose or expose data or open an access, leave something that cannot be corrected or make a figure or a document mislead, and it is the business's to decide.

**Criterion (acceptance criterion).** How you will know a change is right, in your terms. AC1, AC2 and so on. A change without criteria cannot be accepted. Before the change is ready, Buddy writes, for each one, how you can try it (from its key examples when it has them), and Dev writes a test for each example.

**Definition of Done.** What every change must meet before it is delivered to you, as a table of rules your library brings with the standards (`docs/standards/general/definition-of-done.md`, plus your kind of application's rows): each criterion met and each example tested, every test passing and none weakened, nothing secret or personal in the repository, the documentation up to date, screens accessible and like the prototype. Each item says whether it is for a change or a milestone, when it applies, who checks it (a program, the reviewer or you) and whether it is mandatory. At every checkpoint the independent reviewer answers for each one that applies, met, not met or does not apply and why, and so for the standards' mandatory rules; a mandatory one not met comes to you as a finding, by its id (DOD-4, say), and the ones only you can check are listed on the summary you accept. The items for a milestone are its **verification**: named on the milestone's card when it is planned, each filled from the evidence that already exists (the whole suite's run, the QA report, the client's sign-off) or from your word (`buddy milestone verify`), with who, when, the result and where; one open keeps the milestone from showing as done, and a mandatory one stops its acceptance unless you depart from it with your reason.

**Definition of Ready.** What a change needs before it is built, as a table of rules your library brings (`docs/standards/general/definition-of-ready.md`): criteria in your words and what it leaves out, how each is tried, an example with numbers when it speaks of money, dates or calculations, no blocking question open, where its data comes from. In the default library it also asks about duplicates and equivalent values, ranges and dates, meanings nobody stated, and the states a record goes through. Buddy weighs each change against it while it is defined; when it is made ready he shows you what is still missing, by its id (DOR-3, say): an item the library says Buddy checks (an example with numbers in a criterion, say) he checks and records himself, with what he checked, without waiting for you; one only you can check waits until you confirm it is met or depart from it with your reason. Mandatory items stop the change until then; the rest only warn.

**Departure from a rule.** Setting aside a rule of the Definition of Ready or of the standards, even a must one, for a reason of your business. Who may do it and what it then needs (a review afterwards, a report before testing) is written by each library in its departure clause; with none, you may. Buddy records it as a decision (an ADR) with the reason and the rule; the board and the digest list each departure from a must rule, with its ADR. It never stops the work.

**Exclusion.** What a change does not include, in your terms. X1, X2 and so on. It stops the change from growing. *"Nothing beyond the criteria above"* is a valid one.

**Flows.** The file `docs/discovery/flows.md`: where people meet the solution, who may see or do what, the main case with its errors, and the states of the main thing. What is not written is not allowed.

**Library.** A git repository that holds a process: standards, base applications, questions, steps, normative documents, saved prompts, default quality goals and a Definition of Ready and of Done. A project is born from one and keeps its own copy. You start with Buddy's default library.

**Milestone.** A delivery of value made of several changes: a first version, a phase, a proof of concept. It starts only with your go-ahead and is accepted when all its changes are.

**Normative document.** An outside document the standards cite, such as a security standard at a given version. The library brings an index of them (`docs/standards/normative.md`), never the documents themselves.

**Panel.** A view beside the conversation, in Claude Code or Antigravity App, of what waits for you (counted in changes, each change's decisions inside it), the milestone, now and next, with a button for each thing that waits; when more than three things wait, the changes fold behind one button. A plugin of its own, installed once per machine.

**Piece.** See *Slice*.

**Profile.** One stack in a library, with its own standards and base application. The default library has `empty`, `dotnet-react`, `cloudflare-own-sign-in` and `cloudflare-better-auth`. You choose one when the project is born.

**Prototype manifest.** The file `docs/inputs/prototype/manifest.md`. It says, for an HTML prototype you handed over, which screens and flows are the contract, which parts are illustrative and which are fake. It is Buddy's own reading: you do not approve it, you only correct a line if he got it wrong. Where it contradicts your PRD he asks you which is right, and neither one wins by default.

**Quality goal.** Something measurable the software must reach for your business, with its number or list: how many people at the same time, how fast a page answers, how long it may be down, how long data is kept, accessibility. Five at most, those your project's risk justifies, proposed from the library's defaults: a table of general goals plus one for your kind of application, in the same format as its rules (an id, the goal, its target and how it is measured), each a proposal and never a rule. You confirm them; they live in their own section of `docs/context.md`, each citing its id, and are what UAT measures.

**Record.** A file Buddy's program keeps. The records of milestones and changes live under `docs/buddy/` and change only through the program. A step's record is the file where a step's checklist is answered for your project.

**Saved prompt.** A ready-made instruction a library brings for a known moment, such as a review before a release. Buddy offers it when the work reaches that moment and runs it when you agree.

**Slice.** A piece of a large change, built and checked on its own, with its own review rounds. You still accept the change once.

**Theme.** A file with a look (colours in light and dark and, in some, its own letter, corners, shadows and way of marking what is selected) in `docs/design/themes/`, from the library or made from your own visual proposal. You choose one during discovery, or, when your project skipped it, before the first screen is built; the wireframes, the prototype and the app use it.

**Step.** A checklist a profile brings (a security checklist, say), copied to `docs/steps/`. Buddy drafts its record from your requirements; you confirm each line and approve the whole. Until then no change can be built. (A change also has numbered steps that Dev ticks as he builds.)

**Usability audit.** A check that real people can do their job with a screen (WCAG 2.2 AA and the ISO 9241-110 principles), by the `ux-audit` skill. On demand, and always on a prototype before its test with users or before Dev builds from it.

**Wireframe.** A plain page of one key screen, in `docs/discovery/wireframes/`, drawn from the brief and the flows and agreed with you before the prototype. It names the screen the changes will use.

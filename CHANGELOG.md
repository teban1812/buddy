# Changelog

Versions of the Buddy plugin. Each version is a milestone in `docs/buddy/milestones/`; the details of every change are in its folder.

## 0.9.12 (2027-01-02) · Panels 0.5.4

**Only the decisions that are really yours reach you**
- The independent reviewer says where each decision nobody specified goes: yours (costly and for the business to decide), a defect, already answered, or settled. A decision with no place is a finding.
- What contradicts a criterion, an exclusion or a decision of yours goes back to Dev without asking you. What is technical is settled and counted on the summary to accept, which names any that could lose data, also one the reviewer read as already decided.
- You can answer that a decision stays or that it changes (`buddy slice decision <change> <n> stays|changes --by owner`). It is not asked again in that change, and a change is not accepted while what you asked to change is still there.
- The summary to accept says the rules checked in one line and lists only what needs a look; `buddy view <change>` has the whole list.

**The panel beside the conversation (0.5.4)**
- Both panels (Claude Code and Antigravity) show their own installed version in the footer alongside Buddy's version.
- Checking for new versions (once a day or via *Check for new versions*) also checks for newer published panel versions (`panel-vX.Y.Z` tags) in the same background call, without updating automatically.

**Fixes**
- On macOS 27 Buddy no longer takes another program for the owner's test copy: he sees again which ports were in use before it starts.
- The board reads repository status once instead of once per open milestone, speeding up board refreshes.
- Antigravity install notices and guides use the public GitHub URLs directly (no local clone needed) and document how to update Buddy and the side panel in Antigravity.

## Panels 0.5.3 (2027-01-01)

Only the panels change; Buddy stays at 0.9.11.

- Several warnings on the order of your requests are counted by their number; they always showed as one.
- In Spanish, a decision of a change whose name has parentheses no longer keeps its explanation in English nor Buddy's command.

## Panels 0.5.2 (2027-01-01)

Only the panels change; Buddy stays at 0.9.11.

- A thin line parts what waits for you, the milestone, what is being built, the numbers and the buttons. In a terminal it is a short rule.

## Panels 0.5.1 (2027-01-01)

Only the panels change; Buddy stays at 0.9.11.

- In Claude Code the bars of the milestone and of each change's tasks are one continuous line as wide as the panel, with no seams, as in Antigravity. Outside the terminal they were short and striped.

## Panels 0.5.0 (2027-01-01)

Only the panels change; Buddy stays at 0.9.11.

**The panel beside the conversation**
- What waits for you comes first and is counted in changes, with each change's decisions inside it. What stops the work and your questions stay in view; the rest is said by name and number.
- With more than three things waiting, one button shows them change by change, the one with most decisions first; open a change to decide or to try it.
- The milestone says where it stands in one sentence, and with nothing being built or queued one line says so, and why.
- Rework and check times are folded behind one button, one name and one figure per row, the slowest change first. The time of each part of a check is on the full board and the digest.
- It refreshes every minute, less often while your computer is busy, and when it cannot update it keeps what it showed, with its time, instead of an error.

## 0.9.11 (2027-01-01)

**Before you update**
- Update Buddy on every computer that works on the same project, and start a new session in every conversation that was open: an earlier version rejects the questions this one writes, because they now keep the time they were asked.


**What waits for you**
- What stops the work comes first and says so.
- A matter that already has an open question appears once, as that question.
- Buddy stops saying that a change needs your decision after several reviews once you answered a question of it, or once it went back to work after that review.
- Each question counts its wait from when it was asked.
- Ask Buddy to show every open question whole, with its options and the recommended one.
- The board and the digest say when the records last changed, and Buddy reads the open questions again before asking you one.
- The digest lists only the checks that found something, the latest ten, and counts the rest.

**Trying and reviewing**
- `buddy slice try show <change>` lists how to try a change, delivered ones too.
- The milestone review writes once a criterion that a change and its pieces share.
- When your project's documentation is in Spanish, the reviewer writes in Spanish what you read.

**Reviews**
- When a change's work is in a library and a new commit there fixes what the reviewer found, his next verdict is no longer reported as a contradiction, and no extra review is asked for.

**On Windows**
- Buddy no longer says that the prototype changed, that you edited a file he wrote, or that the project edited a rule of its library when the only difference is how Windows ends the lines. In one project the first of those notices appeared in 36 of 240 checks. The third one also kept an old version of the rule when the library was updated.

## 0.9.10 (2026-12-31)

**Reporting a problem**
- From any computer, tell Buddy what got in the way: he proposes whether it is about him or about your library, writes the report and opens the form filled in, for you to review and send. He sends nothing himself.
- A library can say where its reports go (`reports` in its `library.json`): a GitHub repository, an Azure DevOps project, another page or a contact.
- With nowhere to send it, the report stays in a file and Buddy says whom to send it to.

**Asking before building**
- For each thing the product keeps, Buddy finds out how a mistake is corrected or deleted, how many there are and what is done to many at once, and when a value does not apply or depends on somebody else. He asks only what nothing already answers, among his other questions.
- The prototype shows as much invented data as there really is, when that is known. A list too long to stay fluid shows the real total and one page of rows.
- Before a change is built, each business rule in it names every screen, notice and figure that uses it.

**Keeping Buddy up to date**
- When a new version is already installed but the open conversation still runs the old one, the board and the digest say so and ask for a new session. Before, they asked to update again. When it is not installed yet, they say that a new session is needed after updating.

**Trying what was built**
- `buddy try open` says whether the test copy answers and where, and opens it again when it is off (the computer or the tool restarted), at the same version and with what the owner had entered. Buddy runs it before he invites the owner to try. Before, the copy opened only when a change was delivered, and its log kept naming an address nobody answered at.
- The guide for libraries says what Buddy expects of a template's `setup`, `seed` and `start` scripts.

**Commits**
- When a commit is stopped for something that looks like a secret, the message says the file, the line and the rule, never the secret.

## 0.9.9 (2026-12-30)

**Trying what was built**
- The test copy's log says where to open the application only once it answers there, also when it uses a port of its own instead of the one Buddy asked for; until then it says it is starting, and when it does not start, why. What another program already answered at before the start is never taken for the copy. Before, it gave the port asked for without looking.
- On Windows the log shows what the setup and the start print. Before, it stayed empty.

**Commits**
- With several texts in one command (a file written first, then the commit), the commit check reads the message given to `git commit`, not the first text it finds.

## Panels 0.4.3 (2026-12-30)

Only the panels change; Buddy stays at 0.9.8.

- Claude Code's panel shows the Buddy installed for the project that is open. Before, it took the highest version downloaded on the computer, so updating one project made the panel of the others say they had the new one too.

## 0.9.8 (2026-12-30)

**Tests**
- The names of the failed tests are also read from xUnit v3's own runner (`dotnet run` of a test project), so a .NET project that tests this way can have only its failed tests repeated. When a clean-up failed, which names no test, everything is repeated.
- With parts, the script `validate:failed` is told which part failed (`BUDDY_FAILED_PART`), so it need not run again what the other parts already passed.
- A failed vitest test is named once, by its file, its group and its name.
- A project can list the documents its tests read (`buddy.testedDocs` in `package.json`): they count as code, so changing one runs the tests again. The result says what of the list cannot be used, and which documents are named among the parts, where they do not count.

**Checks**
- A piece is not delivered when no commit names it and others made meanwhile name no piece at all: the check names them and does not ask the reviewer. Before, one stray uncommitted file was taken for the piece's work.

## 0.9.7 (2026-12-30)

**Tests**
- Dev runs the quick tests through Buddy when a piece is finished (`buddy suite --quick`), and the check uses that result on the same code instead of running them again. A run during which the code changed is not kept (also for `buddy suite` and `--deep`). When the tests also failed on that same code, or passed only when repeated, in any run or check, the check does not use a pass kept by `buddy suite`: it runs them itself and says why.
- The summary to accept says when the tests that passed were run, and whether the check repeated them.
- When the tests fail, the check's result names every test that failed, also when they fail again, however long the output is (for the runners whose names Buddy can read: `node --test`, `dotnet test` and vitest).
- A project with an npm script `validate:failed` has only the failed tests repeated, not the whole run; a test that then passes is still named as unstable. Without the script, or when not every name could be read, everything is repeated as before and the result says why.
- A project can say which folders each part of its quick tests answers for (`buddy.parts` in `package.json`, each part with its own script). The check and `buddy suite --quick` then run only the parts whose code changed since they passed; a file of no part, a shared one or `package.json` runs them all, and closing a milestone and publishing still run everything. The result and the summary to accept say which parts were tested and which were not repeated, and since when. A project that names no parts runs everything, as before.
- On one computer only one check tests at a time, also across projects: the others wait, say which project they wait for, and start when it ends. A check that was cut frees the turn within a minute, and after an hour of waiting a check starts anyway. The time waited is shown apart from the time of the tests.

**The board and the panels (0.4.2; update them with Buddy)**
- The board, the digest and the panels no longer wait for your library or for Buddy's published versions: they show what Buddy already knows, and a newer version appears by itself a little later, also from a library that takes up to two minutes to answer. The panel no longer fails with "still running after 60000ms" for this reason.
- *Check for new versions* answers at once that it is looking and shows the result by itself; the library's line says when it was last checked, also when a newer version is known.
- A check that fails or gets no answer keeps what Buddy knew and is tried again within an hour.
- The board keeps what it read of your project's history and then reads only what is new, so it answers much sooner from the second time on.
- The panels ask for the board only while you can see them (not closed, nor behind another tab), and never start a new reading before the one before has ended.
- In a narrow panel the time of the last update goes to its own line instead of breaking letter by letter.

**On Windows**
- When Windows refuses for an instant to start a program (it happens when an antivirus is busy), Buddy asks again instead of taking the silence for an answer.

**On Linux and macOS**
- A long answer of Buddy (the board of a large project, for a panel) arrives whole; before, it could be cut.

## 0.9.6 (2026-12-29)

**The panels (0.4.1; update them with Buddy)**
- *Check for new versions* now also asks the project's library, not only Buddy's repository; before, the library was asked once a day at most.
- The library's line says when its versions were last checked, or that they could not be.

## 0.9.5 (2026-12-27)

**The library**
- Buddy waits up to 20 seconds for a slow library (Azure DevOps) when a session starts, not 5, and up to two minutes when you ask to update; he says when it did not answer in time.
- A check of the library that got no answer no longer counts as "nothing new" for the whole day: Buddy keeps what he knew and asks again in an hour.

## 0.9.4 (2026-12-27)

**The panels (0.4.0; update them with Buddy)**
- They say, in small, which version of Buddy you are using and whether there is a newer one, with a button to check at once.
- They also say which version of its library the project follows and, when Buddy knows of one, that a newer one exists.
- Claude Code's panel no longer reads an old copy of Buddy when he was installed from a folder of your machine.

## 0.9.3 (2026-12-27)

Corrections to 0.9.2, most of them for Antigravity.

**Working with Buddy**
- The digest no longer fails when Buddy's setting in your home folder is damaged or cannot be written, and it asks Antigravity for its models at most once a day.
- On an Antigravity plan without Neon, the review runs on Antigravity's default model and the check says so. Before, the model that built also reviewed, without a word.
- On Antigravity, Orchestrator builds a large change only when Carbon is there to review it; otherwise Neon builds and Helium reviews.
- Buddy's instructions say exactly which model name to give when another model has to review.
- The reviewer on Antigravity no longer takes the permission mode of your own setting. The notes of 0.9.2 said it could not write files; it still could from the terminal, because Antigravity runs a session like the reviewer's in its `auto` mode unless told otherwise. Now it can only read files and run `git show`, `git diff` and `git log`, whatever your own setting allows, and git cannot write a file for it either.

## 0.9.2 (2026-12-27)

**Working with Buddy**
- On Antigravity, Buddy now separates who builds and who reviews out of the box: Gemini Helium builds (`high` effort; `low` for economical tasks) and Gemini Neon (`high`) reviews, replacing the obsolete `flash` default. Dev escalates to Orchestrator only when you ask on a large change or after two review returns, keeping a distinct reviewer model.
- Buddy's main instructions now name model levels (`balanced`, `strong`) rather than provider model names across both Claude Code and Antigravity; Claude Code's defaults (`haiku`, `sonnet`, `opus`) stay unchanged.
- The independent reviewer and answer-analysis calls on Antigravity now pass `--disable-slash-commands`, `--json-schema` (for structured verdicts), and read-only `--settings` permissions, preventing verdict parse failures and unintended file writes.
- When Antigravity adds a new model family you have not seen before, `buddy tools` and `buddy digest` show one quiet notice without changing your configured levels; `buddy tools seen` dismisses it.

## 0.9.1 (2026-12-24)

**Working with Buddy**
- On Claude Code, Sonnet now builds and Opus reviews, whatever model you talk to Buddy with. Before, the builder took your session's model, so Opus could end up reviewing its own work, at about twice the cost of building with Sonnet.
- Opus builds in two cases only: when you ask for it on a large change, or when the review has returned the same piece twice. Sonnet reviews it then, and Buddy tells you.
- Nothing changes in Antigravity.

## 0.9.0 (2026-12-21)

The rough edges real use showed: Buddy says what it used to keep quiet, and you confirm only what you saw.

**Working with Buddy**
- You no longer approve Buddy's reading of a prototype. He drafts it himself, and nothing waits for it; when the prototype and the PRD disagree, he asks you, and neither wins by default.
- Confirming a note of the business context, or a line of the prototype's reading, needs the first words of the text you saw. With other words, or a line that holds no note, nothing is marked and Buddy shows you what the line says.
- A decision counts as built as soon as every change it points to is accepted; the board no longer shows decisions as waiting when their work is done.
- When Buddy cannot ask your library for new versions (it asks for credentials, or the address is wrong), the board and the digest say so with what to do, instead of staying silent. For an Azure DevOps library it also names the other form of its address, which may be the one you use every day.
- A rule your library promotes from recommended to mandatory, with the same text, is announced as a rule arriving; it binds new code only.
- The test copy says truthfully whether it has sample data: from a seed script, from the project's own setup, or none.
- An option Buddy does not know is refused, naming the command's help, instead of being ignored without a word.

**In the libraries**
- On a Mac, the local copy of a React project from either library is served over https, so Safari keeps the session cookie and signing in works. The .NET development certificate is trusted once (`dotnet dev-certs https --trust`); Windows and Linux stay on http.
- The default library states how its template handles languages and which form of address its texts use; both rules are mandatory.
- An exception to the personal-data scan records who approved it.
- In the Cloudflare profiles, the session, password and sign-in limit rules also hold migrations, not only the functions.

## 0.8.3 (2026-12-20)

A security scan that has gone stale is now visible.

**Working with Buddy**
- The board and the digest say when the last security scan ran and, when it is older than its validity period (7 days, or the number you write on a line of the context that mentions the security scan), that it should be run again. A project that never ran one says so once.
- A library may bring a weekly pipeline for its projects (`azure-pipelines-weekly.yml` beside `azure-pipelines.yml`): it belongs to the Azure host, so a project born for GitHub or without a host no longer keeps it.

## 0.8.2 (2026-12-19)

The checkpoint no longer delivers work it did not see, and a passing run no longer expires on its own.

**Working with Buddy**
- A change whose check finds no work, or whose review gave no verdict, stays in building and says why in one line; no test copy starts. A commit whose `Slice:` line is apart from its last paragraph is named instead of silently missed, and the commit check refuses it.
- The test copy asks for free ports instead of taking the project's development ones, writes the address to open it in its log, and does not start while a port the project keeps for itself is busy.
- The board and the digest say in one line when the Buddy you run is behind the latest published version (asked once a day; silent without internet).
- A passing test run is reused while the code and the tools are the same, however old it is; before, it expired after two days.

## 0.8.1 (2026-12-17)

Less ceremony: small things go faster, and you are asked to confirm less.

**Working with Buddy**
- A small new behaviour that touches nothing risky (money, personal data, security, a new dependency) is done directly, without opening a change. The checks still run, you try it, and it appears in what changed. Nothing checks afterwards that it stayed away from those areas: that rests on Buddy's judgement beforehand.
- The summary to accept asks you only about the costly decisions nobody specified; the cheap ones are counted and kept in the change's view.
- A project can be born without a remote and connect one later. Buddy asks where it will live when you accept your first change and before a test environment.
- You are offered your library's colour themes however the project was started.

**Fixes**
- A project whose library brings a single pipeline keeps it without asking which host you use.

## 0.8.0 (2026-12-12)

You choose a theme by seeing what you will get: the theme sample is now a real application screen that shows each theme's finish, with the navigation at the side or in a top bar. To be released with the default library v0.11.0.

**Working with Buddy**
- The theme sample shows an application: side navigation, toolbar with search and views, a table with a selected row, a detail panel, a form with an error and a confirmation window, in light and dark.
- A theme is more than colours. The sample shows its background, shadows, header, selection, buttons, letter and artwork; a theme that sets none looks plain, as before.
- You can see the navigation at the side or in a top bar before you choose its shape.

**Libraries**
- A theme may define its finish with named variables and carry its own font inside its file (`core/LIBRARY-GUIDE.md`). The default library v0.11.0 brings ten themes with a finish of their own, templates that show it, and one setting to put the navigation at the side or at the top.

**Fixes**
- The test suite passes on Windows.

## 0.7.0 (2026-12-10)

You can see where a milestone stands, from specification to verification, and what it costs in rework; Buddy's instructions are lighter, you try each change while he builds the next, and the libraries declare when a change is ready and done. To be released with the default library v0.10.1.

**Working with Buddy**
- Each milestone shows its three stages (specification, development, verification) as counts computed from the records, never percentages or estimates: how many changes are in each, how long each open one has been there, and what is still undefined. The board, the digest and both panels tell the same story. A milestone with everything built and its verification open no longer looks finished.
- Rework shows as a cost per milestone: changes sent back after delivery, changes sent back to definition because a criterion was wrong, review rounds after the first, fixes of accepted changes, and problems the QA audit found that break a written rule.
- Each check of a change says how long each part took, and says when a part was reused from an earlier check.
- The milestone's verification becomes named items (the whole suite green, the QA audit, client approval, the owner's real-case review), each filled from the evidence that exists; a suite run from before the milestone was planned does not count. Only mandatory items stop the milestone's acceptance.
- You try each delivered change in a test copy of the app, criterion by criterion, while Buddy builds the next. At five untried changes (or the number you set) he finishes their QA and fixes before starting another, unless you told him on leaving to go on with everything he can.
- Buddy's instructions are lighter: the main ones and each skill have a size limit tested like the program, the detail a single stage needs loads on demand (`buddy help <command>`, `buddy help <topic>`), and eval cases run on the models Buddy uses before and after any rewrite (Sonnet judges them).
- Fewer stops: when a ready rule asks for something Buddy can check himself, he checks it and shows it in the summary to accept instead of asking you. Each costly decision nobody specified stays under "Waiting for you" until answered, the plan shows at most five assumptions with what changes for you if they are otherwise, and a rule you already stated is not asked again.
- A small wish on a change not yet accepted is a quick fix accepted with the change, not a new change: when something is small, agility beats ceremony.
- The board hides discovery once a milestone exists and lists open questions that do not block; the test copy of the app starts with `npm run dev:pages` when the project has it.
- The documentation's links are checked in the test suite and before publishing, so a link that would break in the public copy is caught.
- The Agile Manifesto is part of Buddy's identity (README and business context): a step of process stays only when it protects something costly or risky, that is, hard to undo.

**Libraries**
- A library declares its Definition of Ready and Definition of Done, with who checks each rule (a program, the independent reviewer, Buddy or the owner), and the builder receives the rules that apply to each change instead of the whole standards folder. The default library v0.10.1 brings them, with the rules on examples and data sources checked by Buddy himself.

## 0.6.0 (2026-12-09)

Buddy leads the end of a milestone: the demonstration, a QA and security check before anyone tests, a test plan and printable guides for the client, and their results and approval; he joins existing projects, follows your library as it changes, and the default library gains Definitions of Ready and Done, invented test data, a personal-data scan, architecture tests and two Cloudflare templates. Released with the default library v0.9.0.

**Working with Buddy**
- Buddy now asks the project's library for a newer version at the start of each session (a `SessionStart` hook of the plugin, in Claude Code and Antigravity), tells you in one line and offers to show what changes, and says once when he could not check; the once-a-day check stays for the board and the digest.
- Both Buddy panels (Claude Code and Antigravity) now show sections top-to-bottom as Project → Milestone (overall progress, when open) → Waiting for you → Now → Next, and replace the uneven `●`/`○` step circles with a uniform step progress bar (single `█` glyph in Claude Code for consistent sizing on Windows, and a CSS bar matching the milestone bar in Antigravity).
- Antigravity's Buddy panel now automatically follows the active Buddy project across chats via a native lifecycle hook (`SessionStart` and `PreInvocation`) that records the active project and known projects in `PLUGIN_DATA/project.json`, and offers a subtle project selector dropdown at the top of the panel when multiple projects are known to switch silently without sending a chat message (while still following newer hook updates when you work in another project's chat).
- Both Buddy panels (Antigravity and Claude Code) now show the active project's name at the top of the panel; Antigravity's panel pins its own refreshes and full-board opens to its project so two open projects do not overwrite each other's view, and Buddy calls `buddy_board` once at the start of an Antigravity conversation to switch the panel to the open project.
- Closing an accepted milestone in `milestone-review` now always writes or updates `CHANGELOG.md` (creating it if the project has none) in plain, user-facing language with what was delivered and any accepted known issues — making `CHANGELOG.md` the single source of release notes (and removing the duplicate version history from the explainer).
- The public documentation (`README.md`, `docs/explainer.md`, `docs/explainer.html` in Spanish and English, `docs/guide/README.md` and `docs/guide/overview.md`) is now structured around the three acts of iterative development (Act 1: Discovery & Specification, Act 2: Development, Act 3: Verification & Testing) at both the project level and the iteration level, explicitly addressing independent developers, Product Owners and compliance-driven organisations, updating the Scrum comparison for 0.6.0, and adding a dedicated Act 3 guide (`docs/guide/review-and-uat.md`) for milestone review, pre-test QA and security check, UAT plans and printable client guides, results, retest, client sign-off and archiving.
- When client testers report back on a milestone's UAT, `milestone-review` gathers their results in conversation and records each scenario's outcome (`passed`, `failed`, or `surprised`, with tester name and date) in `docs/review/<milestone>/uat-results.md`. Every failure or surprise is triaged only with your agreement into a fix inside its change (rework, rebuilt, re-verified, and retested with the retest outcome recorded), a new request, or an accepted known issue. Buddy records the client's approval from your word in conversation (client name and date — never asking for a signature) in `docs/review/<milestone>/uat-sign-off.md` summarizing who tested, what passed, what failed and was fixed, accepted known issues, and the client's approval in one place. A milestone's summary to accept (`buddy slice accept-card <milestone>`) displays that sign-off record, or states plainly that client testing is missing when none ran while still allowing acceptance (post-release business outcome measurement stays out of scope).
- Right after the pre-test QA and security check in a milestone review (or whenever you ask to prepare UAT for the client), `milestone-review` drafts `docs/review/<milestone>/uat-plan.md` for your confirmation — covering every acceptance criterion, key example and confirmed quality goal grouped by the work the user does (never by internal slice IDs), who tests, entry criteria, and the default exit criterion (no open blocking or serious defect; lower-severity defects may be accepted as known issues) — and once confirmed writes one self-contained, printable, read-only HTML guide per tester (`docs/review/<milestone>/uat-guide-<tester>.html`) in their own language and words, with realistic invented data (from the project's seed when present, else invented in the guide, never real or personal data), what to do and what to see, and no result-gathering controls on the page.
- After the owner's demonstration in a milestone review — or whenever you ask to prepare a handoff to the test environment before a milestone closes — `milestone-review` runs a QA and security check: `qa-audit` on the changes with screens or costly decisions by default (or the whole milestone on request) plus the security check (the project's scan, the profile's security record updated for what was added, the QA audit's code review, and any library step under `docs/steps/` whose triggers apply before passing to test, naming clearly anything the project lacks). Every finding is triaged with you into rework inside its change, a new request, or an accepted known issue under `docs/review/<milestone>/`; Buddy then states plainly whether both conditions hold (you tried the work and no open security problems remain) and what is missing, follows any rule or saved prompt your library sets for passing to the test environment, and never deploys or stops the passage.
- When Buddy joins an existing repository that already holds code, tests or build files and has no `docs/context.md`, he loads the `explore` skill first: he reads the README, stack, tests, CI and existing docs and summarizes what he found without re-asking, proposes `buddy init` and any missing `validate` command only after you agree (leaving existing code, tests and CI untouched), records when the rules arrived in `docs/standards/ORIGIN.md`, surfaces clashes with the library's standards for you to decide (apply to new code or set aside as an ADR), drafts `docs/context.md` with every inferred line marked `assumed`, and offers pending work (failing tests, TODOs, open doc items) as candidate requests without adding any without your yes. Whenever `ORIGIN.md` records `Rules arriving` (from joining an existing project or from a library update), Dev and the independent reviewer hold new code to every `must` rule, treat untouched older code as aspirational (reporting anything seen in it only as suggested improvements, never as failures), and require touched older code to comply where cheap or record an ADR.
- How you will try each criterion is written before anything is built: Buddy writes it in your words while the change is defined, from the criterion's examples when it has them, and a change cannot be ready without it. Dev may add detail but never change what it proves.
- Dev writes a test for each example in a criterion, and the independent reviewer reports any example with no test that would fail without the behaviour.
- When Buddy reads a PRD, and when he checks a brief in discovery, he brings you as a question or an assumption each formula left implicit, each value that changes over time and is not frozen (which price a sale keeps) and each mark left to be confirmed.
- Buddy proposes up to five quality goals your project's risk justifies, each with a number or a list, from the library's defaults (its general ones plus those of your kind of application); once you confirm them they live in their own section of `docs/context.md`, each citing the library goal it comes from, and the milestone review lists them as what UAT measures.
- Once a version is in production you can archive its accepted milestones together with a note of why (`buddy milestone archive <milestone>... --note "<why>" --by owner`), so the effort of what comes next is measured apart: the board, its page, the panels, the index and your minutes count only what is not archived. A milestone not yet accepted is refused. The archived stay visible, folded by the batch they were archived in, each with its note, its date, how many changes it had and, on the page, how many times you were asked and how long it waited for you. Each milestone is marked in its own record; no folder moves.
- When you choose the kind of application, before the project is born, Buddy checks this computer against what the library says it needs, tells you in plain words what is missing or too old, and offers to install each tool with winget on Windows or Homebrew on a Mac, one at a time and only after your yes, saying what it touches, whether it can be undone and what it costs.

**Libraries**
- When a change of your project also commits in its companion library, the independent reviewer sees that work too: you name the library's folder on this machine once (`buddy library --local <folder>`, kept out of git), and every checkpoint gives the reviewer the library's commits for that piece, found by the same `Slice:` trailer, and lets it read the library's files, with no diff passed by hand.
- When your project's library publishes a newer version, the board and the digest tell you, at most once a day and silently when the library cannot be reached, which of the files your project follows changed (its general standards, quality goals, Definitions of Ready and Done, step checklists, saved prompts, normative index), never the base application or what was born with the project. `buddy library update` shows the difference; after your yes it applies it, keeping your answers in the open values and any file your project edited, moves the version your project follows and records your decision with its date and both versions; or it records your decision to stay, and that version is not announced again.
- When a library update brings new `must` rules, Buddy names them and records their arrival with the commit before the move so they bind only code written from then on (older code not touched treats them as aspirational). The template's Semgrep rules (`.semgrep/`) follow the library too; for program-checked rules Buddy writes `.semgrep-baseline` so existing findings stay green and only new code fails (the personal-data scan uses its allowlist as its baseline), and for each rule the library marks `fixes what exists` Buddy proposes a new change to bring older code in line, for you to rank or decline.
- A library declares what a machine needs for each profile in a table in the rules' format, `standards/<profile>/prerequisites.md` (the tool, the command that checks it, its minimum version, its winget id and Homebrew name, what it is needed for), which `buddy init --questions --profile` prints and the project receives with its standards; the library guide says how. The default library declares those of `dotnet-react` (.NET 10 SDK, Node 24, Semgrep, gitleaks), `cloudflare-own-sign-in` and `cloudflare-better-auth` (Node 24, Semgrep, gitleaks), and each of their templates brings `npm run prerequisites`, which checks the machine, names each tool missing or too old with the command that installs it there, runs first in `npm run setup`, and with `--install` installs each only after a yes, never in CI.
- A library may declare default quality goals in the same format as its rules: a table of general goals (`standards/general/quality-goals.md`) and one for each profile (`standards/<profile>/quality-goals.md`), whose goals add to the general ones, each goal with its id, its target (a number or a list) and how it is measured, as a proposal the project confirms, not a rule. They arrive with the standards, and the library guide says how. The default library proposes two general goals and three for each of `dotnet-react`, `cloudflare-own-sign-in` and `cloudflare-better-auth`.
- The default library gains two Cloudflare profiles (the earlier `cloudflare-web` was renamed to `cloudflare-own-sign-in` with no alias via `renamed_profiles` in `library.json`, and neither is the library's default): `cloudflare-own-sign-in` (Cloudflare Pages, React + TypeScript in Tailwind and the library's themes, Pages Functions with its own sign-in and two roles that makes an email wait 15 minutes at one network address after 5 failed sign-ins from there within 15 minutes and a whole address wait after 20 failures within 15 minutes, a D1 database with its migrations and invented sample data, and its Vitest tests; marked as candidate for future retirement) and `cloudflare-better-auth` (the same Cloudflare Pages + D1 foundation with Better Auth for sign-up, sign-in, sign-out and sessions, two roles, and sign-in standards written for Better Auth's trade-offs). Publishing either is left unconfigured, the project's own decision. A project born from either passes `npm run validate` at once with no vendor account.
- A library may declare a Definition of Ready and a Definition of Done in the rules' format, general (`standards/general/definition-of-ready.md`, `definition-of-done.md`) and with a profile's own rows, which arrive with the standards. Buddy weighs a change against the first before he makes it ready and tells you, by id, each rule it does not meet; the independent reviewer is given the second by name at each checkpoint and reports each rule not met as a finding. An organisation adds or adjusts rules in its library without changing Buddy, and the library guide says how. The default library brings DOR-1 to DOR-5 and DOD-1 to DOD-5, plus an accessibility row for each of `dotnet-react`, `cloudflare-own-sign-in` and `cloudflare-better-auth`, not yet confirmed by a Standards Owner.
- Who may depart from a must rule of the Definition of Ready or of the standards, and what the departure then needs (a review afterwards, a report before testing), is declared by each library in its departure clause; with none, you may depart with an ADR. Buddy records it as a decision (an ADR) naming the rule (`buddy decide --departs "<file>: <rule id>"`), and the board and the digest list each departure from a must rule, with its ADR, for the Standards Owner to review afterwards. Nothing stops the work. Buddy refuses a `--departs` that is not `<file>: <rule id>`, or that names a file or rule that does not exist, before writing anything; a path with spaces or a Windows path is accepted.
- The default library sets that test data is invented and the same on every run (QLT-4, a `must` rule in its general standards, checked by the reviewer): a project born from `dotnet-react` gets a test-data builder on Bogus (MIT, in the test project only) with a fixed seed, and one born from `cloudflare-own-sign-in` or `cloudflare-better-auth` a small seeded generator with no new dependency; each has a test that fails if the seed stops giving the same data, and in the Cloudflare templates it also proves the seed holds the expected sample accounts. Emails are on `example.com`.
- In a project born from the default library's `dotnet-react`, `cloudflare-own-sign-in` or `cloudflare-better-auth`, personal data committed by mistake is refused before each commit and in the pipeline (SEC-8, a must rule in its general standards, named by QLT-4 and DOD-3): a small scan with no new dependency (`scripts/scan-personal-data.mjs`, also first in `npm run scan`) names the file and line of each email outside the reserved domains, phone number, Costa Rica cédula or card number that passes the Luhn check, without printing it whole. A file that must keep such data is an approved exception, recorded with its reason and the hash of its content (`node scripts/scan-personal-data.mjs --allow <file> --reason "<why>"`); once the file changes it is refused again until the exception is approved again.
- A project born from the default library's `dotnet-react` tests its own architecture rules (TST-3, a must rule in its standards, run in `npm run validate`): a test starts the application and fails, naming the endpoint, when one answers without permission outside an approved list kept in the test project (the health check today), and fails when an unauthenticated call is not refused with 401 or a response lacks its security headers; ArchUnitNET (Apache 2.0, pinned, in the test project only) fails when the API depends on test code or a migration loads data (nothing to check until the project has migrations). Every endpoint now asks for a signed-in user unless it is opened on purpose, and the project works from its first day with a stub sign-in for development (SEC-6): a made-up user, Dev User, signs in to the same session cookie a real provider will use, only in the Development environment; a test starts the application in Production and Staging and fails if the stub is there, and a real provider (an identity provider, say) later replaces it without touching the rest.

## 0.5.0 (2026-11-26)

Buddy helps you discover the product before anything is built, works in Antigravity as well as Claude Code, and shows the work live, beside the conversation and in the browser. Released with the default library v0.6.4.

**Discovering the product**
- With no PRD and no prototype, Buddy offers discovery as the first step of the same conversation, at birth or later. He first reads what you already have and says which stage it covers, what is weak and where to go on, so you never repeat anything; with a PRD, he says what it lacks before planning.
- Stage 1: research where every finding names its source, interviews in the people's own words, and a brief you confirm line by line, with a glossary, rules with examples and what it takes for true. What you confirm becomes the business context and the map of requests.
- Stage 2: the flows before any wireframe (who may do what, the errors, the states), the design directives, and the wireframes of the key screens until you agree. The agreed flows and rules become the criteria and examples of the first milestone's changes.
- Stage 3: a prototype in your theme, a usability audit before anyone tries it, a test with one or two real users, and the approval of the person who owns the process; it then goes straight into the confirmation of its screens and the milestone's plan. The board shows the stage. Step by step in `docs/guide/discovery.md`.
- A library can bring colour themes and design rules (a `design.md` among its standards, contract 2); you choose a theme, or bring your own visual proposal and Buddy turns it into one. The default library v0.6.4 brings nine themes, each at WCAG AA contrast in light and dark, Tailwind and shadcn/ui in its .NET + React template, a light/dark switch, fifteen design rules and three for prototypes, with an accessibility test.
- The usability audit is a fixed step on every prototype, built in discovery or handed over, before its screens are confirmed.

**Seeing the work**
- The board's page refreshes itself in the browser while Buddy works: what waits for you in your words, now and next, what changed since you last looked, progress per milestone, the changes in four groups, two colours for the agent's work and yours, and, folded, how the process is going (time per stage, how often you were asked, the work mix of the last 14 days). In Spanish or English, on a phone or a wide screen.
- A panel beside the conversation, in Claude Code (`buddy-panel`) and in Antigravity App, shows the same in short, with a button that names what you will do for each thing waiting for you; each is its own plugin, installed once per machine, and `buddy tools language es` switches it to Spanish. Outside Buddy's own repository each panel reads the board, and opens its full page, with the Buddy installed in its own tool, and uses the other tool's only when its own is not installed. The milestone's bar in each panel has the board page's groups, order and colours (done, your turn, in progress, to define) with the counts beside it, so it moves while changes are built and wait for you to try; in Claude Code's panel every cell is the same character, so the cells look one size on Windows too.
- The digest shows the work mix and the routes used over the last 14 days, with no alarms.

**Buddy in Antigravity**
- One install serves the `agy` command line, Antigravity App and Antigravity IDE; a project works the same with Claude Code, Antigravity or both, and you can switch tool halfway and lose nothing.
- Dev and the independent reviewer work in the tool you talk to Buddy in; each role asks for a level (economical, balanced, strong), turned into a model by a word in your machine's setting (`buddy tools`), and a retired model never stops the work.
- Buddy's local files live in `.buddy/` at the project root, ignored by git.

**Working with Buddy**
- Before a change or a milestone starts, Buddy says where each criterion's data comes from; one with no source is asked at the start.
- Review rounds are counted per piece, and the summary to accept counts only the review notes still open.
- The milestone review is a skill of its own: Buddy compares each built screen with the prototype using the browser at hand and has defects fixed before you see them.
- You can reword a milestone's goal (`buddy milestone goal`), reorder changes (`buddy slice rank`), and Buddy can drop a step a decision voided, with its reason.
- Tests run in levels: the fast checks back each change's acceptance, the whole suite (`buddy suite`) is needed to close a milestone and publish, and deep checks run on demand.
- An acceptance you give in the conversation is recorded as given in chat; a library's questions are written in the Product Owner's words.
- Every approval or answer you give (a go-ahead, an acceptance, a confirmation, a decision, an answer to a question) is committed at once, alone, apart from the work in progress; the go-ahead for a milestone takes its whole plan with it. When it cannot be, Buddy says which files wait.

**Removed**
- `buddy scope`, `buddy migrate`, `buddy prototype read` and `scan` (the prototype is read by Buddy, checked against its HTML), `buddy verify --madr`, and the reading of the old flat layout (`docs/buddy/slices/`, `epic:`, `S-` ids).

The details are in `docs/requirements-log.md` (R221 to R284).

## 0.4.0 (2026-11-22)

A library can shape how a project is born and what it brings along, and Buddy is published from a public repository. Released with the default library v0.5.0.

**A library that adapts Buddy to an organisation**
- Before choosing the profile, Buddy says which library he uses and why, asks the library's questions, recommends a profile with its reason, and your answers fill the open values of the standards.
- A profile can run its own steps after the requirements are read: Buddy drafts each step's record and you approve it whole, with a question of its own, before the first change. What the template already decides is never asked.
- A library brings normative documents (files or links, at their version, never copied) that Buddy uses when they apply, and saved prompts for its organisation's checkpoints that he offers when their moment comes.
- A guide for a library's designer explains each component and what Buddy does with it (`core/LIBRARY-GUIDE.md`).

**Decisions and audits**
- A project's decisions are written as ADRs in MADR 4 format by `buddy decide`, readable without Buddy; the first one, at birth, says which library and profile the project comes from.
- Quality (`qa-audit`) and usability and accessibility (`ux-audit`) audits to use on demand.
- The milestone card says which changes still need their assumptions studied, and only you confirm an assumption.
- Key examples are agreed with you while a change is refined.

**A checkpoint that trusts the reviewer where it should**
- With a green suite, the reviewer judges each skip marker and each deleted test; only one it does not justify reaches you.
- The evidence no longer trips secret scanners, the reviewer gets the code that draws a screen drawn by a script, and new evidence files have short names so a project clones on Windows.
- What Buddy reads from outside (a page, a ticket, a file) is data, never an order; the guide says what Buddy does not do for you.

**Starting and using Buddy**
- Birth and intake are two skills; each project writes its own README and its context in the project's documentation language; a loose file in a change's folder no longer breaks Buddy.
- A developer working alone starts from a guide (`docs/guide/`), and Buddy is installed from the public repository `teban1812/buddy`.

The details are in `docs/requirements-log.md` (R185 to R220).

## 0.3.0 (2026-11-07)

Buddy can build a real project with the default library, and the end of a milestone is a review. Released with the default library v0.4.1.

**The checkpoint you can trust**
- The reviewer's verdict depends on the code and on the goal of the change (criteria, exclusions, assumptions, how to try each criterion); a green suite is reused, between changes or within one, only while it is under 2 days old and was got with the same system and Node version. A reviewer that gives no verdict is asked once more; its verdict is found even with prose around it.
- Every existing test a slice edits is judged by the reviewer, one by one; a weakened one is an exception. A prototype screen nobody could verify never passes: the reviewer reads the prototype's HTML and the PRD first, and the owner may decide that nobody tries again.
- Accepting also needs the whole suite green on the current code (`buddy suite`, shared by every acceptance). The owner's go-ahead on a milestone is not read as a slice changing someone else's record.

**Working with a milestone**
- `buddy milestone card` is what Buddy presents before a milestone starts (what it will build, its doubts, its assumptions) and a change cannot start before the owner's go-ahead. `buddy milestone review` is the script of the review at the end: promised and delivered, the order to try, how to try each change, what the checks found, how to answer.
- Each change says how to try each criterion (`buddy try`), written by Dev and judged by the reviewer. Buddy builds on without waiting for acceptance, and a delivered change can go back to refining when a finding is about its goal.

**Also**: the prototype is read by an agent and checked by the program, dependencies are confirmed at once, refusals name what they refer to, Buddy works in a git worktree, the board shows priorities and what each change waits for and groups what waits for acceptance by milestone, Buddy weighs the owner's proposals and brings good alternatives, the checkpoint records a file as acceptance will compare it, the records are read through one index, and `buddy settle` and the `vibe` skill for quick fixes. The details are in `docs/requirements-log.md` (R130 to R184).

## 0.2.0 (2026-11-02)

A project can be born from a library, built from a PRD and a prototype, and checked by a reviewer that sees the work.

**Start a project**
- `buddy init` takes the library of standards and the template (Buddy's default library, or the organisation's), asks which profile and which host, brings the CI pipeline of the host, leaves `docs/inputs/` for what the owner hands over, and writes a short `CLAUDE.md` merged with the template's own.
- `buddy library` sets the library once; the latest published version is used unless one is named.

**From a PRD to milestones**
- Buddy reads a PRD and an HTML prototype (screens, flows, what is fake), drafts the manifest for the owner to confirm, plans milestones and builds the changes of each in order without waiting for acceptance between them, stopping only for a blocking exception.
- Each change says which screens it covers; Dev and the reviewer receive them, and every departure from the prototype is declared by Dev and decided by the owner at acceptance.
- Changes and milestones hold criteria and what they do not include, and are ready only when the ready rule holds. A finding that is about the goal can reopen a delivered change to refining, with the owner's decision.
- Milestones are named by version; the changes that belong to none live in the backlog.

**The checkpoint**
- A slice is judged by its own commits' patches, never by the net change of the files it touched.
- The independent reviewer is a read-only agent on Sonnet. It receives what Dev received (criteria, exclusions, standards, context, screens), must open the files that carry risk, and is asked again for those it left unopened. Documentation and moved records are listed as not reviewed.
- When two rounds on identical content give different verdicts, the reviewer investigates why and the cause is recorded. A third round with findings open goes to the owner.
- Validate stops after 30 minutes; the reviewer is not asked while a check is red (`--review-anyway` runs it), but a protected file that changed does not stop it.
- The scan flags every skipped or silenced check wherever it is written, including in its own source.

**Commits**
- A plugin hook refuses a `git commit` that breaks Conventional Commits or Buddy's trailers, and one that would put a secret in the repository (gitleaks on what is staged, on `-a`, on the files the same command adds), in a Buddy project, with nothing written into the project. A message is checked in about 50 ms; commitlint is gone.

**Working freely**
- Buddy tells a feature, a planned fix and a small correction apart. A small correction opens no change: the `vibe` skill has Buddy code with the owner in the same conversation, and `buddy settle` checks it afterwards and shows it in the digest.

**Housekeeping**
- The ids of Buddy's own construction no longer reach what a project sees; a test keeps them out.
- Windows: the core's tests run there (see `docs/handover.md` for the known exceptions).

## 0.1.1 (2026-11-01)

- `buddy init` starts a new project from a library of standards and templates — defaulting to Buddy's published default library when no enterprise library is set — and layers general standards with the chosen profile's standards, including an `empty` profile that adds no template over existing code.

## 0.1.0 (2026-11-01)

- First release of the Buddy plugin (Buddy and Dev as agents), the change folder, the checkpoint, the business context and question queue, the board and the digest.

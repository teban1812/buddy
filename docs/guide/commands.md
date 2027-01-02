# Commands

Buddy runs these for you; you rarely type them. They are here so you recognise them when he tells you what he is doing. `buddy <command>` is short for `node "<plugin folder>/bin/buddy.mjs" <command>`.

`buddy help` lists every command. `buddy help <command>` (or `buddy <command> --help`) prints all of one command's options, with an example (a command refuses an option it does not have, naming it, instead of running as if it were not there, so a mistyped option such as `--sliec` stops the command and does not go unnoticed); `buddy help <topic>` prints a reference Buddy reads at one moment (setup, standards, step-records, dev-in-another-tool, checkpoint-results, quality, theme, milestone-start, goal-finding). The [core reference](../../core/README.md) explains each in more depth.

## Once, on your machine

| Command | What it is for |
| :-- | :-- |
| `buddy library --set <git url or folder>` | Choose the library every new project starts from. |
| `buddy library --show` | Say which library a new project would use, and why (and, in a project, its companion library's folder). |
| `buddy library --local <folder>` | In a project, once: where its companion library's clone is on this machine, so the independent reviewer of every checkpoint sees the work a change commits there. Kept in the project's local git configuration, never committed. |
| `buddy feedback --factory <folder>` | Choose the folder where your feedback notes go. |
| `buddy tools` | Show which tools this machine has, the model word of each level, and any new Antigravity model family notice; change levels (`buddy tools word <tool> <level> <word> [<effort>]`), acknowledge notices (`buddy tools seen`), or reset (`buddy tools reset`). Kept in your home folder, not in the project. |
| `buddy tools language <en or es>` | The language of the panels beside the conversation (English by default). |

## When a project is born

| Command | What it is for |
| :-- | :-- |
| `buddy init --list-profiles` | Show the library's profiles and its general questions. Creates nothing. |
| `buddy init --questions --profile <profile>` | Show a profile's questions, steps, saved prompts and prerequisites (what a machine needs to build it). Creates nothing. |
| `buddy init --profile <profile> --host github` | Create the project: standards, base application, context, first decision record, first commit. In a project born with `--no-profile`, brings that profile's template and standards after discovery. |
| `buddy init --no-profile` | Create the project without a profile: context, general standards (with `design.md`) and themes, no template yet — used when discovery comes first. |
| `buddy library update` | When Buddy tells you at the start of a session, or the board or the digest says, that your library has a new version: see what it changes in what your project follows (its general standards, the profile's quality goals and Definition of Done, step checklists, saved prompts, normative index), then move to it (`--apply --by owner`) or stay (`--stay --by owner`); either is recorded as your decision. The base application and what was born with the project never change. |
| `buddy init --permissions` | Write only the routine permissions and Buddy as the project's main agent (unless another agent is already set, which is kept), for a project that existed before, or after a plugin update. |
| `buddy context add` | Write one line of the business context, in your words. |
| `buddy context confirm` | Confirm a line of the context or of a step's record. The number is the line as your editor shows it (header included), and Buddy first shows you that line's text: he marks it only with the words you said yes to (`--says "<its first words>"`), refuses when they are another note's, naming both texts, and refuses a number that holds no note, naming the nearest one. It marks only the line named and says the text it marked. |
| `buddy context approve` | Record your approval of a step's record. |

## Planning the work

| Command | What it is for |
| :-- | :-- |
| `buddy milestone start` | Open a milestone. |
| `buddy milestone goal` | Reword a milestone's goal in your words, in any state; the earlier wording stays in the record (needs `--by owner`). |
| `buddy milestone archive` | Archive accepted milestones together with a note of why (for example *went to production on 2026-12-01*): `buddy milestone archive <milestone>... --note "<why>" --by owner`. A milestone not accepted is refused. Progress, the board, its page, the panels and your minutes then count only what is not archived; the archived stay on the board, folded by batch. |
| `buddy start` | Open a change (in a milestone, or in the backlog). |
| `buddy criteria` and `buddy excludes` | Add or correct a change's criteria and exclusions, while it is refining. |
| `buddy slice assume` | Announce, confirm or correct the assumptions of a change. |
| `buddy slice try` | Write how you will try one criterion: what to do and what to see (Buddy, before the change is ready; Dev may add detail while it is built). Written in your terms, a screen, a click and what you see: if a line names a test, a table, a command or a file path, Buddy warns and says what to write instead (it still saves it). `--evidence` keeps the developer's own proof apart; it is never shown on the board, in the summary to accept or in the review script. `buddy slice try show <change>` lists how to try a change, its pieces included, also once it is delivered. |
| `buddy queue` | Put the costly questions to you, and record your answers. `buddy queue open` shows every open question whole, with its options and the recommended one, the ones that stop the work first; ask Buddy *"show me every open question whole"*. |
| `buddy requests` | Keep the map of everything you asked for, with its priority and where it went. |
| `buddy prototype` | List what an HTML prototype holds (`facts`), draft its manifest from Buddy's reading (`draft --reading`) and correct a line or add a screen if he read it wrong (`confirm`, by line with the words you saw as with the context, and `add`); nothing waits for your approval of his reading. |
| `buddy verify theme` | Measure a theme CSS file's WCAG AA contrast in light and dark (`<file.css>... [--json]`), or generate `docs/discovery/theme-sample.html` linking every theme in `docs/design/themes/` (`--sample [dir] [--out <file>]`). |
| `buddy milestone card` | What a milestone will build, in what order, what waits for you, at most five of the assumptions made (the costliest to correct first, and how many more are in the changes), and its verification: the items of your library's Definition of Done for a milestone, each done (who, when, the result and where the evidence is) or open. |
| `buddy milestone verify` | Record your word on one item of a milestone's verification: what you found and where the evidence is (`buddy milestone verify <milestone> <item> --found "<text>" --where "<text>" --by owner`; `--failed` when it was not met). For Buddy's own milestones, the real case you tried him on: `--where` is the project you used. A mandatory item still open stops the milestone's acceptance unless you depart from it with your reason (`buddy decide --departs`). |
| `buddy slice rank` | Place a change before or after another, in a milestone or the backlog. |
| `buddy move` | Move a change or milestone to its next state (ready, building, accepted...). To ready, Buddy shows what of your library's Definition of Ready is still missing; once you confirm an item only you check, he records it (`--met DOR-3 --by owner`); an item the library says Buddy checks, he checks and records himself with what he checked (`--met DOR-3 --checked "<what he checked>"`), without waiting for you. |
| `buddy decide` | Write one of your decisions as a decision record. |

## While it is built

| Command | What it is for |
| :-- | :-- |
| `buddy resume` | Where a slice stands, to pick up after a cut. |
| `buddy step` | Plan a change's steps, tick one as done (Dev), or drop one a decision voided, with its reason (`step drop`). |
| `buddy checkpoint` | Check a slice: tests, scan, independent review. |
| `buddy suite` | Run the project's whole test suite once; closing a milestone rests on it while the code and the tools stay the same (`--quick` runs only the quick tests, which Dev does when a piece is finished so the check does not repeat them; in a project that names parts, only those whose code changed since they passed; `--deep` runs the deep checks, when the project has them). A run during which the code changes is not kept. Only one check at a time tests on a computer: if another is testing, this one says which project it waits for, and shows the wait apart from the tests' time. |

## Accepting

| Command | What it is for |
| :-- | :-- |
| `buddy milestone review` | The script to try a milestone's changes, one by one, with the quality goals UAT measures; Buddy reads it to you as part of the milestone's review, after checking the screens beside the prototype. |
| `buddy slice accept-card` | The summary you see before accepting a change or a milestone (for a milestone, it also shows the client UAT sign-off record in `docs/review/<milestone>/uat-sign-off.md`, or states plainly that client testing is missing without refusing acceptance). Of the decisions nobody specified, it asks you only about yours (costly and for the business to decide); those that go against what you decided go back to Dev, what you said stays or changes is listed, and the rest are counted in one line, naming any that could lose data. The rules checked take one line; only those not met, not answered or yours to check are listed. |
| `buddy slice divergence` | Departures from the prototype, declared by Dev. An improvement (the same flow a better way, with what changes for you if you prefer the prototype's way) is reported to you in the summary to accept and stays if you accept the change without saying anything; you may reject it. A divergence (it changes a flow, removes a function or contradicts a fixed text) waits for your decision. The independent reviewer judges each one; an improvement it doubts reaches you as an exception that needs your approval. |
| `buddy view` | The story of a change (`buddy view <change> --text`, or a page without `--text`), with every decision taken while building that nobody specified and every rule checked. |
| `buddy slice decision` | What you say of a decision nobody specified, by its number on the summary: `stays` or `changes` (with `--by owner`); `cheap` (yours) and `costly` say it was or was not worth asking, and are not an answer. |

## Looking around

| Command | What it is for |
| :-- | :-- |
| `buddy board` | Every milestone and change by state, and what waits for you; `--out .buddy/board.html` writes the page that refreshes itself. It also says in one line when your Buddy is behind the latest published one, or when the new one is installed and only a new session is missing, and when the last security scan is older than its validity period (7 days unless the context says otherwise). What waits for you lists what stops the work first and says so, and the first line says when the records last changed. |
| `buddy digest` | What changed since you last looked (and, in one line, when your Buddy is behind the latest published one or the last security scan has run out). |
| `buddy status` | The changes in order, with their steps done. |
| `buddy minutes` | How often each change asked you something, and how long it waited for you (archived milestones are left out unless you name one). |
| `buddy find` | Find a change, a criterion, a request or a decision by its words. |

## Outside a change

| Command | What it is for |
| :-- | :-- |
| `buddy settle` | Check the commits made without a change (small corrections and small new behaviour) and say whether you have to look. |
| `buddy feedback` | Report what got in the way, about Buddy or about your library: a form opened filled in, which you review and send; or, where you chose a feedback folder, one line to your field log. |

# Getting started

From an empty folder to a first change you accept. Plan an hour for the first time, most of it conversation.

## 1. What you need

- **Claude Code or Antigravity**, signed in. Buddy runs inside either. The independent reviewer runs as `claude -p` or as `agy`, so each checkpoint costs a few cents to under a dollar. With both on the machine, one builds and the other reviews; with one, a fresh session of it reviews. [With Antigravity](#with-antigravity) says how to install him there and what was tried.
- **Node 22 or later.** Buddy's program is plain Node, with nothing to install.
- **git**, with your name and email set (`git config --global user.name` and `user.email`). Buddy makes the project's first commit for you, and needs them.
- **Nothing to ask for the default library.** It is public (`https://github.com/teban1812/buddy-default-library`), so Buddy reads it with no access to request. A private library of your own organisation is read with your own git credentials; if it cannot be read, see [Troubleshooting](troubleshooting.md#the-library-cannot-be-reached).
- **What your kind of application needs** you do not have to know beforehand: when you choose the profile, Buddy checks this computer against the library's list for it and offers to install what is missing, one tool at a time and only with your yes (see step 3 below). For the default library: `dotnet-react` needs the .NET 10 SDK, Node 24, Semgrep and gitleaks; `cloudflare-own-sign-in` and `cloudflare-better-auth` need Node 24 or later, Semgrep and gitleaks (Wrangler, Cloudflare's command line, comes with the project, and no Cloudflare account is needed until you decide to publish). The `empty` profile needs nothing more. Before each commit Buddy scans for secrets with gitleaks; without it the scan reads *not run*, never a pass.

**On Windows**, check which shell npm uses: `npm config get script-shell`. If it says `pwsh`, the project's checks can hang. See [Troubleshooting](troubleshooting.md#on-windows-the-checks-hang).

## 2. Install Buddy

In an empty folder for your new project:

```bash
claude plugin marketplace add teban1812/buddy --scope local
claude plugin install buddy@buddy --scope local
```

The repository's README shows the same two lines; a test keeps them equal. `--scope local` installs Buddy for this folder only. To pin a version, add it after a `#`: `teban1812/buddy#v0.4.0`.

Then start Claude Code in the same folder:

```bash
claude
```

You are talking with Buddy.

### Keep Buddy up to date

Buddy tells you when there is a newer version (he looks once a day, without making the board or the digest wait, so it shows from the next time you look); he never updates himself. In Claude Code, in the project's folder:

1. `claude plugin marketplace update buddy`
2. `claude plugin update buddy@buddy` (with the panel installed, also `claude plugin update buddy-panel@buddy`)
3. Start a new session: an open one keeps the version it started with, and Buddy says so in the board and the digest until you do. (`/reload-plugins` also loads the new version in an open session, but Claude Code does not say whether that renews Buddy's main instructions, so a new session is the sure way.)

**Or let Claude Code do it.** It updates plugins by itself after a session starts, with no fixed interval, but only from the catalogues that have automatic updates on, and for those that are not Anthropic's, Buddy's included, they are off. To turn them on: type `/plugin` in Claude Code in a terminal, open the *Marketplaces* tab, choose `buddy` and turn automatic updates on. Corrections then arrive on their own; in exchange, Buddy's version can change between one session and the next without anyone deciding it.

Buddy stays where he is, by hand or not, when the catalogue was added pinned to a version (`teban1812/buddy#v0.4.0`): add it again without the `#` part, or with a newer version, and update.

In **Antigravity**, run the install command again — there is no separate update command:

1. `agy plugin install https://github.com/teban1812/buddy`
2. With the side panel installed, also `agy plugin install https://github.com/teban1812/buddy/tree/main/panel/antigravity`
3. Start a new session for Buddy; after updating the panel, quit and reopen Antigravity App so the new panel loads.

### The panel beside the conversation (optional)

A second plugin of the same catalogue shows, beside the conversation, what waits for you, the open milestone's progress (one bar with the board page's groups and colours, and one sentence that says where it stands), what is being built and what comes next, with a button for each thing that waits for you (it writes your request into the text box, for you to send), one that opens the board's full page and one that refreshes it. At the bottom, in small, it says which version of Buddy you are using, the panel's own installed version, and whether there is a newer version of either; Buddy looks once a day, and *Check for new versions* looks at once, for Buddy, the panel and the project's library (a slow library can take a while). It only tells you: updating is yours. When the project follows a library, it also says which version and whether a newer one exists, or when its versions were last checked; being behind is not a problem, since updating changes the project's rules: ask Buddy what would change. What waits is counted in changes (*12 changes wait for you*), with each change's decisions inside it; questions, and anything that stops the work, stay in view with their button. When more than three things wait, *See change by change* unfolds the list, the change with most decisions first, and it stays as you left it until something new waits. The rework and the time of the checks are behind a button of their own. The panel refreshes every minute, less often while your computer is busy; when it cannot, it keeps what it showed, with the time of its last update. It is installed on the machine, never in a project:

- **Claude Code**: `claude plugin install buddy-panel@buddy`, after the marketplace above is added; open it with `/buddy-panel`. After a new version, `claude plugin update buddy-panel@buddy` and start a new session: a session keeps the panel it started with.
- **Antigravity App**: `agy plugin install https://github.com/teban1812/buddy/tree/main/panel/antigravity` (no local clone needed); open it from the side panel's `+` menu, or Overview, Plugins, then "Buddy panel". The first time, it asks to connect to the open project through the conversation. After installing it again (a new version), quit Antigravity and open it again: the panel that was running stays in memory until then. The panel is for the App only: Antigravity documents side panels for the App, and the IDE was not tried.

Each panel reads the board, and opens its full page, with the Buddy installed in its own tool (Claude Code's plugin, or the one `agy plugin install` put in Antigravity), so what it shows is what the conversation uses; it takes the other tool's Buddy only when its own is not installed, and inside Buddy's repository the repository's own. When Claude Code's catalogue is a folder of your machine, the panel uses the Buddy of that folder, as Claude Code does. When Buddy finds a tool on your machine without its panel, he tells you once, in one line, how to install it; he installs nothing himself. The panel speaks English; `buddy tools language es` switches it to Spanish (kept in your machine's setting, not in the project).

### With Antigravity

Install the plugin once for the whole machine, not per project (there is no per-folder scope):

```text
agy plugin install https://github.com/teban1812/buddy
```

Then start `agy`, Antigravity App or Antigravity IDE in the project folder. Things to know:

- **Where the program is.** Antigravity does not fill Claude Code's plugin variable, but puts the plugin's `bin` folder on the path, so Buddy runs his program there as `node "$(command -v buddy.mjs)" <command>`. Buddy and Dev already know this; you only need it to run a command by hand.
- **Versions.** Pinning a version of the plugin was not tried, so do not count on it.
- **What was tried.** The `agy` command line (1.5.14), Antigravity App (2.34.0) and Antigravity IDE (2.7.0) are all supported and were tried end to end on macOS; the Antigravity extension for other editors was not tried. The same machine-wide install (`~/.gemini/config/plugins/`) serves all three, and when `agy` is not on `PATH`, Buddy falls back to the bundled `~/.gemini/bin/agy` binary. The table below says what ran, per tool, surface and version. Buddy writes no routine permissions for Antigravity: its form is not verified.
- **A project, either tool.** Init writes `AGENTS.md` (Antigravity) and `CLAUDE.md` (Claude Code) with the same short pointers, only for the tools it finds. The records, steps and decisions are the same files for both, so you can change tool in the middle of a project and lose nothing; when a tool shows up on the machine later, `buddy board` brings the files it lacks, never over what exists.
- **Saved prompts.** A prompt of the library is written once, in full, to `.agents/skills/<name>/`; for Claude Code a thin file in `.claude/skills/<name>/` has the same front matter and only tells it to read that one.

### What was tried, per tool and version

A row counts only for its own tool, surface and version: **a newer version does not inherit the result**, it is not tried until it has its own row. What did not run says "not run". The notes behind each row are in `docs/research/` (the spikes and the real runs of 2026-11-22).

| Tool, surface, version | Date | Install | A change run end to end | Checkpoint and reviewer | Not run |
| :-- | :-- | :-- | :-- | :-- | :-- |
| Claude Code 2.1.321, command line, macOS | 2026-11-22 | `--plugin-dir core` (a local copy) | not run (only probes: the commit hook refused a bad message and passed a good one; Dev reached the program and ran `board`) | not run | a change end to end, the checkpoint |
| Claude Code 2.1.316, command line, macOS | 2026-11-22 | on the machine, kept out of the Antigravity run | not run | not run | everything |
| Claude Code, the Claude cloud, Linux (version not recorded) | 2026-11-22 | the session starts from the pushed branch; Buddy run from the repository | the whole suite (561 of 565; the 2 failures were the test's fake machine, fixed since), init (CLAUDE.md, the wrapper, no AGENTS.md), board, and a tiny change built by hand | the reviewer as `claude -p` at the strong level (opus): about $0.14 and 8 s; it refused an unrequested line | Dev building the change |
| `agy` 1.5.14, command line, macOS | 2026-11-22 | `agy plugin install <path to core>` (the public repository line also installs) | ran, with workarounds: Dev's text handed in by the prompt (`--agent dev` failed then); `--dangerously-skip-permissions` in a throwaway folder, because the sandbox cannot write under `.git` and a headless run cannot approve; `DEVELOPER_DIR` for macOS's git | passed: validate green, the `agy` reviewer's verdict clean, 32 s | a headless Dev that commits without skipping permissions; Auto mode (not available on that account) |
| Antigravity IDE 2.7.0, macOS | 2026-11-22 | same machine-wide `agy plugin install <path to core>` (`~/.gemini/config/plugins/buddy`); IDE bundles `~/.gemini/bin/agy` | passed without workarounds: spike (`buddy` and `dev` subagents, 5 skills, `buddy.md` ~31.2 KB loaded whole, `PreToolUse` hook exit 2) and full `greeting` change (`buddy init` 1 s, native `dev` subagent 63 s with TDD, step tick and commit, hook blocked bad message, accepted and verified) | passed: validate green (5/5), independent `agy` reviewer clean, slice moved to `delivered`, 31 s | pinning a plugin version; non-macOS hosts |
| Antigravity app 2.34.0, macOS | 2026-11-22 | same machine-wide `agy plugin install <path to core>` (`~/.gemini/config/plugins/buddy`) | passed without workarounds: spike (`buddy` and `dev` subagents, 5 skills, `buddy.md` ~31.2 KB loaded whole, `PreToolUse` hook exit 2) and full `greeting` change (`buddy init` 1 s, native `dev` subagent 76 s with TDD, step tick and commit, hook blocked bad message, accepted and verified) | passed: validate green (5/5), independent `agy` reviewer clean, slice moved to `delivered`, 33 s | pinning a plugin version; non-macOS hosts |
| Antigravity extension for other editors | not run | not run | not run | not run | everything (not tried) |

The panels beside the conversation, tried by hand:

| Tool, surface, version | Date | Install | What was seen | Not run |
| :-- | :-- | :-- | :-- | :-- |
| Claude Code 2.1.330, command line, Windows 11 | 2026-11-23 | `claude plugin install buddy-panel@buddy` from this repository's folder | `/buddy-panel` opens it; what waits, now, next and the hito are shown, with the three buttons | the Spanish words |
| Claude Code 2.1.330, VS Code extension, Windows 11 | 2026-11-23 | same | the same; the Ask button ran past the pane's edge until its label was kept short (`b889d7b`), then fit | the Spanish words |
| Claude Code, desktop app, Windows 11 (version not recorded) | 2026-11-23 | same | the same; the desktop app cuts a long label with an ellipsis | the Spanish words |
| Antigravity App 2.34.0, macOS | 2026-11-23 and 24 | `agy plugin install <path to this repository>/panel/antigravity` | opened from the side panel's Plugins; it learns the project from the conversation, then shows what waits, now, next and the milestone; the owner accepted it on 2026-11-24 | the Antigravity IDE (Antigravity documents side panels for the App only) |

### Which tool builds and which reviews

Dev and the independent reviewer work in the tool you talk to Buddy in: a session started in Antigravity stays in Antigravity, one started in Claude Code stays in Claude Code. The reviewer is a fresh session of that tool, at the strong level where the tool offers it apart. On both Claude Code and Antigravity, Dev builds at the `balanced` level and the reviewer runs at the `strong` level, whatever model you talk to Buddy with. Dev escalates to the `strong` level (on Antigravity, Orchestrator when your plan offers Carbon to review it, else Neon) only when you ask for it on a large change, or when the review has returned the same piece twice; then the reviewer runs at a distinct model level, so the model that built never judges its own work. If you want a second look from the other tool, run it yourself whenever you like; Buddy does not do it for you.

Each environment keeps its own setting in `~/.buddy/environment.json` (never in the project, so it is not committed and does not travel to another machine): the tools Buddy found there and the words of the levels. `buddy tools` shows it. Each role asks for a **level** (economical, balanced or strong), never for a model: the setting holds, per tool, a base word that picks a model among the ones the tool offers today (Claude: `haiku`, `sonnet`, `opus`; Antigravity: `helium` (`low`) for economical, `helium` (`high`) for balanced, and `neon` (`high`) for strong) and, optionally, an effort word (`low`, `medium`, `high`, `xhigh`) set with `buddy tools word <tool> <level> <word> [<effort>]`. Where a tool has no such effort the word is ignored and Buddy says so. When a word matches nothing the tool offers any more (a model retired or renamed), the work does not stop: Buddy takes the nearest model of the same family, else the tool's default, writes the corrected word into the setting and tells you in the next summary. When Antigravity lists a new model family not seen before, `buddy tools` and `buddy digest` show one notice without changing your levels (the digest asks at most once a day). If your Antigravity plan has no Neon, the review runs on Antigravity's default model and the check says so. `buddy tools seen` clears both notes and new-model notices, and `buddy tools reset` forgets the setting.

## 3. Bring the project to life

Say: *"Start a new project here."* Put whatever you already have in `docs/inputs/` first and say so: Buddy reads all of it before he asks anything and tells you how far it already goes, a PRD or a prototype too: its name never makes it ready. A PRD or an HTML prototype mature enough to plan from is read so he does not ask what it already says; with a PRD, he also tells you, before planning, what it lacks to be built well. A PRD or a prototype that still needs work, and other documents (regulations, procedures, a presentation, notes), are not enough: he offers to discover the product with you from the stage they reach, using them as sources. If you have only an idea, he offers discovery from the start: see [Discovery](discovery.md).

**Joining an existing project.** If the folder already holds code, tests or build files and has no `docs/context.md`, Buddy explores the repository first before creating anything: he reads the README, stack, tests, CI and existing docs, summarizes what he found in plain words without asking what the repository already answers, and proposes `buddy init` (with no template) plus any missing `validate` command that runs your existing tests — creating nothing until you agree and leaving existing code, tests and CI untouched. Once you agree, he records in `docs/standards/ORIGIN.md` when the rules arrived (from then on Dev and the independent reviewer hold new code to every `must` rule, treat untouched older code as aspirational and report anything seen in it only as suggested improvements, and require touched older code to comply where cheap or record an ADR), names each library standard that clashes with what the project already does so you decide whether it applies to new code or is set aside as an ADR, drafts `docs/context.md` with every inferred line marked `assumed` for you to confirm or correct, and lists pending work (failing tests, TODOs, open items in the docs) as candidate requests without adding any without your yes.

What Buddy does, and why:

1. **He names the library** he will use, its version and why that one. You can name another one instead.
2. **He asks the library's questions**, one at a time, with the reason for each. The answers go into `docs/context.md` and fill the open values of your standards. The default library asks none of its own yet.
3. **He recommends a profile** with its reason — when you brought a PRD or a prototype mature enough. You choose: `empty`, `dotnet-react`, `cloudflare-own-sign-in` or `cloudflare-better-auth`. When you have only an idea, inputs that still need work, or documents that are neither a PRD nor a prototype, the project is born without a profile first (`buddy init --no-profile`: context, general standards with `design.md` and themes, no template yet), and Buddy recommends the profile at the end of discovery, from what discovery found.
   **He checks your computer** for what that profile needs (the library's prerequisites table): he tells you only what is missing or too old, with its minimum version, and offers to install each with winget on Windows or Homebrew on a Mac, saying that it downloads from the internet and installs outside the project, whether it can be undone and what it costs. He installs a tool only after your yes to it; where there is no package, he says how to install it by hand. Later, on any machine, `npm run prerequisites` in the project repeats the check (and `npm run setup` runs it first).
4. **He asks where the repository will live** only when the profile's base application brings pipelines for both GitHub and Azure DevOps: GitHub, Azure DevOps or neither for now. The project keeps only that host's pipeline, so its checks run on every push. With a pipeline for one host only, he does not ask: the project is born with it and he says so; you can connect its repository later.
5. **He creates the project** (`buddy init`): the standards in `docs/standards/`, the base application renamed for your project, `docs/context.md`, the first decision record, and the first commit. Then he tells you whether the project was born healthy: its build and tests ran once. If it was not, fixing that comes first.
6. **He asks about the business**, briefly (after a discovery, he fills it from the brief you confirmed instead of asking again): why the software exists and the outcome that matters, who uses it, the constraints, and what is costly to get wrong **and what is cheap to get wrong**. This is the risk appetite. It decides how much care each change gets. Confirm the risk lines: nothing is built until you do.
   With it, Buddy proposes the **quality goals** your project's risk justifies, five at most, each with a number or a list (how many people at the same time, how fast a page answers, how long it may be down, how long data is kept, accessibility), starting from the library's defaults: its general goals plus those of your kind of application, which came with the standards (`docs/standards/general/quality-goals.md` and the profile's). You confirm or correct each; they go into their own section of `docs/context.md`, "Quality goals", each citing the id of the library goal it comes from (QG-1, say), and the milestone review lists them as what UAT measures.
   Buddy writes the project's documentation in English and asks nothing about it. Only if you speak to him in another language, or hand over a PRD or a prototype written in one, he asks once in which language to keep it. Your answer becomes a line of `docs/context.md`, so he never asks again: the context is born whole in that language (its header then names each section in that language, `risk_section`, `users_section` and so on, so Buddy and the checks find them; a context with the standard English headings needs none), and so are the changes, criteria and milestones you read. The records of a profile's steps stay in the language their library wrote them in. What the people who use the software read (screens, messages) follows the language, tone and form of address the project already has in its template, its library and its context, never two. When the texts are in a language with several forms of address (Spanish: tú, vos, usted) and the library's template sets none, Buddy asks once which one to use and keeps your answer as a line of the context.
7. **He runs the profile's steps**, if the library has any (a security checklist, say). He drafts each line; you confirm them one by one, then approve the record whole. The default library has no steps yet.

## 4. A first milestone

Tell Buddy what you want, in your words. For example: *"A page that lists my books, and lets me add one."*

1. Buddy proposes a **milestone** (a first version) and its **changes**, each with its criteria and exclusions. Correct anything that is not what you meant. A single small change can also live in the backlog, without a milestone.
2. He asks the **costly questions** once, for the whole milestone, each with options, their cost, his recommendation and a default.
3. He **announces his assumptions** for each change (at most five), each with what changes for you if it is wrong, and says where each criterion's data comes from; a criterion with no source is one of the costly questions. Confirm them or correct them.
4. He reads you the **milestone card**: what he will build, in what order, what still waits for you. Say go. Your go-ahead is recorded; nothing starts before it.

Each time you give your approval or an answer (a go-ahead, an acceptance, a confirmation, a decision, an answer to a question), it is saved in its own commit at once, apart from the work in progress; your go-ahead saves the milestone's whole plan with it.

## 5. Build, check, accept

Now Buddy works on his own. He tells you in one line what he is about to do; write *"stop"* to stop him.

- **Dev builds** each change, slice by slice, ticks each step and commits.
- **The checkpoint** checks each slice. A clean one asks nothing of you. A problem comes to you in plain words: see [Working alone](working-alone.md#when-the-checkpoint-stops-you).
- **Delivered changes wait for you.** Buddy goes on with the next one.

**The look of the screens.** When your library brings colour themes and your project skipped discovery, Buddy shows them and asks which one you want before the first screen is built; say *"you decide"* and he takes the one he proposes. He does not ask when you handed over a prototype or already chose one.

**A project with no remote yet** (no repository in GitHub or Azure DevOps to push to) works as any other. Buddy asks for its address when you accept the first change, and again only before the test environment; say *"later"* and he does not ask in between. Give it at any other time and he connects it; when it is Azure DevOps and your library brings a saved prompt that sets the project up there, he offers it. A project that already has a remote is never asked.

When every change is delivered, Buddy reads you the **milestone review**, like the demonstration of a sprint review: what was promised and delivered, the quality goals UAT will measure (with any you have not confirmed yet), the order to try the changes, and for each one how to try it and what you should see. When the changes cover prototype screens, he first opens each built screen beside its prototype with the browser at hand, looks for evident defects (console errors, text cut or overlapping, overflow on a phone or a wide screen, missing states, broken links), has Dev fix them, and then tells you what he found and fixed and what differs from the prototype. Try each change. Then, for each, tell Buddy *"I accept it"* or what is wrong. He records your acceptance; a change sent back goes to rework.

After your demonstration — or whenever you ask to prepare a handoff to the test environment before a milestone closes — Buddy runs the **QA and security check**: a QA audit on the changes with screens or costly decisions by default (or the whole milestone if you ask), plus the security check (the project's scan, the security record updated for what was added, the QA code review, and any library step in `docs/steps/` triggered before passing to test, naming anything the project lacks). You decide each finding with Buddy: a fix inside its change (rework), a new request, or an accepted known issue recorded under `docs/review/`. He then states plainly whether both conditions hold (you tried it and no open security problems remain) and what is missing, follows any rule your library sets for passing to test, and never deploys or blocks the passage.

When a client (or you) will run **user acceptance testing (UAT)** on the milestone, Buddy next drafts `docs/review/<milestone>/uat-plan.md` for you to confirm: every acceptance criterion, key example and confirmed quality goal grouped by the work the user does (never by internal slice IDs), who tests and in which language, when testing can start, and the default exit criterion (no open blocking or serious defect; lower-severity defects may be accepted as known issues). Once you confirm the plan, he writes one printable, read-only guide page per tester in `docs/review/<milestone>/uat-guide-<tester>.html`, in their own language and words, with realistic invented data (drawn from the project's seed when it has one, else invented in the guide — never real or personal data), concrete steps of what to do, what they should see, and no forms or result-gathering controls on the page.

As testers come back to you, tell Buddy in conversation what they reported for each scenario: he records each outcome (`passed`, `failed`, or `surprised`, with tester name and date) in `docs/review/<milestone>/uat-results.md`. Every failure or surprise is decided with your agreement into a fix inside its change (rework, then retested and recorded again), a new request, or an accepted known issue. When the client approves, tell Buddy their name and the date (Buddy never asks for a signature from the client) and he writes `docs/review/<milestone>/uat-sign-off.md` summarizing who tested, what passed, what failed and was fixed, accepted known issues, and the client's approval all in one place. The milestone's summary to accept (`buddy slice accept-card <milestone>`) shows that sign-off record — or states plainly that client testing is missing if none ran, without blocking acceptance. Measuring the business outcome after release is outside UAT and milestone sign-off.

When you come back after a while, ask *"What is waiting for me?"* Buddy answers from the board and the digest. To watch the work move, ask for the board's page: it opens in your browser and refreshes itself.

Next: [Working alone](working-alone.md).

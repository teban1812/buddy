# Designing a library for Buddy

The agent knows how to program, but it does not know your process. The library defines the process, and Buddy runs it.

This guide is for whoever designs a library for an organisation: a technical lead, an architect, the owner of the standards. You do not need to know Buddy well. It explains each part of a library, what Buddy does with it, and what he refuses. Every example is invented; copy them and change them.

## What a library is

A library is a git repository of folders and plain text files. When a Product Owner creates a project with `buddy init`, Buddy reads the library once and copies what the project needs: the rules to build by, the application to start from, the questions to ask first, the checklists to fill in and the organisation's own prompts. After that the project carries its own copy and never depends on the library again.

One library serves many kinds of project through its **profiles**. A profile is one way of building, such as a web API in Node.js or a data pipeline. The owner chooses one profile per project.

A library adds to Buddy; it does not replace him. What you put in a library costs only your organisation's process, never Buddy. If you want a heavy process, the library can ask for it; Buddy runs it as written.

## What a library cannot change

Some rules protect the Product Owner, and Buddy keeps them whatever a library says:

- **Nothing the owner asks for is lost.** Every request is weighed and followed until it is built, excluded or deferred in the open.
- **The evidence is honest.** Programs and an independent reviewer check the work. Buddy never grades his own work, never hides a failing check and never lowers the severity of a finding.
- **Buddy never accepts or signs for the owner.** Only the owner confirms a line of the business context or of a step's record, and only he approves a step's record. A saved prompt that asks for an independent human reviewer gets that review prepared; Buddy never acts as that reviewer.
- **A change's goal is fixed once it is ready.** Changing it is the owner's decision.
- **Costly matters are asked, cheap ones are announced.** Buddy asks the owner only what is costly to get wrong.
- **Buddy never overwrites what a project already has.** A file that exists is kept.
- **Buddy's own records** (under `docs/buddy/`) change only through his program, and the project's decisions are written as decision records in `docs/decisions/`.

## The layout

```text
library.json                       what the library says about itself
standards/
  general/                         the rules every project follows
    design.md                      its design rules, optional
    quality-goals.md               the quality goals proposed to every project, optional
    definition-of-ready.md         what a change needs before it is made ready, optional
    definition-of-done.md          what a change must meet before it is delivered, optional
  <profile>/                       the rules of one profile
    quality-goals.md               the quality goals proposed for that profile, optional
    prerequisites.md               what a machine needs to build it, optional
    definition-of-ready.md         that profile's own rows of each Definition, optional
    definition-of-done.md
templates/
  <profile>/                       the application a new project starts from
    docs/steps/<step>.decided.md   what this application already decides of a step
questions/
  general.md                       asked before every project
  <profile>.md                     asked once the owner chose that profile
steps/
  <step>/step.md                   a checklist Buddy drafts and the owner confirms
normative/
  index.md                         the documents the standards cite, and their versions
prompts/
  <name>/SKILL.md                  a saved prompt of the organisation
themes/
  <name>.css                       a colour theme the owner may choose
  <sample>.html                    optional sample page showing the library's themes
```

Each profile needs its own standards, its template, or both. Every other part is optional, though a library should always have its `library.json`.

## How Buddy reads a library

**Which library.** The first that is named wins: `buddy init --library <git url or folder>`; the `BUDDY_LIBRARY` variable; the library a user set once with `buddy library --set <git url or folder>`; else Buddy's default library. `buddy library --show` says which one wins and why.

**Which version.** A version is a git tag. Without `--version`, Buddy reads the highest version tag (`v1.2.0` or `1.2.0`; a pre-release such as `v2.0.0-rc.1` only when there is nothing else). A library without version tags is read at its default branch. A local folder is read at its last commit.

**Only what is committed.** Buddy fetches the library into a temporary folder at that version. Files you have not committed never reach a project. A folder that is not in git is copied as it is, without `node_modules`, `bin`, `obj`, `dist` and `.git`.

**Three moments, and a fourth.** Buddy reads the library at three moments before the project is born:

| Command | What Buddy reads |
| :-- | :-- |
| `buddy init --list-profiles` | `library.json` and the general questions |
| `buddy init --questions --profile <profile>` | that profile's questions, steps (with its template's prefill), normative documents, saved prompts and prerequisites |
| `buddy init` | all of it, and then he copies it into the project |

After birth he reads only the version the project pinned and newer ones, for what the project follows (see "Publishing a new version" below).

**Refusals stop everything.** Buddy checks every part before he writes anything. If one part is malformed he stops, says which file and why, and the project folder is left as it was. Fix the library, commit, and run the command again.

**A project is born once.** A project that already has `docs/standards/` is not given a library again: Buddy reads nothing and copies nothing.

## The front matter

Several files start with a front matter: a block between two `---` lines at the very top. Buddy reads a restricted form of YAML there:

- two spaces of indentation, one value per line;
- a list either on one line (`[English, Spanish]`) or one item per line (`- English`);
- no tabs, no multi-line text, no comments at the end of a line;
- a value that starts with a quote is read as a quoted string, so close the quote at the end of the value;
- a number is read as a number, so `2.0` becomes `2`: write `"2.0"` when the exact text matters, such as a version.

The text after the front matter is for people, unless this guide says otherwise.

## library.json

**What it is.** What the library says about itself: its name, the contract it follows and its profiles.

**Where it lives.** At the root of the library.

**Format.** A JSON object:
- `name`: one line; Buddy names the library with it.
- `contract`: a whole number, the version of the agreement between Buddy and the library. Contract 1 covers `library.json`, the standards and the templates. Contract 2 adds the questions, the steps, the normative documents, the saved prompts and the themes. A library that uses any of those declares `2`. Without `contract`, the library follows contract 1.
- `default_profile`: the profile used when the owner names none. Without it, Buddy uses `dotnet-react`.
- `profiles`: an object; each key is a profile's name and its value is the one line the owner reads when choosing. `general` is never a profile.
- `renamed_profiles` (optional): an object mapping each old profile name to its new name (`{ "<old>": "<new>" }`). Renaming a profile leaves no alias: asking for the old name refuses, says it was renamed and gives the new name.
- `reports` (optional): where a report about the library goes when somebody says one of its parts got in the way. A GitHub repository (`https://github.com/<owner>/<repository>`) opens a new issue filled in; an Azure DevOps link ending in `/_workitems/create/<type>` (for example `https://dev.azure.com/<organisation>/<project>/_workitems/create/Task`) opens a new work item of that type filled in, assigned to nobody unless your link says so; any other `https` link is opened as it is; anything else is a contact (an email, a name), and Buddy says to send the report's file to it. No `http` or other kinds of link. Buddy never sends anything himself: the person reviews and sends.

### Naming profiles

A profile's name must state its distinguishing choice (its sign-in, say, as in `cloudflare-own-sign-in`) or carry an ID, so two profiles on the same platform can always be told apart. When a profile is renamed, remove the old name from `profiles` and record the change in `renamed_profiles` instead of keeping an alias.

**When Buddy reads it.** At all three moments, first of all. `reports` is also read at `buddy feedback --about library`, from the library as it is then (its default branch, or its folder), so a project born from an older version gets it too.

**What he copies into the project.** Nothing. He names the library, its version and the chosen profile in `docs/standards/ORIGIN.md` and in the project's first decision record, which lists every profile as the options considered.

**What he refuses.** A contract he does not understand: "the library <name> follows contract 3; this Buddy understands up to contract 2: install a newer Buddy". A file that is not valid JSON, or not an object. A `contract` that is not a whole number from 1. A `default_profile` that is not a profile's name. A file with no `profiles` object. (A `reports` that is not an `https` link or a contact refuses nothing: the library has no destination, and `buddy feedback` says why.) A `renamed_profiles` that is not an object mapping non-empty strings to non-empty strings. Asking for a profile listed in `renamed_profiles`: Buddy refuses without an alias, says it was renamed and gives the new name. At birth, a profile that has neither `standards/<profile>/` nor `templates/<profile>/`: "the library <name> has no profile "<profile>"".

A library without `library.json` still works: its profiles are the folders under `standards/` and `templates/`, without descriptions, and it follows contract 1. Write one anyway; the owner chooses better with a line for each profile.

**Example.**

<!-- file: library.json -->
```json
{
  "name": "Acme engineering library",
  "contract": 2,
  "default_profile": "node-api",
  "profiles": {
    "node-api": "A Node.js web API with its tests, for services other teams call"
  }
}
```

## The standards and their open values

**What they are.** The rules a project is built by. Dev, the agent that builds, works inside them, and the independent reviewer checks the work against them.

**Where they live.** `standards/general/` holds the rules every profile receives; the name `general` is fixed. `standards/<profile>/` holds one profile's own rules. Either may be missing; a profile without its own standards needs a template.

**Format.** Markdown files, in any subfolders. Buddy's agents read the whole text. A rule works best in a rules table (`| Id | Zone | Rule | Checked by | Prevents |`) that states its zone (`must` is fixed unless the library's departure clause lets someone depart from it, see "Departing from a rule" under the Definitions; `prefer` is the default, `free` is the builder's choice), how it is checked (a program first, then the reviewer) and the problem it prevents. An optional `Applies when` column, after `Rule`, says when a rule applies, from a list Buddy fixes (a library cannot add its own): `always` (the same as no column), `paths: <glob>, <glob>` (the change touches a file that matches, such as `paths: functions/**`), `kind: feat, fix` (the change's kind), `screens` (it covers a prototype's screens or touches a page, a component or a stylesheet) and `migrations` (it touches a migration or an `.sql` file); several, separated by `;`, apply when any holds, and a word Buddy does not know is warned of and applies always. Buddy hands Dev the `must` rules that apply to what a change touches, picks them again at the check from the files it really touched, and the independent reviewer answers for each one it checks: met, not met, or does not apply and why. `Checked by` routes each rule: a rule that names only a `program` is not asked of the reviewer, one that names the `reviewer` (or nobody) is, and one that names only the `owner` is listed for the Product Owner on the summary he accepts. Two phrases in `Checked by` matter when a new `must` rule arrives in a later version of the library: `program` (such as `program: Semgrep (.semgrep/)`) tells Buddy to write a baseline of existing findings so only new code fails the scan, and `fixes what exists` tells Buddy to propose a change to bring older code in line, for the owner to rank. The `lifecycle` line of the front matter says who owns the file after birth: `evergreen`, the library (the project follows its newer versions when its owner decides to move); `birth`, the project. A file without one follows its folder: `standards/general/` is evergreen, `standards/<profile>/` is born with the project.

**Writing a rule that holds.** What the audits of real projects showed (a real project's QA and usability audits, and the review of an organisation's library and the default library's rules that followed, 2026-11-30):
- **A rule states the outcome the person gets, not the technique.** "After a change of page, focus moves to `main`" broke links to a section of the page. "Focus lands on what the address names" does not.
- **A `must` names its exceptions, or says it has none.** A must followed to the letter where its norm allows exceptions causes defects. Examples: compact tables inflated to a 24 px target, wide tables squeezed instead of scrolling in their own region.
- **One row holds one rule a reviewer can pass or fail.** Four rules in one row leave nobody able to say which part failed. A norm's criterion carries its level (WCAG 2.3.3 is AAA).
- **A rule whose only source is one project's style choice enters as `prefer`,** or in the theme, until a second project confirms it. A rule backed by a norm, or by a defect a project paid for, may enter as `must`.
- **Ids are unique within the library and its profiles.** Another library may use the same ids, since each organisation writes its own, so a citation names the library or the file with the id.

**Open values.** A rule can leave a value to each project by writing `{{name}}` (letters, digits and `_`). A question fills it: the question that `fills` that name writes its answer in place of `{{name}}` in the project's copy. A value left unanswered stays as `{{name}}`, and Buddy tells the owner it is still to be defined. `{{name}}` is reserved for open values: Buddy replaces it in every text file of the project's `docs/standards/`.

**When Buddy reads them.** At birth, and the evergreen ones again when the library publishes a newer version.

**What he copies into the project.** `standards/general/` to `docs/standards/general/` and `standards/<profile>/` to `docs/standards/<profile>/`, then fills the open values. He writes `docs/standards/ORIGIN.md`: the library, profile, version and commit they came from. From then on the files born with the project are its own; the evergreen ones follow the library when the project moves to a newer version.

**What he refuses.** Nothing in the files themselves. A missing folder is not an error; `ORIGIN.md` says which ones were missing.

**Example.**

<!-- file: standards/general/documentation.md -->
```markdown
---
lifecycle: evergreen
---
# Documentation

- `must` The project's documentation is written in {{doc_language}}. Checked by: the reviewer. Prevents: documents half the team cannot read.
```

<!-- file: standards/node-api/code.md -->
```markdown
---
lifecycle: birth
---
# Code

- `must` Every endpoint has a test that calls it. Checked by: npm run validate. Prevents: an endpoint that breaks without anyone noticing.
- `prefer` One module per endpoint. Checked by: the reviewer. Prevents: files nobody can review in one sitting.
```

## The templates

**What they are.** The base application a new project starts from: a working skeleton with its build, its tests and its pipeline.

**Where they live.** `templates/<profile>/`, one per profile. A profile may have none; then the project gets standards only.

**Format.** Any files. Buddy treats a few of them specially:
- **Placeholders.** `BuddyApp` (PascalCase, a valid C# name) and `buddy-app` (kebab-case) are replaced by the project's name, taken from its folder: a folder `acme-orders` gives `AcmeOrders` and `acme-orders`. They are replaced in file and folder names and in the contents of every text file.
- **Pipelines.** `.github/workflows/` for GitHub Actions and `azure-pipelines.yml` at the root for Azure Pipelines; a scheduled pipeline (a weekly security scan) may sit beside them, in `.github/workflows/` or as `azure-pipelines-weekly.yml`, and belongs to its host like the other. With pipelines for both hosts, the owner says where the repository will live (`--host github`, `azure` or `none`), and the project keeps only that host's pipeline. With one for one host only, the project is born with it and nothing is asked (`--host none` leaves it out), so a project born without a remote is ready to be connected later: its checks must pass with no remote, and also without the pipeline file.
- **Scripts (the four verification levels).** A template's `package.json` declares how the project is checked at each level:
  1. **Pre-commit** (`gitleaks` in `.githooks/` or the project's pre-commit hook): blocks secrets before they enter git.
  2. **Fast (`validate`)**: runs at birth, at each checkpoint, and backs change acceptance (`buddy move <change> accepted --by owner`). A `validate.sh` at the root also counts as the fast validate command.
  3. **Full (`validate:full`, optional)**: the whole test suite (including slow integration tests). Runs via `buddy suite` and is required to close a milestone (`buddy move <milestone> accepted --by owner`) and to publish; Buddy refuses either without a green full run on the current code (valid while the code and the tools stay the same). When `validate:full` is absent, `buddy suite` and milestone acceptance fall back to `validate`.
  4. **Deep (`validate:deep`, optional)**: heavy checks run on demand via `buddy suite --deep` (end-to-end, mutation, load or security suites); Buddy refuses cleanly when `validate:deep` is not declared.
  **Parts (`buddy.parts`, optional).** A template whose tests take long declares which folders each part of `validate` answers for, beside its scripts:
    ```json
    "buddy": { "parts": { "screens": { "files": ["web/"], "run": "validate:screens" }, "api": { "files": ["src/", "tests/"], "run": "validate:api" } }, "shared": ["web/contracts/"] }
    ```
    A name ending in `/` is a folder, anything else one file. List in `shared` whatever more than one part tests (a contract, a common module): a change there runs every part, as does a file of no part and the root `package.json`. All the parts' scripts together must do what `validate` does; `validate` stays, and is what closes a milestone when there is no `validate:full`. At each check and `buddy suite --quick`, Buddy runs only the parts with no pass on their present code. A failure in a part not run can only show when everything runs, so a part must not depend on files outside its folders and `shared`.
  **Documents the tests read (`buddy.testedDocs`, optional).** Nothing under `docs/` and no `.md` counts as code, so changing one repeats no test. A project whose tests read some of them (an official template, a theme, a document a test checks) lists them, with parts or without: `"buddy": { "testedDocs": ["docs/inputs/template.xlsx", "docs/design/themes/"] }`. A change in one runs all the tests, every part included. In `parts` or `shared` a document does not count, and the result says so, as it does of a file listed that does not exist; nobody warns of a document that a test reads and is not listed. Buddy's own records (`docs/buddy/`) never count.
  **Repeating a red run (`validate:failed`, optional).** When `validate` is red, Buddy runs it once more. A template with this script has only the failed tests repeated: it gets their names in the environment variable `BUDDY_FAILED_TESTS` (a JSON array of strings), must fail when it finds none of them (a run of nothing is never a pass) and must also run whatever `validate` runs after the tests. In a project with parts, `BUDDY_FAILED_PART` names the part they are of (empty without parts): then it runs only what that part's own script runs after the tests, since the other parts keep their own result. Buddy uses it only when he could read every name (`node --test`, `dotnet test`, xUnit v3's own runner (`dotnet run`) and vitest output, with the runner's count of failures; a vitest test comes as `file > group > name`); without it, everything is repeated and the result says so.
  `setup` (optional) runs once when the project is born; `scan` (optional) runs the project's own scanning rules once per change.

  **Opening the application (`start`, `seed`, optional).** Buddy knows nothing of how the application is built: whatever it needs to run is a script of the template. At each delivered change he opens a test copy for the owner, in a folder beside the project, with these scripts, in this order: `setup` (else `npm install` when `package.json` declares dependencies), `seed` (the sample data) and `start`. `start` must open the whole application, stay running while it is open, end with an error when it cannot, and print the address of its screens (`http://localhost:<port>`): Buddy gives the owner an address only once it answers. He asks for a free port in `PORT`, and in each `<NAME>_PORT` that the script's line in `package.json` names; a template that uses them lets the test copy and development run at once, one that keeps its ports allows only one of the two at a time. When the copy is off he opens it again with `start` alone, so `start` must neither load nor clear data. Without `start` there is no test copy (`dev:pages`, with `db:migrate:local` and `db:seed:local`, is read too, for the default library's Cloudflare templates).
- **`CLAUDE.md`** (optional): kept, with Buddy's own block put first.
- **`docs/decisions/`** (optional): decision records the application already took. They are copied like any file, so the project is born with them. They use the format of `buddy decide` (an id such as `D-2026-01-15-a1b2` and a MADR 4 body); the simplest way to write one is with `buddy decide` in a scratch project.
- **`docs/steps/<step>.decided.md`**: the prefill of a step, described with the steps below.
- **No `README.md`.** Each project writes its own README at birth, from its context (Buddy does it): a README copied from the template describes the base, not the project, and goes stale against what the project decides. What the base application provides at birth and how to run it go in `docs/base-application.md`, written as what the base guarantees and the patterns it offers, never as decisions that are each project's (who its users are, what each user may see).
- **No example features** a project would have to remove. When the base needs an example as the pattern every feature follows, keep it without a screen and where no project has to delete it (its tests and a migration with it).

**When Buddy reads them.** At birth. He lists the template's files before writing anything.

**What he copies into the project.** Every file of `templates/<profile>/`, renamed, into the project's root, without the library's history and without the other hosts' pipelines. He never overwrites a file the folder already has, except that a `.gitignore` already there (the first init writes one with `.buddy/`) receives the template's lines it lacks, at its end: every line it had stays, in its order, and none is written twice. He does not copy the template into a folder that already holds a project (any file or folder at its top other than `docs`, `.git`, `.claude`, `.gitignore`, `.gitattributes`, `.editorconfig`, a README or a LICENSE), nor with `--no-template`. Then he runs `setup` and `validate` once and tells the owner whether the project was born healthy. He also writes the project's first decision record, in `docs/decisions/`: which library, version and profile it was born from.

**What he refuses.** A template that brings pipelines for both hosts when the owner has not said where the repository lives: "the base application brings pipelines for more than one host that run the project's checks on every push, and it needs to know where the repository will live: run init again with --host github (GitHub Actions), --host azure (Azure Pipelines) or --host none (no pipeline). Nothing was written". A project folder whose name has no letters or digits, or would make a name that starts with a digit.

**Example.**

<!-- file: templates/node-api/package.json -->
```json
{
  "name": "buddy-app",
  "private": true,
  "type": "module",
  "scripts": {
    "validate": "node --test",
    "validate:full": "node --test"
  }
}
```

<!-- file: templates/node-api/src/buddy-app.mjs -->
```js
// The entry point of BuddyApp. Logs go to standard output only; nothing is kept on disk.
import http from 'node:http';

export const server = http.createServer((req, res) => res.end('BuddyApp is up'));
```

<!-- file: templates/node-api/.github/workflows/validate.yml -->
```yaml
name: validate
on: push
jobs:
  validate:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - run: npm run validate
```

## The questions

**What they are.** What Buddy asks the owner before the project is born, because a standard or a decision needs the answer.

**Where they live.** `questions/general.md` is asked before every project, whatever its profile. `questions/<profile>.md` is asked once the owner has chosen that profile. Both are optional.

**Format.** A front matter with a `questions` list. Each question has:
- `id`: the key of its answer, such as `Q-LANG`. Keep it unique in the library.
- `text`: the question as the owner hears it. Write it in the Product Owner's language: describe a situation the owner knows (who uses the app and from where, who gives or removes access, what happens if data is lost) and offer the choices; leave the technical consequence and the clause to `why`.
- `why`: why it is asked, stating the technical consequence and citing the clause of a standard or the decision that needs the answer.
- `choices` (optional): the answers to offer. The owner may still answer otherwise.
- `section`: where the answer goes in the project's business context: `Purpose and outcomes`, `Users`, `Constraints`, `Risk appetite` or `Unknowns`. Always one of these English names, whatever language the project's documentation is kept in: Buddy finds the section by the heading the context's header names for it (`users_section: Usuarios`, `risk_section: ...`, `purpose_section`, `constraints_section`, `unknowns_section`), or by this English name when the header names none.
- `fills` (optional): the name of the open value the answer fills in the standards.

The questions do not choose the profile. Buddy recommends one from the answers and each profile's line in `library.json`, and the owner chooses.

**When Buddy reads them.** `--list-profiles` shows the general questions; `--questions --profile <profile>` shows that profile's. Buddy asks them one at a time, in the owner's terms, and writes the answers to a file: `{ "<question id>": "<answer>" }`. `buddy init --answers <file>` reads it.

**What he copies into the project.** Not the questions: their answers. Each answer becomes a line of `docs/context.md` in its question's section, with the question and its `why`, as the owner's own words. An answer to a question that `fills` an open value replaces it in the standards.

**The language.** A library brings its questions in one language, and `buddy init` writes the context in English. When the owner keeps the project's documentation in another language, Buddy rewrites the new context whole in it right after init: the headings, and each question with its answer, worded as he asked it and as the owner answered. He asks the owner for that language only when there is a sign of one other than English (the owner speaks it, or the PRD or the prototype is written in it); a question of the library that asks the documentation language, like `Q-LANG` below, counts as that question, and he does not ask twice. The records of a profile's steps keep the language the library wrote them in.

**What he refuses.** A file without a front matter or a `questions` list: "the library's questions/<name>.md must start with a front matter that lists its questions". A question without `id`, `text`, `why` or `section`: "question 1 of the library's questions/<name>.md has no "why"". A section that is not one of the five: "question Q-LANG of the library's questions/general.md sends its answer to "Elsewhere"; the sections of the context are: ...". `choices` that are not a list. A `fills` that is not a name. At birth, an answer to a question the library does not ask: "the answers name a question the library does not ask: Q-OTHER".

**Example.**

<!-- file: questions/general.md -->
```markdown
---
questions:
  - id: Q-LANG
    text: In which language is the project's documentation written?
    why: "standards/general/documentation.md: the documentation is written in the project's language"
    choices: [English, Spanish]
    section: Constraints
    fills: doc_language
---
# Questions asked before every project
```

<!-- file: questions/node-api.md -->
```markdown
---
questions:
  - id: Q-PUBLIC
    text: Will people outside the company call this service?
    why: SCS v2.0 clause 4.2 asks more of a service the internet reaches
    choices: [yes, no]
    section: Risk appetite
---
# Questions for a Node.js web API
```

And the answers file Buddy writes after asking them:

<!-- answers -->
```json
{ "Q-LANG": "English", "Q-PUBLIC": "no" }
```

## The steps and each template's prefill

**What they are.** A step is a document Buddy drafts once per project, after reading the requirements, and the owner confirms line by line and then approves as a whole before development starts: a privacy review, a security design checklist. A template's prefill says which lines of a step its base application already decides, so nobody is asked them.

**Where they live.** A step lives in `steps/<step>/step.md`, and one step serves every profile it names. Other files in its folder (a checklist, an explanation) travel with it. A folder without `step.md` is not a step. The prefill lives in the template: `templates/<profile>/docs/steps/<step>.decided.md`. Both are optional.

**Format of a step.** A front matter with:
- `id`: the name of the step's folder.
- `profiles`: every profile it applies to, including one without a template.
- `record`: where the step's record goes in the project, a path inside it ending in `.md`.
- `triggers` (optional): what a later change may bring that asks to update the record, each with its `text` and its `clause`.
- `items`: the record's lines, each with its `id` (unique in the step), its `text` and its `clause`.

**Format of a prefill.** A front matter with `decided`: a list of the items this template decides, each with its `id` (an item of the step) and its `file` (the template's file that decides it, written with the placeholders). An item a template decides only in part becomes two items in the step: the part it decides, named in the prefill, and the part the project answers.

**When Buddy reads them.** `--questions --profile <profile>` lists the profile's steps and how many items its template decides. At birth he reads them again before writing anything. After birth, while refining each later change, he checks it against the triggers.

**What he copies into the project.** Each step of the profile to `docs/steps/<step>/`, and its record at the step's `record` path. In the record, an item the prefill decides, whose file the project was born with, is written as decided with that file and never asked. Every other item is left for Buddy to draft from the requirements once the first milestone's plan says what will be built (not at birth), each with his reason, and for the owner to confirm or correct. A record kept in the project's repository is approved by the Product Owner, and only by him, before development: Buddy shows him every line, the decided ones with the file that decides them, and records his approval in the record (who and when) with `buddy context approve <record> --by owner`. Until every line is decided or confirmed and the record is approved as it is now, no change moves to building; any later edit of the record, such as an update a trigger asks for, needs his approval again. The prefill itself is a file of the template, so it is copied and renamed with it. A profile without a template, a project born with `--no-template` or in a folder that holds a project, and a template without a prefill have every item to draft.

**What he refuses.** A step without a front matter. An `id` that is not its folder's name: "the library's steps/<step>/step.md has the id "x"; a step's id is the name of its folder, <step>". No `profiles`. A `record` outside the project or not ending in `.md`. No `items`, or an item or trigger without one of its fields. An item listed twice. An item with `decided_by`, which belongs in the template's prefill. In a prefill: no `decided` list, an entry without its `id` or `file`, an item the step does not have, or a file the template does not have: "the library's templates/node-api/docs/steps/privacy-review.decided.md says the item PRV-01 is decided by src/missing.mjs, which templates/node-api/ does not have".

**Example.**

<!-- file: steps/privacy-review/step.md -->
```markdown
---
id: privacy-review
profiles: [node-api]
record: docs/privacy/privacy-review.md
triggers:
  - text: a new kind of personal data
    clause: PRIV 2026 part 2
items:
  - id: PRV-01
    text: Where the service writes its logs, and how long they are kept
    clause: PRIV 2026 part 3
  - id: PRV-02
    text: Which personal data the service stores, and why
    clause: PRIV 2026 part 2
---
# Privacy review

Drafted after the requirements are read; the owner confirms each line.
```

<!-- file: templates/node-api/docs/steps/privacy-review.decided.md -->
```markdown
---
decided:
  - id: PRV-01
    file: src/buddy-app.mjs
---
What the node-api template decides of the privacy review.
```

## The normative documents

**What they are.** The documents your standards and steps cite (a secure coding standard, a privacy guideline), so Buddy, Dev and the reviewer know which document and version each citation means.

**Where they live.** `normative/index.md`. Optional.

**Format.** A front matter with a `documents` list. Each document has:
- `id`: what a citation names, unique in the index (`SCS` in "SCS v2.0 clause 4.2").
- `title`: the document's name.
- `version`: the version the standards and steps cite.
- `link`: where it is read: a URL (it may be a private page), or the path of a file in the library from its root.

The text after the front matter is for people: where the documents live, what each version changed. When a document's version changes, change it here and review every standard and step that cites the old one.

**When Buddy reads it.** `--questions --profile <profile>` lists the documents with their versions and links. At birth he reads it before writing anything.

**What he copies into the project.** Only the index, to `docs/standards/normative.md`. Never a document, and nothing else of `normative/`: a confidential document stays in the organisation's own document store. The agents resolve each citation through the index, never fetch a link, and work from the clauses as cited; when a decision needs the document itself, they say so.

**What he refuses.** No front matter or an empty `documents` list: "the library's normative/index.md must start with a front matter that lists its documents". A document without one of its fields. An `id` listed twice. A `link` that is neither a URL nor a file of the library: "document PRIV of the library's normative/index.md links to "normative/missing.md", which is neither a URL nor a file of the library".

**Example.**

<!-- file: normative/index.md -->
```markdown
---
documents:
  - id: SCS
    title: Secure Coding Standard
    version: v2.0
    link: https://intranet.example.com/standards/scs-v2.0.pdf
  - id: PRIV
    title: Privacy guideline
    version: "2026"
    link: normative/privacy-guideline.md
---
# Normative documents

The Secure Coding Standard lives on the intranet; the privacy guideline is kept here.
```

<!-- file: normative/privacy-guideline.md -->
```markdown
# Privacy guideline 2026

Part 2: personal data is stored only when a feature needs it. Part 3: logs keep no personal data.
```

## The saved prompts

**What they are.** The organisation's own prompts, for moments that are not one of Buddy's steps: a review before publishing to a test environment, the package an independent reviewer reads before a release.

**Where they live.** `prompts/<name>/SKILL.md`, one folder per prompt; it is a Claude Code skill. Other files in its folder travel with it. A folder without `SKILL.md` is not one. Optional.

**Format.** A front matter with:
- `name`: the name of its folder.
- `description`: what it does and when it is used, in one line. Buddy offers the prompt at that moment.
- `profiles`: every profile it applies to.

The text after the front matter is the prompt itself.

**When Buddy reads them.** `--questions --profile <profile>` lists the profile's prompts with their descriptions. At birth he reads them before writing anything. After birth no program detects the moment: Buddy offers the prompt to the owner when the work reaches what its description names, and runs it when the owner agrees.

**What he copies into the project.** Each prompt of the profile, folder and all, to `.agents/skills/<name>/`, and a thin `SKILL.md` with the same front matter to `.claude/skills/<name>/` for Claude Code. One that is already there is kept.

**What he refuses.** No front matter. A `name` that is not its folder's name: "the library's prompts/<name>/SKILL.md has the name "x"; a saved prompt's name is the name of its folder, <name>". No `description`. No `profiles`.

**Example.**

<!-- file: prompts/release-review/SKILL.md -->
```markdown
---
name: release-review
description: "Prepares the package an independent reviewer reads before a release. Use it before a release to production."
profiles: [node-api]
---
# Release review

List the changes delivered since the last release, each with its acceptance criteria and the evidence of its checks. Do not judge them: the reviewer does.
```

## The themes and the design rules

**What they are.** What the screens of a project must look like. The **design rules** say how a screen must behave and read (contrast, keyboard, forms, target size, states); the **themes** are the looks (colours and, when a theme brings them, its finish) the owner chooses from. Both are read by discovery when the wireframes and the prototype are drawn, by Dev when he builds, by the reviewer and by the usability audit.

**Design rules: where they live.** A `design.md` file among the standards: `standards/general/design.md` for every project, and `standards/<profile>/design.md` for one profile. It has no format of its own: it is a standards file like any other, with its front matter and its table of rules, each with its zone, its check and the problem it prevents. Optional.

**Themes: where they live.** `themes/<name>.css`, one file per theme, at the top of the library, for every profile. A library may optionally include its own sample HTML page under `themes/` (copied alongside the CSS files to `docs/design/themes/`); when it does not, discovery generates one with `buddy verify theme --sample`. Optional (contract 2).

**Format of a theme.** shadcn/ui's CSS variables: `:root { ... }` for light and `.dark { ... }` for dark (`--background`, `--foreground`, `--primary`, `--radius`, `--sidebar-*` — which colour the navigation whether it is a left sidebar or a top bar — and the rest the template uses), with the theme's name and a one-line description in a comment at the top. Write the description for the owner: what it looks like, not how it is made. A theme's traits that are not colours (such as pill buttons, dark navigation, table header styling or a decorative stripe) that a screen must follow go in the library's `design.md`, one row per theme. How they look can also travel in the theme itself, as its own finish in variables of the same blocks, which the sample page `buddy verify theme --sample` reads, each with a plain fallback, so a theme that sets none looks plain: `--font-sans`, `--font-heading`, `--text-size`, `--heading-size`, `--subheading-size`, `--heading-weight`, `--heading-tracking`; `--radius`, `--card-radius`, `--control-radius`, `--control-height`, `--control-padding`, `--item-radius`, `--tab-radius`, `--mark-radius`, `--dot-radius`, `--dialog-radius`; `--page-background`, `--header-background`, `--header-backdrop`, `--header-border`, `--header-shadow`, `--nav-background`, `--card-background`, `--card-border`, `--card-shadow`, `--dialog-shadow`; `--button-background`, `--button-hover-background`, `--button-shadow`, `--button-weight`, `--primary-background`, `--primary-shadow`, `--field-background`, `--field-shadow`, `--control-transition`; `--current-background`, `--current-foreground`, `--current-icon`, `--current-shadow`, `--current-weight`, `--group-case`, `--group-tracking`; `--tabs-background`, `--tab-selected-background`, `--tab-selected-foreground`, `--tab-selected-shadow`; `--th-case`, `--th-tracking`, `--th-divider`, `--row-stripe`, `--row-hover`, `--selected-background`, `--selected-foreground`, `--selected-shadow`, `--selected-dot`, `--chip-background`, `--chip-padding`; `--focus-outline`, `--focus-offset`. What a template does not read it does not show. `buddy verify theme` measures the colour variables only: look at the sample for the contrast of text over a gradient. A theme may embed its fonts (for example as `@font-face` data URIs) when their licence allows it, and never fetches them from the network; it stays one file. Measure each theme with `buddy verify theme themes/<name>.css` before publishing it to check WCAG AA contrast in light and dark.

**What Buddy does with them.** At birth he copies the themes (and any optional sample HTML page in `themes/`) to `docs/design/themes/` (one already there is kept) and names the CSS themes in `docs/standards/ORIGIN.md`; the design rules arrive with the standards. During discovery, or on any other path before the first screen is built (unless a prototype was handed over), he shows the themes to the owner via the library's sample page or `buddy verify theme --sample`; an owner who brings a visual proposal of their own gets it turned into a theme of the same format, measured with `buddy verify theme`, and kept in the same folder. A template that wants the chosen theme to reach its screens reads it from one file of its own (the default library's `dotnet-react` uses `web/src/theme.css`), which Buddy replaces with the chosen theme. A library with neither: discovery drafts a short brand brief with the owner instead.

**What he refuses.** Nothing: a theme is copied as it is; `.css` files are themes and `.html` files in `themes/` travel alongside them as sample pages. A library that brings themes declares contract `2`.

**Example.**

<!-- file: themes/harbour.css -->
```css
/* Harbour: navy and white, calm and formal, for internal screens. */
:root { --background: oklch(1 0 0); --foreground: oklch(0.2 0.03 250); --primary: oklch(0.35 0.1 250); --primary-foreground: oklch(0.98 0 0); --radius: 0.5rem; }
.dark { --background: oklch(0.18 0.03 250); --foreground: oklch(0.96 0 0); --primary: oklch(0.7 0.1 250); --primary-foreground: oklch(0.15 0 0); }
```

<!-- file: standards/general/design.md (one rule) -->
```markdown
| Id | Zone | Rule | Checked by | Prevents |
| :-- | :-- | :-- | :-- | :-- |
| DSN-1 | must | Contrast: text has at least 4.5:1 against its background, in light and in dark mode (WCAG 1.4.3). | reviewer, on the screen | text people cannot read |
```

## The quality goals

**What they are.** What the software must reach for the business, each with a number or a list UAT can measure: how many people at the same time, how fast a page answers, how long it may be down, how long data is kept, accessibility. A library proposes defaults so that a project does not start from nothing; they are **proposals, not rules**. During discovery or the reading of a PRD, Buddy proposes those the project's risk justifies, **five at most**, adjusted to what the owner or the PRD says, and the owner confirms or corrects each.

**Where they live.** A `quality-goals.md` file among the standards: `standards/general/quality-goals.md` for every project, and `standards/<profile>/quality-goals.md` for one profile. The goals of the chosen profile **add to the general ones**; give a profile's goals ids of their own (such as `QG-API-1`) so a project's line says which one it comes from. Optional.

**Format.** A standards file like any other, with its front matter (`lifecycle: evergreen` when the library keeps them up to date) and a table in the rules' format: an `Id`, the `Zone` (always `proposal`: Buddy proposes it, the project confirms it, it never binds as a `must` does), the `Goal`, its `Target` (a number or a list; a goal with neither is not a goal) and how it is `Measured by`. Buddy's program does not read the table; Buddy reads it as he reads the rules.

**When Buddy reads them.** In the project, after birth: in discovery and when he reads a PRD, from `docs/standards/general/quality-goals.md` and `docs/standards/<profile>/quality-goals.md`.

**What he copies into the project.** The files themselves, with the standards. Each goal the owner confirms or corrects becomes a line of the "Quality goals" section of `docs/context.md`, citing the id it comes from (`People using it at the same time: up to 100 (QG-API-1)`), assumed until confirmed; the milestone review reads that section as what UAT measures. Measuring them is UAT's and the project's checks', never Buddy's.

**What he refuses.** Nothing: the file is copied as it is, like any standards file.

**Example.**

<!-- file: standards/general/quality-goals.md -->
```markdown
---
lifecycle: evergreen
---
# Quality goals

| Id | Zone | Goal | Target | Measured by |
| :-- | :-- | :-- | :-- | :-- |
| QG-1 | proposal | How long its data is kept | 5 years, then deleted or archived | UAT, against the oldest records |
```

<!-- file: standards/node-api/quality-goals.md -->
```markdown
---
lifecycle: evergreen
---
# Quality goals: Node.js web API

| Id | Zone | Goal | Target | Measured by |
| :-- | :-- | :-- | :-- | :-- |
| QG-API-1 | proposal | Calls answered at the same time | up to 100 | a load test before UAT |
| QG-API-2 | proposal | Time to answer a call | 95 % in under 500 ms | the same load test |
```

## The prerequisites

**What they are.** What a machine needs to build, run and test a project of a profile: the SDKs, the runtime and the command-line tools its template's setup, validate and scans call. Not what Buddy himself needs (Claude Code or Antigravity, Node.js and git): without those he cannot start. Buddy checks them when the owner chooses the profile, before the project is born, because only then is it known what the project will need.

**Where they live.** `standards/<profile>/prerequisites.md`, one per profile. Optional: a profile without one has nothing checked.

**Format.** A standards file with its front matter (`lifecycle: birth`: the project's own once born, updated when it moves to another version of a tool) and one table in the rules' format, written so a program can read it: a `Tool`; `How to check it`, one command that prints the version; `Minimum version`, a plain number (`24`, `10`, `8.21`); `Windows (winget id)`, the id `winget install --id <id> -e` takes; `Mac (Homebrew)`, `formula <name>` or `cask <name>`; and what it is `Needed for`, so Buddy can say what will not work without it. Check each winget id and Homebrew name against their official listings. A cell that starts with `none` says there is no package on that system and how to install it by hand.

**When Buddy reads them.** Before the project is born: `buddy init --questions --profile <profile>` prints the profile's prerequisites table with its questions. Buddy runs each check, tells the owner in plain words what is missing or too old, and offers each install one at a time, saying the command, that it downloads from the internet and installs outside the project, whether it can be undone and its cost; he runs it only after the owner's yes. Buddy's program never runs a check or an install.

**What he copies into the project.** The file itself, with the profile's standards. A template may bring a script that reads that copy and checks the machine again, on any machine and at setup: the default library's templates bring `scripts/check-prerequisites.mjs` (`npm run prerequisites`, run first by `npm run setup`; with `--install` it asks before each install and runs it only on a yes, never in CI). Such a script is the library's, not Buddy's.

**What he refuses.** Nothing: the file is copied as it is, like any standards file.

**Example.**

<!-- file: standards/node-api/prerequisites.md -->
```markdown
---
lifecycle: birth
---
# Prerequisites: Node.js web API

| Tool | How to check it | Minimum version | Windows (winget id) | Mac (Homebrew) | Needed for |
| :-- | :-- | :-- | :-- | :-- | :-- |
| Node.js (with npm) | `node --version` | 24 | `OpenJS.NodeJS.LTS` | formula `node` | installing, building and testing the API |
| gitleaks | `gitleaks version` | 8.21 | `Gitleaks.Gitleaks` | formula `gitleaks` | the secrets scan before each commit |
```

## The Definition of Ready and of Done

**What they are.** Two short lists of rules your organisation holds every change to. The **Definition of Ready** says what a change needs before it is built (criteria in business words, an example with numbers where money or dates are involved, where its data comes from); the **Definition of Done** says what it must meet before it is delivered (each criterion met, the tests green, the documentation up to date). Buddy keeps his own ready rule whatever a library says (criteria, what the change leaves out, how each criterion is tried, no blocking question open); a Definition of Ready adds to it, never replaces it.

**Where they live.** Among the standards: `standards/general/definition-of-ready.md` and `standards/general/definition-of-done.md` for every project, and `standards/<profile>/definition-of-ready.md` or `standards/<profile>/definition-of-done.md` for one profile. The rows of the chosen profile **add to the general ones**; give them ids of their own (such as `DOD-API-1`) so a finding says which rule it is. Optional: a library without them leaves Buddy's own ready rule and its standards as the only bar.

**Format.** A standards file like any other, with its front matter (`lifecycle: evergreen` when the library keeps them up to date) and the rules' table: an `Id`, the `Zone` (`must` for a **mandatory** item, met unless the departure clause allows a departure; `prefer` for one that only warns), the `Rule`, its `Scope` (`change` or `milestone`; none is `change`), when it `Applies` (the list of the standards above: `always`, `paths: …`, `kind: …`, `screens`, `migrations`), who has it `Checked by` (`program`, `reviewer` or `owner`, with how: never the builder; in the Definition of Ready also `Buddy`, for an item Buddy can check himself, such as an example with numbers in a criterion, which then never waits for the owner) and what it `Prevents`. Write each item so that someone can say yes or no to it about one change, and keep each list short: Buddy warns when a definition has more than 7 items for one scope. Say at the top whether a Standards Owner confirmed them. An older table without `Scope` and `Applies when` still works: each item is for a change and applies always. An item of the Definition of Done for a `milestone` may say, in an optional `Evidence` column after `Checked by`, what already-existing evidence fills it, from a list Buddy fixes: `suite` (the whole test suite green on the code as it is now, `buddy suite`; met in a project with no suite), `qa` (the QA reports of the milestone's changes) or `uat` (the client's decision in his sign-off, `docs/review/<milestone>/uat-sign-off.md`: met only by its line `Client decision: approved`); an item without one, or with a word Buddy does not read (he warns of it), is filled by the Product Owner's word.

**When Buddy reads them.** In the project, after birth. While a change refines, Buddy weighs it against each item of the Definition of Ready that applies, as he weighs the standards. When it is made ready, an item a `program` checks is Buddy's own ready rule; each other one that applies is named until it is met or the Product Owner departs from it: an item whose `Checked by` says Buddy (and not the owner) Buddy checks and records himself, with what he checked (`buddy move <change> ready --met DOR-3 --checked "<what he checked>"`), and the others wait until the Product Owner confirms them (`buddy move <change> ready --met DOR-3 --by owner`), both kept in the change's record; a mandatory one refuses the move, the rest only warn. Items of a `milestone` scope are weighed when the milestone is made ready. The items of the Definition of Done for a `milestone` that apply become the milestone's **verification**, named in its record when it is planned and shown on its card and the board: each is filled from its evidence (or the owner's word, `buddy milestone verify <milestone> <item> --found "<text>" --where "<text>" --by owner`) with who, when, the result and where; one with no evidence is open, a milestone with one open does not show as done, and a mandatory one still open stops its acceptance unless the owner departs from it. At the hand-over and at the checkpoint the items of the Definition of Done that apply to the change are picked with the `must` rules of the standards: the independent reviewer answers for each one it checks (met, not met, or does not apply and why), a mandatory one not met is a finding the owner sees (the reviewer's `standards_broken`: `<file>: DOD-4: why`), and those only the owner checks are listed on his summary to accept.

**What he copies into the project.** The files themselves, with the standards, under `docs/standards/`. **An organisation adds or adjusts rules without changing Buddy**: add a row, change one or drop one in its library's files and publish a new version; a project moves to it as it moves to any evergreen standard. **Departing from a rule.** Buddy does not fix who may depart from a `must` rule: the library writes its **departure clause** in its standards (the default library does it in `standards/general/standards.md`), saying who may depart and what the departure then needs, such as a review afterwards by the Standards Owner or a report before the change passes to test. Each departure is an ADR that says why and names the rule (`buddy decide ... --departs "docs/standards/general/definition-of-ready.md: DOR-3"`); the board and the digest list the project's departures from `must` rules, each with its ADR. **A library with no clause**: the Product Owner may depart with a recorded ADR. Nothing stops the work.

**What he refuses.** Nothing: the file is copied as it is, like any standards file. A rule nobody can check about one change is the library's to fix, not Buddy's.

**Example.**

<!-- file: standards/general/definition-of-ready.md -->
```markdown
---
lifecycle: evergreen
---
# Definition of Ready

| Id | Zone | Rule | Scope | Applies when | Checked by | Prevents |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| DOR-1 | must | A criterion that speaks of money, dates or calculations carries an example with numbers. | change | always | Buddy, while the change refines | a total built on a reading nobody confirmed |
```

<!-- file: standards/general/definition-of-done.md -->
```markdown
---
lifecycle: evergreen
---
# Definition of Done

| Id | Zone | Rule | Scope | Applies when | Checked by | Prevents |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| DOD-1 | must | The documentation the change made stale is up to date in the same change. | change | always | reviewer, at the checkpoint | documentation that describes an application that no longer exists |
```

<!-- file: standards/node-api/definition-of-done.md -->
```markdown
---
lifecycle: evergreen
---
# Definition of Done: Node.js web API

| Id | Zone | Rule | Scope | Applies when | Checked by | Prevents |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| DOD-API-1 | must | Each endpoint the change adds has a test that calls it without a session and is refused. | change | paths: src/routes/** | reviewer, at the checkpoint | an endpoint anyone can call |
```

## What a project receives

| From the library | In the project |
| :-- | :-- |
| `standards/general/`, `standards/<profile>/` | `docs/standards/general/`, `docs/standards/<profile>/`, open values filled, and `docs/standards/ORIGIN.md` |
| `templates/<profile>/` | the project's root, renamed, with one host's pipeline |
| the answers to `questions/` | lines in `docs/context.md` |
| `standards/general/quality-goals.md`, `standards/<profile>/quality-goals.md` | the same files under `docs/standards/`, with the standards; those goals the owner confirms become lines of `docs/context.md` under "Quality goals" |
| `standards/general/definition-of-ready.md`, `definition-of-done.md` and the profile's | the same files under `docs/standards/`, with the standards; Buddy weighs a change against the first before it is ready, and the items of the second that apply are handed to Dev and answered for at each checkpoint |
| `standards/<profile>/prerequisites.md` | read before birth (Buddy checks the machine and installs with the owner's yes), then the same file under `docs/standards/<profile>/` |
| `steps/<step>/` | `docs/steps/<step>/` and the step's record |
| `normative/index.md` | `docs/standards/normative.md` |
| `prompts/<name>/` | `.agents/skills/<name>/` (and a thin wrapper in `.claude/skills/<name>/`) |
| `themes/<name>.css` | `docs/design/themes/<name>.css` |
| the library, its version and the profile | the first decision record in `docs/decisions/` |

Buddy commits all of it as the project's first commit, naming each file.

## Publishing a new version

Change the files, commit and add a higher version tag (`v1.3.0`). Each project born from the library is told by its board and its digest, within a day, that a newer version exists and which of the files it follows changed, by their titles; its owner sees the difference with `buddy library update` and decides to move or stay, and either is recorded as his decision.

What follows the library: every file that says `lifecycle: evergreen`; without that line, the general standards, the profile's steps, its saved prompts, the normative index and — in a project that has it — the template's `.semgrep/` folder (the program half of the standards). What never does: a file that says `lifecycle: birth` (the profile's stack rules, its prerequisites), the rest of the template, the themes and the questions (asked once, at birth; the answers are the project's). The project's answers stay in the open values of the new version. A file the project edited is shown and kept unless its owner takes yours. Accepted work is never reopened: a new rule applies to what is built from then on.

When a new version adds `must` rules (rows of a rules table whose id no followed file had in the pinned version):
- Buddy names them when showing the difference and when moving, and records their arrival in `docs/standards/ORIGIN.md` and in the move's decision record with the commit before the move, so they bind only code written from then on (older code not touched treats them as aspirational).
- If any new `must` rule's `Checked by` names a `program` and the project has `.semgrep/`, Buddy writes `.semgrep-baseline` with the commit before the move (the scan passes it to Semgrep's `--baseline-commit`, so existing findings are known debt and only new ones fail; delete the file once older code is in line). A reworded `must` rule (the id the project has, with different text) is shown and recorded as arriving but never moves the baseline: moving it would make the code written since the first move known debt. For the personal-data scan, its allowlist is the baseline.
- For each new `must` rule whose `Checked by` says `fixes what exists`, Buddy proposes a change to bring older code in line (printed for the owner to rank, never created without his yes).

## Trying your library

Commit your changes first: Buddy reads only what is committed. Then, from any folder:

```text
buddy init --list-profiles --library <your library's folder>
buddy init --questions --profile <profile> --library <your library's folder>
```

The first shows the profiles, the default one, the contract and the general questions. The second shows a profile's questions, steps, normative documents and saved prompts. Either one refuses a malformed part and says which and why.

To see a whole birth, create an empty folder, write an answers file and run, inside that folder:

```text
buddy init --library <your library's folder> --profile <profile> --host none --answers <answers file>
```

Read what it reports, then look at the project it made. Delete the folder when you are done; nothing else was touched.

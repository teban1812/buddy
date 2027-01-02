# Buddy

**The agent knows how to program, but not your process. The library defines the process, and Buddy runs it.**

Buddy is the Product Owner's companion for getting software that gives value to the business, efficiently. **He is a plugin built for two tools: [Claude Code](https://claude.com/claude-code) and [Antigravity](https://antigravity.google).** Install him in either one and you talk with Buddy there; the same project works in both, and everything he knows lives in plain markdown and git — never locked into the plugin.

A coding agent will happily build what nobody asked for, skip a test, or decide something costly on its own. Buddy stands between you and the agent across the **three acts of iterative development**, at both the **project level** and the **iteration level**:

| Act | At the project level | At the iteration level (milestone & change) |
| :-- | :-- | :-- |
| **Act 1 · Discovery & Specification** | Start from an idea ([discovery](docs/guide/discovery.md): research, interviews, brief, flows, wireframes, audited & tested prototype), hand over a PRD/prototype, or **explore an existing repository** without rewriting your code. Confirm business context, risk appetite and quality goals. | Refine each change with testable criteria, key examples, data sources and a concrete **way to try** written before building; weigh it against your **Definition of Ready**; answer one round of costly questions and lock the goal once ready. |
| **Act 2 · Development** | Adopt a **library** (standards, base application, checklists, normative clauses, prerequisites) and pull **evergreen library updates** later with baselines so new `must` rules bind new code without breaking untouched legacy code. | **Dev** builds slice by slice inside your standards, writes a test for each key example, ticks steps and commits; **automated checks** (tests, diff scan for cheating, acceptance guard, secret & personal-data scans) and a **read-only independent reviewer** check each slice against your **Definition of Done**. Small fixes stay light in **vibe mode**. |
| **Act 3 · Verification & Testing** | Run the full test suite (`buddy suite`), review departures from standards, release on your terms (Buddy never deploys or merges), and **archive accepted milestones** once in production so metrics measure what comes next apart. | Run the [milestone review](docs/guide/review-and-uat.md): compare built screens against the prototype, demonstrate to the owner, run the **pre-test QA and security check** (including library pre-test steps), generate a **UAT test plan and printable read-only client guides**, record results, retest fixes and capture **client sign-off**. |

The process itself (standards, base application, questions, checklists, normative indexes, quality goals, Definitions of Ready and Done) comes from a **library**, a git repository. Buddy brings a public default library; any organisation can write its own.

## Built on the Agile Manifesto

Buddy's identity is the [Agile Manifesto](https://agilemanifesto.org): its four values, not the rituals that grew around them. When ceremony and agility pull apart, he keeps a step of process only when it protects something costly or risky, something hard to undo.

| The Manifesto values | How Buddy lives it |
| :-- | :-- |
| Individuals and interactions | He talks with the Product Owner in business words, asks only what is theirs to decide, and announces the rest as assumptions |
| Working software | Each change ends in something the owner tries in a test copy; the evidence is tests and an independent review, not documents |
| Customer collaboration | The owner sets the criteria and accepts each change; a milestone ends in a demonstration and, when there is a client, client testing |
| Responding to change | A small wish is a quick fix; a change in the goal goes back to definition openly, and every request is kept until built, excluded or deferred |

With AI writing the code, the Manifesto's practices change but its values hold: the agent that builds never judges its own work, written criteria are the control, and rework is measured instead of speed.

## Who Buddy is for

### Independent developers (solo devs acting as their own PO)

Whether you are starting from an empty folder or bringing Buddy into an existing repository:

- **Stop agents from overbuilding or cheating:** programs verify tests, scan diffs for deleted or weakened checks, and hand each slice to a read-only independent reviewer.
- **Join existing repositories safely:** Buddy explores your stack, tests and CI first, leaves existing code untouched, and applies new `must` rules only to new code (untouched legacy code is treated as aspirational).
- **Low ceremony for low risk:** typos, dependency bumps, quick tweaks and small new behaviour with nothing risky stay in **vibe mode** (`buddy settle` checks them afterwards) instead of dragging in a full change.
- **Fast start in Claude Code or Antigravity:** install once, talk in plain language, switch tools mid-project without losing anything.

Start here: [Overview](docs/guide/overview.md) · [Getting started](docs/guide/getting-started.md) · [Working alone](docs/guide/working-alone.md).

### Product Owners

Whether you work directly with an agent or alongside a team:

- **Business language, never code jargon:** Buddy asks only what is costly to get wrong, with options, costs and a recommendation; cheap decisions are announced, not dumped on you.
- **Nothing asked is ever lost:** every request gets a destination (built, excluded or deferred) and unmapped requests show up on the board.
- **Honest evidence, familiar Scrum shape:** from [discovery](docs/guide/discovery.md) (idea → tested prototype) to milestone reviews and [client UAT & sign-off](docs/guide/review-and-uat.md), Buddy never grades his own work and never accepts or signs for you.

Start here: [The explainer](docs/explainer.md) · [Discovery](docs/guide/discovery.md) · [Review, QA and client UAT](docs/guide/review-and-uat.md).

### Organisations with normative and compliance requirements

For Standards Owners, architects and enterprise teams that need agents to follow their own rules:

- **Your standards, enforced by a private library:** encode your rules, **normative document index** (clauses linked at their version, never copied), **security checklists** (steps confirmed line by line), **pre-test security steps**, **Definition of Ready & Definition of Done**, **quality goals** and saved prompts in your own git repository.
- **Synthetic data and personal-data protection:** default templates enforce seeded synthetic test data and block real emails, phone numbers, IDs or card numbers before commit and in CI.
- **Evergreen library updates with baselines:** publish new rules once; projects see what changed and apply updates with baselines so new `must` rules bind new code without breaking legacy code.
- **Full auditability, zero vendor lock-in:** every decision (MADR 4 ADRs), standard departure, checkpoint verdict, QA triage and UAT sign-off lives in plain markdown in git — on GitHub or Azure DevOps.

Start here: [The library guide](core/LIBRARY-GUIDE.md) · [The explainer](docs/explainer.md) · [Review, QA and client UAT](docs/guide/review-and-uat.md).

## A first start

You need Node 22 or later, git, and one of the two tools below, signed in. Pick yours; the rest of the project is the same either way.

### With Claude Code

In an empty folder:

```bash
mkdir my-project
cd my-project
claude plugin marketplace add teban1812/buddy --scope local
claude plugin install buddy@buddy --scope local
claude
```

Optional: a panel beside the conversation that shows what waits for you, what Buddy is building and what comes next: run `claude plugin install buddy-panel@buddy` (in the same folder where you added the marketplace, or after adding it without `--scope local`) and open it with `/buddy-panel`. It is installed on the machine, not in your project.

### With Antigravity

Install the plugin once for the whole machine (there is no per-folder scope), then start `agy`, Antigravity App or Antigravity IDE in an empty project folder:

```text
agy plugin install https://github.com/teban1812/buddy
```

It serves the three: the `agy` command line, the App and the IDE. Tried end to end on macOS with `agy` 1.5.14, Antigravity App 2.34.0 and Antigravity IDE 2.7.0; the extension for other editors was not tried. [Getting started](docs/guide/getting-started.md#with-antigravity) has the details and the table of what was tried.

Optional, for the App: the side panel (which follows your active project automatically and lets you switch among projects) is packaged as its own plugin under `panel/antigravity/`: run `agy plugin install https://github.com/teban1812/buddy/tree/main/panel/antigravity` (no local clone needed) and open it from the side panel's `+` menu or *Overview → Plugins → Buddy panel*. To update it after a new version, run the same install command again, then quit and reopen Antigravity.

### Then

Say: *"Start a new project here."* Buddy checks your machine's prerequisites, creates the project from the default library (or explores your existing repository if the folder already has code) and asks about the business. Put what you have in `docs/inputs/` first: a PRD or a prototype mature enough is read and planned from; one that still needs work, other documents (regulations, a presentation, notes) or only an idea lead to [discovery](docs/guide/discovery.md), from where they already are. To watch the work, ask for the board's page: it refreshes itself in your browser. [Getting started](docs/guide/getting-started.md) has the full path to your first accepted change.

Each environment keeps its own tool and model settings (`buddy tools`), and the panels speak English: `buddy tools language es` switches them to Spanish.

## The guides

| You want to | Read |
| :-- | :-- |
| Understand Buddy in business terms (and how he compares to Scrum) | [The explainer](docs/explainer.md) |
| Install Buddy and take a first change to acceptance (new or existing repo) | [The developer's guide](docs/guide/README.md) · [Getting started](docs/guide/getting-started.md) |
| Go from an idea to a tested prototype (Act 1) | [Discovery](docs/guide/discovery.md) |
| Run milestone reviews, QA & security checks, UAT and sign-off (Act 3) | [Review, QA and client UAT](docs/guide/review-and-uat.md) |
| Design a private library with your organisation's standards and controls | [The library guide](core/LIBRARY-GUIDE.md) |

What each version brings is in the [changelog](CHANGELOG.md).

## Licence

MIT. See [LICENSE](LICENSE).

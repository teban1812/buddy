# Buddy, explained

*The Product Owner's companion. You bring the judgement; Buddy handles the rest.*

Buddy is a plugin for [Claude Code](https://claude.com/claude-code) and [Antigravity](https://antigravity.google) that helps you build and maintain software that delivers real value to your business, without waste. He asks you first about what only you know, lets automated checks and an independent reviewer verify the work, and brings you only the decisions that are yours to make.

He never loses track of what you ask for: every request ends up built, explicitly excluded or openly deferred. Everything he knows lives in plain markdown and git — never locked inside the plugin.

This page explains how Buddy works across the **three acts of iterative development** and how he compares to Scrum. To install him, go to the [README](../README.md); for the step-by-step developer guide, see [`docs/guide/`](guide/README.md); to build a library for your organisation, see the [library guide](../core/LIBRARY-GUIDE.md).

## Who Buddy is for

- **Independent developers (solo devs acting as their own PO):** start from an empty folder or join an **existing repository** without rewriting your code. Buddy stops agents from overbuilding or skipping tests, keeps small fixes lightweight in **vibe mode**, and works identically in Claude Code and Antigravity.
- **Product Owners:** talk in business words, never code jargon. Go from an idea to a tested prototype in [discovery](guide/discovery.md), track every request, review honest evidence, and run [client UAT and sign-off](guide/review-and-uat.md) — Buddy never accepts or signs for you.
- **Organisations with normative and compliance requirements:** put your standards, **normative document index** (clauses linked at their version), **security checklists**, **pre-test security steps**, **Definitions of Ready and Done**, **quality goals**, synthetic data rules and personal-data scans in a private git **library**. Push **evergreen library updates** with baselines so new `must` rules bind new code without breaking legacy code, with full git/markdown auditability and zero vendor lock-in.

## What a question from Buddy looks like

> **Q1 of 2 · book-appointment · blocking**
> A customer books a slot that someone else grabbed that same minute. What should happen?
>
> - a) Accept the second booking and let the barber sort it out. *Cost: two customers at the same time.*
> - b) Tell them, and offer the nearest free slots. *Cost: one more screen. **Recommended.***
> - c) Hold the slot for five minutes while they confirm. *Cost: slots tied up by people who never confirm.*
>
> If you say "your call", I go with b) and record it as a delegated decision. While this question is open, anything that depends on it waits; everything else carries on.

Business words, options, what each costs, a recommendation and a default. Cheap choices he makes and tells you about; costly ones always come to you.

## What changes for you

| | |
| :-- | :-- |
| **You talk business, not code** | Buddy asks what only you know, in your own words. You never type his commands: he runs them. |
| **Work moves while you are away** | You answer one round of questions and can walk away. Buddy builds one piece after another without waiting for you, and interrupts only for something he truly cannot decide without you. |
| **You trust it without reviewing everything** | No one grades their own work: automated checks and an independent reviewer verify it, and only the exceptions reach you. If you ever remove Buddy, your project keeps everything it knows, in markdown and git. |

## Why it works

AI agents build fast. The hard part is getting them to build the right thing. Before building Buddy we measured what makes agent-driven development go well, and tried frameworks heavy on process. What separated good results from bad ones was neither the AI model nor long specifications.

- **Human input decides the outcome.** The same task went from 43 to 46 of 46 passing checks once a person answered the business questions. Spec-driven engines cost 1.5 to 5.6 times as much for the same quality. *(Our own experiments, October 2026.)*
- **Ceremony cannot cost the same for every change.** In one earlier framework, a six-line fix dragged in about 2,100 words of documents and seven commits. In another, verification ended up eating as much as 95% of the effort. Buddy scales the process to the risk of each change. *(Audits of earlier frameworks.)*
- **Left alone, an agent overbuilds and grades its own work.** Given a written context, the share of code nobody asked for rose from 20% to 48%. That is why Buddy measures overreach with a program instead of trusting an instruction. *(Our own experiment.)*

## Built to adapt: the library

Buddy does not impose a way of building. The stack, the security standard, the normative clauses, the Definitions of Ready and Done, the quality goals, the questions, the checklists and how much ceremony is needed all come from a **library**, a git repository of each organisation, or of each team within it. Whatever an organisation puts in its library weighs only on its own process, never on Buddy or anyone else.

```mermaid
flowchart TB
  B["<b>Buddy</b><br/>fixed rules, the same for all:<br/>no request gets lost · the evidence is honest ·<br/>never accepts or signs off for you ·<br/>the goal is locked once ready ·<br/>asks about the costly, flags the cheap"]
  B --> D["<b>Default library</b><br/>.NET + React, Cloudflare Pages + D1,<br/>general standards, themes &amp; design rules"]
  B --> O["<b>An organisation's library</b><br/>its security standard, normative index,<br/>checklists, DoR/DoD &amp; base application"]
  B --> G["<b>A group's library</b><br/>quick prototypes, little ceremony,<br/>other profiles"]
```

Each one fills the same slots: questions, steps, standards, normative indexes, Definitions of Ready and Done, quality goals, saved prompts and themes. When the library publishes a new version, Buddy announces what changed and `buddy library update` applies it with baselines so new `must` rules bind only new code. To write one, see the [library guide](../core/LIBRARY-GUIDE.md).

## Three acts, at two levels

Buddy accompanies the **three acts of iterative software delivery** — and enters each act at both the **project level** (once at birth and across releases) and the **iteration level** (each milestone and change):

| Act | Project level | Iteration level (milestone & change) |
| :-- | :-- | :-- |
| **Act 1 · Discovery & Specification** | Start from an idea ([discovery](guide/discovery.md): research, interviews, brief, flows, wireframes, audited & tested prototype), hand over a PRD or prototype, or **explore an existing repository** without overwriting existing code. Confirm business context, risk appetite and **quality goals** (`docs/context.md`). | Refine each change with testable criteria, positive and negative **key examples**, data sources and a concrete **way to try** written before anything is built. Weigh against the **Definition of Ready**, ask one round of costly questions, announce assumptions and lock the goal once ready. |
| **Act 2 · Development** | Adopt a **library** (standards, base application, prerequisites, checklists, normative clauses) and pull **evergreen library updates** later with baselines (`.semgrep-baseline`, personal-data allowlist) so new `must` rules bind new code while untouched legacy code stays aspirational. | **Dev** builds slice by slice inside your standards, writes a test for each key example, ticks steps and commits. The **checkpoint** runs tests, diff scan for cheating, acceptance guard, secret and personal-data scans, and a **read-only independent reviewer** checking the **Definition of Done**. Small fixes stay light in **vibe mode** (`buddy settle`). |
| **Act 3 · Verification & Testing** | Run the full suite (`buddy suite`), review any documented standard departures (ADRs), release on your own terms (Buddy never merges or deploys), and **archive accepted milestones** once in production so effort metrics measure what comes next apart. | Run the [milestone review](guide/review-and-uat.md): compare built screens beside the prototype and fix defects before you see them, walk the owner's demonstration, run the **pre-test QA and security check** (including library pre-test steps), generate a **UAT test plan and printable read-only client guides**, gather results, retest fixes and record **client sign-off**. |

## If you come from Scrum

Buddy calls you by your role, Product Owner, and keeps the shape of the Scrum cycle: from a backlog of requests to an increment you review. What changes is who does each part, and that there is no fixed timebox: the inner loop lasts as long as each change takes, and Buddy does not wait for one change to finish before starting the next. You review when you are back.

| Scrum | In Buddy |
| :-- | :-- |
| Product Owner | **You.** You decide what gets built, answer the costly questions, triage findings and accept the work. |
| Scrum Master | **Buddy, partly:** he facilitates, protects the process and never decides for you. |
| Development team | **Dev**, who builds, and a **read-only independent reviewer** who did not write the code. |
| Product discovery | **Discovery (Act 1):** research with sources, interviews, a confirmed brief, flows, wireframes, a usability audit and a prototype tested with real users — feeding straight into the backlog. |
| Product backlog | **The map of requests:** each one with its destination, MoSCoW priority and dependencies. |
| Backlog item | **A change,** with acceptance criteria, key examples, exclusions and a concrete way to try each criterion written before building. |
| Definition of Ready | **Library Definition of Ready:** Buddy weighs each change against your library's rules before making it ready (any business departure is recorded as an ADR). |
| Increment | **A milestone:** something valuable that works on its own. It closes when its changes are accepted, not on a date. |
| Sprint planning | **The milestone card:** what Buddy will build, his open questions, data sources and assumptions. Work starts only after you have seen it and given the go-ahead. |
| Definition of Done | Criteria met, a test for each key example, a green checkpoint (automated checks + independent reviewer checking the library's **Definition of Done**), and the full suite passing on the current code. |
| Sprint review | **The milestone review (Act 3):** built screens checked beside the prototype, owner demonstration script with confirmed quality goals, **pre-test QA and security check**, and **client UAT** (plan, printable guides, results, retest and client sign-off on the accept card). |
| Retrospective | `buddy feedback`: whatever slowed you down on a real project reaches Buddy's maintainers. |
| Metrics | `buddy minutes` and the live board: how many times you were asked, how long work waited for you and the work mix — with archived production milestones measured apart. |
| Daily | Not needed: the live board, side panel and `digest` show where everything stands whenever you check. |

## How the work is split

Four sizes of work, and only two of them need you. A PRD or discovery brief becomes one or more milestones. Each milestone has its changes, which are built in pieces and steps. You discuss and accept milestones and changes; pieces and steps are left to Buddy and Dev unless something goes off track.

```mermaid
flowchart TB
  subgraph M["Milestone · mvp — you decide it"]
    subgraph C["Change · register-app — you accept it, once"]
      P1["Piece 1 — the checkpoint checks it<br/>✓ step 1: the form · ✓ step 2: validate a unique name · step 3: tests"]
      P2["Piece 2 — only if the change is large<br/>(more than about 400 lines or a day)"]
    end
    C2["Change · show-dashboard"]
    C3["Change · people"]
  end
```

Everything inside runs without needing you as long as it stays clean.

## The whole journey, in three acts

From an empty folder — or an existing repository — to an accepted, signed-off milestone.

### Act 1 · Discovery & Specification

1. **Install Buddy and start healthy** (see the [README](../README.md#a-first-start)). Tell him what you want in your language. For a new project, he checks your machine's prerequisites, shows the library's profiles and creates the project with its template, standards and CI. **Joining an existing repository?** He explores your stack, tests and CI first without overwriting anything, records when the rules arrived, and applies new `must` rules only to new code.
2. **Bring what you have — or discover from an idea.** Hand over a PRD or HTML prototype in `docs/inputs/` (he reads them and never changes them, and flags implicit formulas, unfrozen historical values or TBDs). With only an idea, he offers [discovery](guide/discovery.md): research with sources, interviews, a line-by-line brief, flows, wireframes in a chosen theme, a usability audit and a prototype tested with real users.
3. **Confirm context and quality goals; Buddy reads the prototype.** Confirm who the software serves, what is costly vs cheap to get wrong (risk appetite) and up to five measurable **quality goals** (`docs/context.md`). If you have a prototype, Buddy summarizes every screen and flow, a program verifies the evidence against the HTML, a usability audit runs, and he asks you where it contradicts the PRD. You do not approve his reading; you correct a line only if he read it wrong.
4. **Plan the milestone and lock the goal.** Every requirement becomes a request in the map with a destination. Buddy opens the milestone's changes with testable criteria, positive/negative key examples where needed, data sources and a **way to try** each criterion; weighs each change against the **Definition of Ready**; asks **one round of costly questions** and announces his assumptions. Once you give the go-ahead, the goal is fixed.

### Act 2 · Development

5. **Dev builds; you can walk away.** Buddy hands each slice to Dev, who builds inside your standards, writes a test for each key example, ticks steps and commits. Every reply ends with one line showing whether Buddy needs you: 🔴 blocked, 🟡 your input, 🟢 nothing.
6. **The checkpoint checks every slice** (below). Clean slices need nothing from you; delivered changes wait for you while Buddy moves on to the next one.
7. **Keep small things small and libraries evergreen.** Typos, dependency bumps and quick tweaks happen directly in **vibe mode** (`buddy settle` verifies them afterwards). When your organisation's library publishes a new version, Buddy announces what changed and `buddy library update` applies it with baselines.

### Act 3 · Verification & Testing

8. **Milestone review and owner demonstration.** Buddy runs the full suite (`buddy suite`), opens each built screen beside its prototype to catch and fix evident defects before you see them, and gives you the full demonstration script (including your quality goals). You try each change and accept it, send it back to rework, or log a new request.
9. **Pre-test QA and security check.** After your demonstration — or whenever you prepare a handoff to a test environment before a milestone closes — Buddy runs `qa-audit` and the security check (project scan, security checklist record, code review and any library pre-test steps), triages findings with you into rework, new requests or accepted known issues, and gives a plain readiness report. Buddy never deploys or blocks passage to test.
10. **Client UAT, retest and sign-off.** When a client will test, Buddy drafts `uat-plan.md` grouped by the work the user does (never slice IDs) and, once confirmed, writes one printable, read-only HTML guide per tester in their own language with realistic invented data. You bring back results in conversation, triage failures into rework (retested and recorded) or known issues, and record the client's approval by name and date (never asking for a signature). The milestone's accept card shows that sign-off record — or notes plainly that client testing is missing without blocking acceptance. See [Review, QA and client UAT](guide/review-and-uat.md).
11. **Integrate and archive.** Merging and deployment are always your call. Once a release is in production, archive its accepted milestones (`buddy milestone archive`) so your board and metrics track the next release separately.

Along the way, ask *"How are we doing?"* for the live self-refreshing browser board or use the optional side panel in Claude Code or Antigravity App.

## The checkpoint: no one grades their own work

Each piece is judged on its own commits. The reviewer gets exactly what Dev got, and has to open the files that carry risk.

```mermaid
flowchart LR
  Dev --> A["Automated checks<br/>tests · diff scan · acceptance guard"]
  A -- green --> R["Independent reviewer<br/>read-only, another session"]
  A -- red --> Dev
  R -- satisfied --> X["Delivered<br/>only exceptions reach you"]
  R -- findings --> Dev
```

| Check | What it does |
| :-- | :-- |
| **Project tests** | The same command CI runs. It is stopped if it hangs. |
| **Diff scan** | Deleted or skipped tests, weakened assertions, silenced checks, protected files touched. |
| **Acceptance guard** | No commit of the piece changed the state or the acceptance of a record. |
| **Independent reviewer** | A read-only agent that gets the criteria, key examples, exclusions, standards, Definition of Done, context and screens. It checks every edited existing test, reports any key example without a test, and marks each unspecified decision as costly or not; only you can downgrade a costly one. |
| **Prototype deviations** | What Dev reported as different from the screens; you rule on each one when you accept. |
| **Full suite** | Before closing a milestone, the whole suite passes on the current code. One run covers acceptance while the code and tools stay the same. |

Each line of evidence says *passed*, *failed*, *not run* or *not applicable*, and anything that did not run is never shown as passed. After three unresolved rounds on one piece, you decide. Before every commit, a plugin hook checks the message and scans for secrets (and default templates scan for personal data before commit and in CI).

## What sets Buddy apart

| | An agent alone | Specification frameworks | Process-heavy frameworks | **Buddy** |
| :-- | :-- | :-- | :-- | :-- |
| **Who asks** | Asks little, or guesses | Templates the team fills in | Gates on technical artefacts | Only about what is costly, in your terms, in one round |
| **Who checks** | The same agent | Whoever happens to review | Many checks on their own machinery | Automated checks and a reviewer who did not write the code |
| **Ceremony** | None | The same for every change | Grew until it swamped the work | Per milestone and per change, in proportion to risk |
| **What you see** | The code | Specifications | Checklists and sign-offs | The exceptions, what was assumed on your behalf, and requests with no destination |
| **What you asked for** | Lost in the conversation | Stays in the document | Buried under documents | Every request has a destination; a program flags any without one |
| **If you remove it** | — | Its folders and formats stay behind | Hard to remove | The plugin goes; your project keeps what it knows in markdown and git |

## What he is made of

A plugin, a library and your project. Whatever lives in the plugin updates with it; whatever arrives when the project is created becomes the project's own (and evergreen library files can be updated later with `buddy library update`).

- **The plugin** (updates): Buddy, the one conversation you have; Dev, the subagent that builds each piece; the program that keeps the records and never allows an invalid state; the checkpoint; the commit hook; vibe mode; discovery, explore and the milestone review (QA/security + UAT); and the optional panels (one for Claude Code, one for Antigravity App).
- **The library** (copied at creation, with evergreen updates): general and profile standards, normative document index, Definitions of Ready and Done, default quality goals, machine prerequisites, templates (`empty`, `dotnet-react`, `cloudflare-own-sign-in` and `cloudflare-better-auth`, with CI, Semgrep, gitleaks, seeded synthetic data and personal-data scanning), design rules, themes and saved prompts. A company can have its own private library with the same structure.
- **Your project:** `docs/context.md` (business, risk appetite, quality goals), `docs/inputs/` (PRD, prototype), `docs/discovery/`, `docs/standards/`, `docs/buddy/` (map of requests, milestones, backlog), `docs/review/` (known issues, UAT plan, printable tester guides, results, sign-off), `docs/decisions/` (MADR 4 ADRs), plus `CLAUDE.md` and `AGENTS.md`.

## Tested on a real project

Version 0.3.0 was tested by running a real business project through Buddy: an inventory of the company's applications, with its PRD and HTML prototype, created from the default library with the .NET and React profile (3 and 4 November 2026). What went wrong during the trial was fixed in Buddy while the trial kept going.

- **15 changes, 12 accepted**, in three deliveries in one working day. With the machine running, each change took 20 to 30 minutes from start to delivery.
- **40 requests, all with a destination:** 21 covered by a change, 18 excluded with a citation from the PRD, 1 deferred with its reason.
- **12 prototype screens** read correctly from a script-drawn prototype, each confirmed one by one by the product owner.

## Where Buddy stands today

The current version is **0.9.10**, tested on real projects, on Windows, macOS and Linux — accompanying all **three acts**: Discovery & Specification, Development, and Verification & Testing — and now showing where each milestone stands, what rework costs, letting you try each change while he builds the next, and showing you each theme as your application will wear it. Buddy stays small on purpose: an automated test stops him from growing past his size budget. For the full release history and what each version brings, see [CHANGELOG.md](../CHANGELOG.md), the single source of release notes.

## Start today

Install Buddy in your project folder (new or existing), tell him what you want to build and hand over whatever you have: a PRD, a prototype, an existing codebase or just an idea. In minutes you have a healthy project and the questions that matter; after that, the work moves while you do something else. [See how to install him.](../README.md#a-first-start)

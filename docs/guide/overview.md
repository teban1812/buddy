# Overview: Buddy in one page

**The agent knows how to program, but not your process. The library defines the process, and Buddy runs it.**

Buddy is a plugin for Claude Code and for Antigravity. When you open either in a project with Buddy installed, you talk with Buddy. He asks what only you know, has the work built and checked, and brings you only what needs your decision. You never have to type his commands: he runs them. They are in this guide so you can recognise them.

## Three acts, at two levels

Buddy structures iterative software delivery into **three acts**, and enters each one at both the **project level** (once at birth and as the project evolves) and the **iteration level** (each milestone and change):

| Act | Project level | Iteration level (milestone & change) | Deep dive |
| :-- | :-- | :-- | :-- |
| **Act 1 · Discovery & Specification** | Start from an idea (research, interviews, brief, flows, wireframes, audited & tested prototype), hand over a PRD or prototype, or **explore an existing repository** without overwriting your code. Confirm business context, risk appetite and quality goals. | Refine each change with testable criteria, key examples, data sources and a concrete **way to try** before anything is built. Weigh it against the library's **Definition of Ready**, answer one round of costly questions, confirm assumptions and lock the goal. | [Discovery](discovery.md) |
| **Act 2 · Development** | Adopt a **library** (standards, base application, checklists, normative clauses, prerequisites) and pull **evergreen library updates** later (`buddy library update`) with baselines so new `must` rules bind new code without breaking untouched legacy code. | **Dev** builds slice by slice inside your standards, writes a test for each key example, ticks steps and commits. The **checkpoint** runs tests, scans diffs for cheating, checks the acceptance guard and calls a **read-only independent reviewer** against the **Definition of Done**. Small fixes stay light in **vibe mode**. | [Working alone](working-alone.md) |
| **Act 3 · Verification & Testing** | Run the full suite (`buddy suite`), track any departures from standards (ADRs), release on your own terms (Buddy never merges or deploys), and **archive accepted milestones** once in production so effort metrics measure what comes next apart. | Run the **milestone review**: compare built screens beside the prototype, demonstrate to the owner, run the **pre-test QA and security check** (including library pre-test steps), generate a **UAT test plan and printable read-only client guides**, gather results, retest fixes and record **client sign-off**. | [Review, QA and client UAT](review-and-uat.md) |

## The shape of the work

```mermaid
flowchart LR
  M[Milestone] --> C[Change]
  C -->|if it is large| S[Slices]
  C --> K[Checkpoint]
  S --> K
  K --> R[Review, QA & UAT]
  R --> A[Your acceptance]
```

- A **milestone** is a delivery of value: a first version, a phase, a proof of concept. It groups changes. You give the go-ahead before it starts.
- A **change** is one thing you asked for: a feature or a planned fix. It has your request in your words, **criteria** (how you will know it is right, with key examples when needed), **exclusions** (what it does not include) and a **way to try** each criterion written before building.
- A large change is cut into **slices**. You still accept the change once.
- The **checkpoint** checks each slice: the project's tests, a scan for signs of cheating (a deleted test, a skipped check), an acceptance guard, and a review by an independent read-only agent. A clean slice asks nothing of you. Each slice counts its own review rounds: only after its third round with findings still open does it come to you.
- **Review, QA, UAT and acceptance** are yours. At the end of a milestone Buddy runs the review script, compares screens with the prototype, runs the pre-test QA and security check, prepares UAT guides if a client will test, and brings you a summary of what was built and verified. You accept it, or send it back.

A change of no milestone lives in the backlog; Buddy can place one before or after another when you reorder it. Small corrections (a typo, a quick bug fix) and small new behaviour with nothing risky are not changes at all: see [Working alone](working-alone.md#work-outside-a-change).

## Who does what

| Who | What |
| :-- | :-- |
| **You, the owner** | Say what you want and why. Answer the costly questions. Confirm Buddy's assumptions. Decide findings and accept or send back each change and milestone. |
| **Buddy** | Talks with you, in business terms. Keeps the records under `docs/buddy/`. Asks before building what would be costly to get wrong. Raises Dev, runs the checkpoint, runs the milestone review, QA/security check and UAT preparation. |
| **Dev** | An agent Buddy raises for one slice. He builds it inside your standards, writes a test for each key example, ticks each step and commits. He never talks with you. |
| **The independent reviewer** | A read-only agent that sees the work, the criteria, the Definition of Done and the standards, and says what is not met. It costs a few cents to under a dollar per checkpoint. |
| **The program** | Buddy's own Node program (`buddy <command>`). It writes the records, refuses illegal moves, runs the checks and keeps the evidence. It does not guess. |

**What Buddy does not do for you.** He does not sign, deploy or merge: accepting a change, passing to a test environment, publishing and merging to the main line are your acts. He does not replace the technical peer who reviews the code, nor your organisation's Change Management. The checks help you decide; you answer for the result.

## The cycle of a change (Act 1 → Act 2 → Act 3)

1. **Specify (Act 1).** You ask for something. Buddy says whether it is a feature, a planned fix or a small one (a correction, or a small new behaviour with nothing risky) that needs no change. He proposes criteria and exclusions, offers a positive and negative example for any criterion that could be read two ways, identifies where each criterion's data comes from, asks the costly questions and announces his assumptions. Before the change is made ready, he writes how you will try each criterion and weighs the change against the library's **Definition of Ready**. Once ready, its goal is fixed.
2. **Build and check (Act 2).** Dev builds the change, slice by slice, writing a test for each key example. Each slice goes through the checkpoint (automated checks + independent reviewer against the standards and **Definition of Done**). Delivered changes wait for you while Buddy moves on to the next one.
3. **Verify and accept (Act 3).** You try each change and accept it or send it back. When the milestone is ready, Buddy runs the [milestone review](review-and-uat.md): full suite, screens beside the prototype, owner demonstration, pre-test QA and security check, UAT plan and printable client guides, results, retest and client sign-off.

## The library (for solo devs and compliance-driven organisations)

A **library** is a git repository that holds a process: general and profile standards, a **normative document index** (clauses linked at their version), a base application for each **profile** (stack), machine prerequisites, questions asked at birth, **checklists (steps)** confirmed line by line (such as security reviews or pre-test steps), **Definitions of Ready and Done**, default **quality goals**, design rules, themes and saved prompts. When you start a project, Buddy copies what the library gives into it; later, when the library publishes a new version, Buddy announces what changed and `buddy library update` applies updates with baselines so new `must` rules bind only new code.

You start with **Buddy's default library**. It has four profiles: `empty` (general standards only), `dotnet-react` (a .NET API and a React page with Tailwind and shadcn/ui, architecture and auth tests, seeded synthetic test data and personal-data scanning), `cloudflare-own-sign-in` (Cloudflare Pages, React + Tailwind, Pages Functions with its own sign-in and two roles, D1 database with migrations and seeded sample data, personal-data scanning and Vitest tests; may be retired later) and `cloudflare-better-auth` (Cloudflare Pages, React + Tailwind, Pages Functions with Better Auth sign-in/sign-up/sessions and two roles, D1 database with migrations and seeded sample data, personal-data scanning and Vitest tests). Organisations with their own compliance rules write a private library with the same structure: read the [library guide](../../core/LIBRARY-GUIDE.md).

## Where things live in your project

- `docs/context.md`: why the software exists, who uses it, constraints, risk appetite and confirmed quality goals.
- `docs/standards/`: the rules the code follows (including `ORIGIN.md`, `normative.md`, Definitions of Ready/Done, quality goals and prerequisites), from the library.
- `docs/inputs/`: what you hand over (a PRD, a prototype, interview notes). Buddy reads it and never changes it; the prototype discovery builds goes to `docs/inputs/prototype/` as if you had handed it over.
- `docs/discovery/`: what discovery writes with you (research, brief, flows, wireframes, usability audit, test guide).
- `docs/design/themes/`: the colour themes from the library, and your own when you bring one.
- `docs/buddy/`: the map of requests, milestones, changes and their evidence. They change only through Buddy's program.
- `docs/review/`: milestone verification artefacts — accepted known issues, UAT plan, printable read-only tester guides, UAT results and client sign-off.
- `docs/decisions/`: your decisions and any approved departures from standards, as MADR 4 decision records anyone can read.
- `.buddy/`: Buddy's local working files (the board's page, hand-overs, what he last showed you). Ignored by git and never committed.

## Seeing where things stand

Ask Buddy *"what is waiting for me?"*, or look for yourself: the board's page in your browser refreshes itself as the work moves, and a panel beside the conversation (in Claude Code and in Antigravity App) shows what waits for you, what is being built and what comes next. See [Working alone](working-alone.md#reading-where-things-stand).

Next: [Getting started](getting-started.md).

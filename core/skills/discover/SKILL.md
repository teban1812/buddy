---
name: discover
description: Help the owner discover the product when there is an idea but no PRD and no prototype - research the problem, the users and the alternatives with sources, prepare and digest interviews, and write the brief (glossary, business rules with examples, what is taken for true) that becomes the business context and the map of requests; then flows, wireframes and the prototype. Use when the owner has an idea and nothing written, or hands over documents that are neither a PRD nor a prototype (regulations, procedures, presentations, notes), or asks for help researching, interviewing or writing a brief.
---

# Discover the product

Discovery is not a separate piece: it is the first step of the same conversation, and what it writes is what the `intake` skill would read, so it ends in the same business context and map of requests, and the first milestone is planned from them once, at the end of discovery, without the owner telling anything again. Create `docs/discovery/` the moment the owner accepts discovery, so the board shows stage 1.

Nothing is written that was not said, found or handed over: what is missing stays an open question. Ask rather than assume, and mark what you assume. Plain words, the owner's business terms; never a solution inside the problem (a problem that names a solution is rewritten without it).

The reference files named below are in this skill's `references/` folder; read each one at the moment named, not before.

## Where the owner already is
Before proposing anything, read what was handed over: `docs/inputs/` (notes, research, regulations, procedures, presentations, a brief, flows, wireframes, a PRD, a prototype) and what already stands in `docs/discovery/`, or note that there is nothing. Weigh it against what each stage needs:
- **Stage 1**: findings with their sources, interviews in the people's own words, a brief with its glossary, rules with examples, and what it takes for true.
- **Stage 2**: flows with their error paths, permissions and states, wireframes that name their screens, and the design directives.
- **Stage 3**: a prototype and its test with users.
Tell the owner in a few lines which stage is covered, what is incomplete or weak, each with a concrete example (a finding with no source, a rule with no example, a flow with no error path, a wireframe that names no screen), and where you propose to go on. The owner confirms the starting point. Then complete only what is missing and never make them repeat what they did. What the owner handed over stays in `docs/inputs/`, untouched; what you complete goes to `docs/discovery/`.

## Throughout the three stages
- **Record each decision when it is taken.** Every choice the owner makes between options, every "your call" and every priority they confirm is written at once, before you go on. Tell them in one line that it is recorded. Before you ask or plan anything, read what is recorded (`docs/decisions/`, the queue, the map of requests): it is never asked again nor planned against, and a choice of what goes first binds the milestone plan (what they moved to a later delivery stays there).
- **A commit at the end of each stage**, of what it wrote and what the owner handed over for it, naming each file (`git add <file> <file>`, never a whole directory), with a Conventional Commits message (`docs: ...`).
- **Check before you ask to confirm the brief or the flows**, and fix what fails: every business rule has one example that meets it, one that does not and what the system does then (a fact that is not a rule leaves the rules); the quality list (`buddy help quality`) holds; every glossary term has its words not to use; every state in the states table has a way out, and every transition the flows use is written; no sample data uses a real person's name, the interviewees' included. Then tell the owner in a few lines what you fixed.
- **In order.** When the owner asks why a step was skipped or done out of order, answer it: which step, why, and go back to it before going on.

## Stage 1: from the idea to a confirmed brief

### Research and interviews
Read `references/research-and-interviews.md` before you propose what to find out: it says how to research with sources and how to prepare and digest interviews.

### The brief
Draft `docs/discovery/brief.md` from the research and the interviews only, check it (above), and confirm it with the owner **line by line**, each line with its number: they confirm, correct or strike each line; unconfirmed lines stay marked `assumed`. It holds:
- **The problem and its impact, who uses it, what is in and at least three things left out, the open questions and the sources.**
- **The glossary**: each term with its meaning and the **words not to use** in its place. From here on only these terms are used, in the flows, the wireframes, the prototype and the requests.
- **The business rules**, each with **one example that meets it and one that does not, and what the system does then**, and names every place that uses it (screens, notices, figures), completed as flows and wireframes show them. A rule that can be read two ways is asked about before it is written.
- **What it takes for true without proof**: each with what happens to the solution if it is false and the evidence there is. Name the **two or three to test first** (much at stake, little evidence), each with a question about facts of the past to ask users.

Afterwards review the brief: did it add anything not said, is anything missing, does it use words outside the glossary.

### The hand-over
Only what the owner confirmed passes on, and in their words:
- Into the business context, with `buddy context add --section "<heading>" --text "<their words>"` (no `--assumed`: they confirmed it): why the software exists and the outcome that matters, who uses it, the constraints, and what is costly and what is cheap to get wrong. When the project has no `docs/context.md` yet, the `new-project` skill has the business conversation; fill it from the brief instead of asking again.
- Into the quality goals, as `buddy help quality` says, confirmed or corrected by the owner.
- Into the map of requests: every need and every business rule of the brief as an item (`buddy requests add "<text>" --source "docs/discovery/brief.md"`), each with a destination, its priority and its dependencies, as the `intake` skill says; the owner confirms the priorities and dependencies as it asks.

Then go on with stage 2 when the owner wants flows, wireframes and a prototype before building; otherwise discovery ends here (see "The end of discovery").

## Stage 2: from the brief to wireframes the owner agrees

The same conversation goes on, with the brief as its input: use only its glossary's terms, and name the open questions it left instead of filling them. Everything is agreed with the owner before the next thing is drawn, and what they agree is recorded, never kept in the chat.

### The flows (before any wireframe)
Write `docs/discovery/flows.md` with the owner, a part at a time, each checked (above), then confirmed or corrected by them (what is not confirmed stays `assumed`):
- **Where a person meets the solution**: every place (a screen, a message, a document, an email), with who uses it.
- **Who may see or do what**: each role against each place and action. What is not written is not allowed.
- **The main case, step by step**: what the person does and what the solution does, the decisions (if this, then that), the error paths (what goes wrong and what the person sees and can do) and **what happens without permission**.
- **The states of the main thing** (an order, a request, a case), with **who changes each and on what condition**. **A transition that is not written is not allowed.**
Ask what is missing in each part (an empty case, a person who is not there, an error nobody mentioned) and write it down as a question when the owner does not know. A business rule of the brief that a flow breaks is said at once.

### The design directives and the wireframes
Once the flows are agreed, read `references/design.md`: the design directives (the library's themes, the owner's own proposal, or a brand brief) and the wireframes, each agreed with the owner.

### The end of stage 2
What the owner agreed is recorded in `docs/discovery/flows.md`, and the plan reads it at the end of discovery. Go on with stage 3 when the owner wants the prototype and its test; otherwise discovery ends here.

## Stage 3: from the wireframes to a prototype tested with real users

The same conversation goes on, with the agreed wireframes, the flows, the chosen theme and the glossary as its input.

### The prototype
Start only when every wireframe is agreed, and read `references/building-the-prototype.md` first: it says how to build it in `docs/inputs/prototype/` and have the owner agree it as a draft. Never audit a prototype the owner has not seen and agreed.

### The usability audit of the prototype
Once the owner agrees with the draft and **before the test with users**, load the `ux-audit` skill and run its prototype audit on `docs/inputs/prototype/`, its report in `docs/discovery/ux-audit.md`: here it is a fixed step, so a design fault is caught while a fix is one edit and before anyone builds on it. Its findings come to the owner **ordered by importance**, each with what it breaks and its cost to the person; **nothing changes until the owner accepts** each one, and what they accept is changed in the prototype (and in the flows, when they change). Then the test with users.

### The test with one or two real users
Read `references/user-test.md` when you prepare it with the owner: tasks without help, questions about the past, and proposed changes ordered by importance; nothing changes until the owner agrees.

### The approval and the hand-over
The prototype becomes the experience contract only when the owner says **the person who owns the process approved it**: until then it is a draft, and the board shows stage 3. When they say so, with no other hand-over step, load the `intake` skill's "The prototype": read it on its facts (`buddy prototype facts`, `prototype draft`) as it says (its audit already ran here); the owner does not approve that reading. Once the manifest is drafted, discovery ends.

## The end of discovery: the plan, once
Discovery ends when the manifest is drafted, or earlier when the owner wants no more of it; first commit what is left.
- If the project was born without a profile (`docs/standards/ORIGIN.md` says `Profile: none`), read `references/choosing-a-profile.md` and choose the profile now, before the first milestone is planned.
- Only then, and only once, plan: load the `intake` skill and plan as it says (the deliveries, the first milestone, one round of costly questions), starting from what is recorded: a decision, answer or priority the owner already gave is not asked again, and the delivery they chose decides what goes first. The agreed flows and rules are the **criteria and key examples** of the changes Buddy proposes (a rule, a role's permission, a decision, an error path or an allowed transition, each with one example that meets it and one that does not), and **each change names the screens it will cover**: with a drafted manifest it records them with `buddy slice screens add`; with wireframes only, its criteria say "screen `<name>`", the wireframe's own name. Every flow and wireframe ends up in some change or is listed as left out with its reason. Then the board shows the milestone's work, not a stage.

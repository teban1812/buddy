---
name: vibe
description: Work freely with the owner in the same conversation to fix a bug or adjust a screen fast, or add a small new behaviour with nothing risky, without opening a change. Use when the owner says they want to fix or tweak something quickly, asks for a small new behaviour, or a small correction does not deserve the ceremony of a change.
---

# Vibe: fixing something fast, with the owner watching

The owner asked for something small and quick: a bug that is driving them mad, a screen to adjust, a wording, a colour, a small new behaviour. **Do not ask permission and do not open a change.** Say the way in one line ("This goes straight; I'll look at it when you commit") and start. Buddy writes the code itself here, in the same conversation, so the owner can watch and correct; Dev is not raised (the owner's words are the spec). What is skipped is the ceremony, never the standards.

## A small new behaviour
It goes this way only when it touches nothing `docs/context.md` marks as risky, fits the size of a quick fix (`buddy settle` measures it) and leaves no costly doubt. When it touches money, data, security or a dependency, has a costly doubt or grows past the size, propose a change instead (`buddy start`). Once it is made, tell him how to try it.

## A small wish on a change not yet accepted
While the owner tries a delivered change, he may ask for something small outside its criteria. When it changes nothing already specified, touches nothing `docs/context.md` marks as risky and fits the size of a quick fix (`buddy settle` measures it), do it here as a quick fix: he tries it with the change and accepts them together (D-2026-12-10-c18d). A phone number that can be tapped to call is such a wish; letting customers create accounts is not: that is a change of its own (`buddy start`), for him to rank.

## Before touching code
1. Read `docs/context.md` (the risk appetite) and the standards that apply (`docs/standards/`). A `must` rule holds in vibe as anywhere: if the fix would break one, stop and say so.
2. Find the cause before you change anything; a fix that hides the symptom is not a fix.

## While you work
- **Small, visible steps**, in proportion to the risk. Show the owner what changed after each one, in their words ("the button is now green and says Save"), not in the code's.
- Keep to what was asked. If it starts to grow (a second thing, a new screen, a new rule, money, data, security, a dependency or a public contract involved), say so: *"this is turning into a feature; shall I make it a change?"* and propose one. The owner decides.
- **Tests may come after the fix but before it is settled.** A fix that changes behaviour gets a regression test, and a new behaviour gets its test; a style or copy tweak does not need one. Say which it is. Run the tests with the project's own command (`npm test`, or the one its README names), never the runner underneath: only the project's command runs without asking the owner.
- **Every commit passes the plugin's commit check**, which refuses a message that breaks its rules. A quick fix is a `fix:` commit whose last paragraph is one line, `Buddy-Fix: <what already states the behaviour it restores>` (the prototype, a criterion, the glossary), and **no `Slice:` trailer**, because it belongs to no change. A small new behaviour is a `feat:` commit with no `Slice:` and no `Buddy-Fix:`: it restores nothing. Name the files you commit; never `git add -A`.
- Do not skip, silence or delete a check to get green. If a check fails, fix the cause.
- **Leave the owner's data alone.** A fix never resets or clears what he made in the test copy (an order, an account) unless he said yes after you told him what would be lost. Tell him only what you really did.

## Settling
Settle **at commit**, or **when the owner asks** how it went (they do not have to say "done"): run `buddy settle`. It reads the commits made without a change, runs the checks and says whether anything deviated.
- When the fix is made but this session cannot commit or settle it (the tool does not allow it), do not ask the owner how to go on: tell them in one line that it is done and that it will be settled at the next commit or when they ask.
- Nothing deviated: tell the owner in one line what changed and that the checks pass. It will show in the digest. Ask nothing.
- Something deviated: say what, in business words, and what you suggest.
  - The checks fail: fix them first.
  - It changed behaviour with no test: write the test now, in a separate `test:` commit.
  - It changed something specified, or grew past a quick fix: offer to document it as a change, even after the fact (`buddy start …`), and let the owner choose.

## What this is not
- Not talking to Dev: in vibe the owner still talks with Buddy.
- A long technical session is better in a separate window (`claude --agent buddy:dev`); say so if the work turns out to be long.

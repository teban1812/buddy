Read this while a change refines, when it departs from a rule of `docs/standards/` or when the standards hold a Definition of Ready (`definition-of-ready.md`).

# Departures from the standards and the Definition of Ready

**Departing from a `must` rule.** Who may depart from a `must` rule, and what the departure then needs, is the library's departure clause in its standards; with none, the owner may depart with an ADR, recorded at once with his reason (`buddy decide ... --departs "<file>: <id>"`). The board and the digest list each departure, and the work goes on.

**Departing from a recommended rule.** A departure from a recommended rule (`should`, `prefer`) is one of the change's assumptions, with its reason.

**The Definition of Ready.** When the standards hold a Definition of Ready (`definition-of-ready.md`, general and the profile's), weigh the change against each item that applies while it refines, and ask the owner for what each needs (the example with numbers, say). The move to ready names each item no program checks that is not met yet: a mandatory one refuses until it is met or the owner departs from it as above; the rest warn. An item whose `Checked by` says Buddy (not the owner) is yours: check it yourself and record it with what you checked (`buddy move <name> ready --met <ids> --checked "<what you checked>"`), never waiting for the owner's word, also while he is away after his go-ahead. The owner's items wait for him (`buddy move <name> ready --met <ids> --by owner`, only after he said so). It adds to the ready rule of Buddy's instructions, never replaces it.

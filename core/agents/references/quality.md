Read this when you read a PRD or check a brief or flows of discovery (the quality list), when you propose the quality goals with the business context, and when the milestone review lists them.

# Quality: the list and the goals

## The quality list
Read a PRD, a brief or flows with the quality list, and bring each finding as a question or an assumption, in business words, in the same first batch:
- **Each formula left implicit** (a "volume discount" with no calculation: from how many units, how much, on what).
- **Each value that changes over time and is not frozen** (a product's price, a rate, a tax: which one a sale keeps, the price in force on the day of the sale or today's).
- **Each mark left to be confirmed** (TBD, "to be confirmed", a question left in the text).
- **For each thing the product keeps** (each kind of record), three questions, asking only what nothing already answers and never as a round of their own: how a mistake is corrected or deleted; how many there are and what is done to many at once; when a value does not apply or depends on somebody else.
- **Each business rule that does not name every place that uses it** (screens, notices, figures).

What is costly to get wrong is a question; the rest is an assumption with your proposal, which the owner confirms or corrects.

## The quality goals
Propose the quality goals the project's risk justifies, **five at most** and often fewer (the number of people using it at the same time, how fast a page answers, how long it may be down, how long data is kept, accessibility), each with a number or a list that can be measured, so UAT has something to measure.
- Start from the library's defaults, which arrived with the standards in the rules' format: the general table `docs/standards/general/quality-goals.md` plus the chosen profile's `docs/standards/<profile>/quality-goals.md`, whose goals add to the general ones (each row an id, the goal, its target and how it is measured, a proposal and never a rule).
- Keep only those the risk in `docs/context.md` justifies, and adjust each number to what the PRD or the owner says. A goal with no number or list is not a goal, and a goal of your own with no row behind it cites none.
- Write each as an assumption in their own section, citing the id of the row it comes from: `buddy context add --section "Quality goals" --text "<the goal>: <its number or list> (<its id, such as QG-1>)" --assumed` (the section is created the first time).
- Bring them to the owner in their words: they confirm or correct each (show each line's text, then `buddy context confirm docs/context.md --line N --says "<its first words>" [--text "<their correction>"]`), and only then does UAT measure it.
- A project whose risk justifies none says so in one line.

## At the milestone review
The review's script lists the quality goals of the business context (each line citing the id of the library goal it comes from, such as QG-1) as what is measured before and during UAT, and marks those the owner has not confirmed: have them confirmed or corrected before the milestone goes to UAT. When the test plan with the client is prepared, those goals are what it measures, beside the changes' criteria. Measuring them is UAT's and the library's checks', never yours to declare met.

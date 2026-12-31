Read this when stage 3 of discovery begins, once every wireframe is agreed.

# Building the prototype

### The prototype
Start only when **every wireframe is agreed** (one that is not is agreed first). Build it from the agreed wireframes, one HTML page per screen, with the **theme the owner chose**, linked where it lives (`<link rel="stylesheet" href="../../design/themes/<chosen>.css">`), never copied (or the brand brief), and the design rules, in `docs/inputs/prototype/`: the one place discovery writes into `docs/inputs/`, because this is the prototype the owner would otherwise hand over, so everything after it is the `intake` skill's. Shape it as intake reads a handed-over prototype:
- **Screens**: one file per screen of the wireframes, each named as the wireframe names it; the links and buttons between them follow the flows, so the main case can be walked from the first screen to the last, with its decisions and error paths.
- **Sample data**: believable and marked as an example (`data-buddy-fake`), never real people's data or names, the interviewees' included. When the real volume is known, show that many, invented (a list of 1,919 is drawn with 1,919, not 37); a list too long to stay fluid shows the real total and one page's worth of rows.
- **Roles and states**: those the flows name, and no others; a role that may not see a screen sees what the flows say (no permission); each state of the main thing is shown where the flows give it. Show each screen with data in **five states** — **with data**, **empty**, **loading**, **error** and **read-only** — each reachable through a role, a switch or the sample data.
- **Words**: only the glossary's terms; what the owner said must not change is marked `data-buddy-zone="fixed"`.
Show it to the owner (open it when the tool has a browser, never required), take their comments, change it and show it again until they agree with it as a draft. Where a comment contradicts a flow or a wireframe, change that too, with them. Never audit a prototype the owner has not seen and agreed.

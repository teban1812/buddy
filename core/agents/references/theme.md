# The theme of the screens

Read this before the first screen of a project is built, whatever path it took. Discovery asks it on its own way (the `discover` skill); every other path asks it here.

## When not to ask
Ask nothing when any of these holds:
- **The library brought no themes**: there is no `docs/design/themes/` folder with a `.css` file.
- **The owner handed over a prototype** (`docs/inputs/prototype/`): it says how the screens look.
- **The owner already chose a theme**, or gave his own look: a line of `docs/context.md`, "Design" in `docs/discovery/flows.md`, or the conversation. A choice not yet written down is written now.
- **The screens already exist**: their look changes only when the owner asks.

## Ask
Ask it with the first costly questions of the change or milestone that builds the first screen, so it is answered before the owner steps away.
1. Let him see them: the library's sample page in `docs/design/themes/` when it brought one; otherwise run `buddy verify theme --sample --out .buddy/theme-sample.html` and give him that file to open.
2. Name each theme with the short description in the comment at the top of its file, say which one you propose and why, and ask which one to use. He may also bring his own look: turn it into a theme as the `discover` skill's `references/design.md` says under "Their own proposal".
3. If he says "your call", take the one you propose.

## Write it down
`buddy context add --section "Constraints" --text "The screens use the theme <name> (docs/design/themes/<name>.css), chosen by the owner"`, in the documentation's language. With that line it is never asked again, and Dev applies it to the first screens.

A base application may ask the owner's permission to edit its theme file: tell him beforehand, in one line, that it puts his theme's colours in the application and can be undone.

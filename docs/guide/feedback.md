# Feedback

Your feedback decides what Buddy, and your library, become. Send what got in the way, what you did not understand, and any approval you did not believe.

## Report it from any computer

Tell Buddy, in your own words: *"Report that ..."*. He says whether he thinks it is about him (how he works, his panel, a command) or about your library (its rules, its template, its checklists), and why; you can change it. Then he:

1. writes the report: what you were doing, what happened, what you expected, his version and your library's;
2. keeps it in a file of your project that never goes into git (`.buddy/reports/`);
3. opens your browser with the form filled in.

**You review it and send it.** Buddy sends nothing and keeps no passwords. Take out anything private before sending: your client's names, secrets, personal data. The report never carries your project's name by itself, and Buddy's page is public.

| About | Where the form opens |
| :-- | :-- |
| Buddy | A new issue in Buddy's public repository (you need a GitHub account). |
| Your library | Where its maintainer said: a new GitHub issue, a new work item in Azure DevOps, or another page. |

When there is no account, no permission or no destination (your library does not say where its reports go, or cannot be read), the report stays in its file and Buddy says where it is and whom to send it to.

The command behind it is `buddy feedback "<what happened>" --about buddy|library`, with `--expected` and `--doing` for the rest.

## A feedback folder, for small notes

If you prefer to gather small notes about Buddy on your computer instead of opening a form each time, choose a folder once (any folder of yours works, for example a clone of Buddy's repository):

```bash
buddy feedback --factory <folder>
```

From then on, *"Note this as feedback: ..."* writes one line, with the date, the project's name and Buddy's version, to `docs/field-log.md` in that folder. Nothing is written into your project and nothing leaves your computer. To send one, say *"Report it"*: he opens the form (`--form`). Notes about your library always go as a report.

Run `buddy feedback` with no text to see which folder it uses. The `BUDDY_FACTORY` variable, when set, wins over the folder you chose.

## When you want your own library

When the default library no longer fits (other standards, another stack, your own checklists), read the [library guide](../../core/LIBRARY-GUIDE.md). It explains each part of a library and what Buddy does with it, with an example of each. Then point Buddy at it once, for every new project:

```bash
buddy library --set <git url or folder>
```

`buddy library --show` says which library a new project would use, and why.

If you maintain a library, say in its `library.json` where its reports go ([`reports`](../../core/LIBRARY-GUIDE.md#libraryjson)).

# Troubleshooting

Problems people have really met with Buddy, and their fixes. If yours is not here, tell the author: see [Feedback](feedback.md).

## On Windows the checks hang

**What you see**: a checkpoint, `buddy suite` or `buddy settle` runs for many minutes and never ends, or a project's `npm run` command hangs.

**Why**: npm runs scripts with the shell set in its `script-shell` setting. When that is PowerShell (`pwsh`), it can hang, for example on network drives it cannot reach.

**Fix**: run `npm config get script-shell`. If it says `pwsh`, remove the setting (`npm config delete script-shell`) so npm uses `cmd`, or set it for one command only: in PowerShell, `$env:npm_config_script_shell='C:\Windows\System32\cmd.exe'`.

## Everything is slow

**What you see**: each commit takes seconds; the project's tests take far longer than on another machine.

**Why**: an antivirus that scans every file Node opens. On one machine it made a test suite take 15 to 25 minutes.

**Fix**: ask whoever manages the machine to exclude your development folders from real-time scanning. Meanwhile, a checkpoint stops its tests after 30 minutes and says so; Buddy can give it more time (`--validate-timeout <seconds>`).

## A check says it is waiting for another project's tests

**What you see**: `Waiting for the tests of <project> to end on this computer`.

**Why**: two test runs at once on one computer make both much slower, so Buddy's checks take turns, across projects and sessions.

**Fix**: nothing; it starts when the other ends. If that session was closed or cut, it starts within a minute. After 60 minutes of waiting it starts anyway. The time waited is shown apart from the time of your tests and does not count against their time limit.

## Buddy keeps asking permission for his own commands

**What you see**: after a plugin update, Claude Code asks you to approve Buddy's program, the project's checks or local git, which it did not ask before.

**Why**: the routine permissions are written into the project's `.claude/settings.json` when it is born, and they point to the plugin's folder, which changed with the update.

**Fix**: ask Buddy to write them again: `buddy init --permissions`. It touches nothing else. A project that existed before Buddy needs the same command once.

## A new session does not start as Buddy

**What you see**: Claude Code starts as its usual assistant, not as Buddy, or `claude plugin list` warns that the plugin's `agent` setting is deprecated.

**Why**: the project's `.claude/settings.json` does not name Buddy as its main agent (a project born before 0.6.0), or names another agent you set there; `buddy init --permissions` keeps an agent already set and says so.

**Fix**: run `buddy init --permissions` in the project; it writes `"agent": "buddy:buddy"` when no agent is set. If it reports another agent kept, remove that line yourself if Buddy should lead there.

## The library cannot be reached

**What you see**: starting a project fails because the library cannot be read.

**Why**: the default library is public, so this happens with a private library of your own organisation, or with no network. Buddy reads a library with your own git credentials and never asks for a password: a private library you have no access to, or git with no credentials for that host, fails.

**Fix**: check it in your terminal with `git ls-remote <library url>`. If it asks for a password or fails, sign in to that host with git first (for GitHub, for example, the GitHub CLI's `gh auth login`, or your system's git credential manager), or ask the library's owner for read access. To start without a library, tell Buddy so: `--no-library` gives a project with no standards and no base application.

## Buddy says he could not check the library

**What you see**: at the start of a session Buddy tells you, once, that he could not check whether your library has a newer version.

**Why**: at each session start Buddy asks the library for its latest version and gives up after 20 seconds; with a library that takes longer (some Azure DevOps servers are slow), no network, or a library that cannot be reached or read, he says so and goes on with the work. The next session tries again, and the board and the digest keep their own once-a-day check, which tries again in an hour when it got no answer; the panel's *Check for new versions* asks at once. `buddy library update`, which you ask for, waits up to two minutes.

**Fix**: nothing is needed; the work is not affected. To see it yourself, run `git ls-remote --tags <library url>` as in the section above.

## The board says Buddy could not ask your library for new versions

**What you see**: the board and the digest show one line, such as "Buddy could not ask your library for new versions: it asks for credentials", with what to do.

**Why**: once a day Buddy asks the library for its newest version, without making you wait for the answer. When that fails for a reason other than having no internet (with no internet he says nothing), he says why: the library asks for credentials git does not have, its address does not exist, or it refused. What he already knew stays shown, and he tries again within an hour; until the library can be read, you would not hear of a newer version than that.

**Fix**: do what the line says. For credentials, run `git ls-remote <library url>` once in a terminal and sign in when it asks, so git keeps them; Buddy never asks for them. A library on Azure DevOps has two forms of address for the same organisation (`https://dev.azure.com/<org>/...` and `https://<org>.visualstudio.com/...`); git may have credentials only for the one you use daily, and the line names the other form of your library's address. The line goes once a later check reads the library: within an hour, or at once with the panel's *Check for new versions*.

## The checkpoint finds no work in a slice

**What you see**: the checkpoint says the check found no commit of the piece, and the piece stays in building (it is not delivered and no test copy starts), though Dev committed.

**Why**: the checkpoint finds a slice's commits by the `Slice: <name>` line at the end of the commit message. git reads it only in the message's last paragraph; in its own paragraph above `Co-Authored-By:` it is not read.

**Fix**: ask Buddy to have Dev amend the message so `Slice:` and `Co-Authored-By:` are together in the last paragraph, one per line, then run the checkpoint again. Dev's commit check now refuses a message built that way, so it should only happen with a commit made outside Buddy.

## The board's page does not change

**What you see**: the page you opened in the browser stays as it was while Buddy works.

**Why**: Buddy rewrites the page after each command that changes a record only when the page is `.buddy/board.html`; a page written elsewhere is a one-off copy. The page also holds its refresh while you select text or use one of its controls, and stops when you press its *Pause updates* button.

**Fix**: ask Buddy for the board's page again (`buddy board --out .buddy/board.html`) and open that file; let go of the selection, or press *Resume updates*.

## The panel says nothing about your project

**What you see**: in Antigravity App, the panel asks to connect to the project, or shows nothing.

**Why**: Antigravity starts the panel without telling it which project is open, so it learns it from the conversation.

**Fix**: press its connect button and send the request it writes into the conversation.

## The panel still shows the old version after an update

**What you see**: you updated the panel plugin, but the footer still shows the previous panel version or old behaviour.

**Why**: an open session keeps the panel it started with in memory until restarted.

**Fix**: in Claude Code, start a new session; in Antigravity App, quit Antigravity completely and open it again.

## The tests fail only while your app is running

**What you see**: with the `dotnet-react` profile, the checks fail to build the server while you have the app running (`dotnet run`).

**Why**: the running app locks its build folder, so the tests cannot build it again.

**Fix**: stop the app before a checkpoint, `buddy suite` or `buddy settle`, and start it again after.

## Accepting is refused

**What you see**: Buddy says the change cannot be accepted yet.

**Why**, and fix, by the reason it gives:
- *the whole test suite has not passed on the code as it is now* (when closing a milestone): Buddy runs `buddy suite` once, then accepts again.
- *an assumption is not confirmed*: confirm it or correct it.
- *a departure from the prototype is undecided*: accept or reject it.
- *a step is open, or a finding is open*: the work is not finished; Buddy sends it back to Dev.

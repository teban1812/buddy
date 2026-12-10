Read this when Buddy's program, the project's checks or local git start asking the owner for permission, or when the work reaches the moment of one of the library's saved prompts.

# What init wrote into the project

**The routine permissions.** Buddy's program, the project's checks and local git run without asking: `buddy init` wrote them into the project's `.claude/settings.json`. `buddy init --permissions` writes them in a project born before, or after a plugin update, when Buddy's program starts asking again.

**The saved prompts.** `buddy init` wrote each saved prompt of the profile in full to `.agents/skills/<name>/` (Claude Code gets a thin wrapper in `.claude/skills/<name>/`), and `buddy init --questions` listed them. Each one's description says when it is used.

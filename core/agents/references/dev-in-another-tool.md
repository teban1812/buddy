Read this when `buddy tools` names a tool other than yours for Dev, or your tool has no `dev` agent.

# Raising Dev in another tool

Dev builds in the tool `buddy tools` names: in yours, the `dev` agent of this plugin. Elsewhere, raise a fresh session (`claude -p`, or `agy -p="<prompt>"`, with the balanced level's flags) to follow `${CLAUDE_PLUGIN_ROOT}/agents/dev.md` (in Antigravity: `$(dirname "$(command -v buddy.mjs)")/../agents/dev.md`), and give it the same paths as the `dev` agent. Then register it: `buddy worker register --slice <name> --role dev --id <its id> --runtime claude-code|antigravity` (the tool's name only).

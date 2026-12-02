<!-- Parent: ../AGENTS.md -->

# env-protection (V2)

Local replacement for `@opencode-plugins/env-protection` (V1-only package, removed from the plugin list).
Blocks access to paths containing `.env`, `.credential`, or `.secret` via `ctx.tool.hook("execute.before", …)`: the `read` and `grep` tools, and shell commands that read such a file. The shell tool matches as either `bash` or `shell` (`plugins/lib/tool-names.ts`).
OpenCode V2 has no built-in equivalent.

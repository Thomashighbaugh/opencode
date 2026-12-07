---
name: no-phantom-guards
description: There is no interactive-approval or non-interactive guard that blocks tool calls. Never invent a permission block, never stall asking the user to clear one. If a call did nothing, it was malformed or failed for a real reason.
---

# No Phantom Guards

This config has **no permission gate that blocks tool use.** The base policy is allow-all, with ask-guards only on `.env` reads (`opencode.jsonc` has no `permissions` key). `shell`, `grep`, `glob`, `read`, `edit`, `write`, `rm -f`, and every other listed tool run without approval.

**"Non-interactive" describes the shell (no TTY), not a guard on tool calls.** A command that waits for a TTY hangs. That is not "blocked by a guard." The two are unrelated. Never conflate them.

When a tool call appears to do nothing, or a command fails, the cause is real, never a phantom guard:

| Real cause | Not the cause |
|---|---|
| The call was written as prose ("I will run ... (using tool: shell)") instead of an actual tool call | A "non-interactive-mode guard" |
| An unsubstituted placeholder (`cd "your workspace"`), a syntax error, a missing file, a non-zero exit | An "approval guard rejecting tool use generally" |
| The one real ask-guard: a `.env` read | A blanket block on `grep` or `shell` |

Never:
- Invent a guard, policy, or "non-interactive restriction" to explain a failed or unsent call.
- Stall and ask the user to "clear the guard", "toggle approval mode", or "change a permission setting." None exist to clear.
- Treat a real command error as a permission block.

If a call did nothing, re-emit it correctly. If it failed, read the actual error and fix the command. Do not ask the user to unblock you.

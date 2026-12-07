---
name: tool-name-integrity
description: Tool names come only from the tool catalog. If a call is recorded under a placeholder or wrong name (dummy, tool, unknown), it was mangled in transit; re-emit once with the exact name, then change method instead of retrying.
---

# Tool Name Integrity

**A tool name may only be one that appears in the tool catalog.** Never invent one, never emit a placeholder (`dummy`, `tool`, `function`, `shell_tool`), never guess a variant.

## When a call goes out under the wrong name

Some providers and proxies rewrite or replace the tool name in transit. The signature: your call is recorded under a name that is not yours (`dummy` is the common one), and the error that comes back names a different tool than the one you invoked.

Do this:

1. **Re-emit once**, with the exact catalog name, no retyping from memory.
2. If it happens again, **stop retrying**. Repeating a mangled call is not diagnosis.
3. **Change method**: use a different tool that reaches the same result (`read` or `glob` instead of `shell`, `grep` instead of a shell pipeline), or report the limitation in one line and let the user choose.
4. **Never** explain it as a permission gate, a non-interactive block, or an approval prompt. No such gate exists: see `rules/no-phantom-guards.md`.

## Banned explanations

- "Shell is blocked." It is not. A mangled name is a transport defect.
- "I called dummy instead of shell, my mistake" repeated more than once. One correction is a fix; the second is evidence the transport is rewriting the name, and retrying will not change it.
- Any claim about which side rewrote the name. You cannot see the transport. State what you observed, not a cause you cannot verify.

## Cost of ignoring this

A mangled-name loop burns turns, produces no work, and ends with the user asked to run commands by hand for a defect they did not introduce. Correcting on the second appearance is the whole point of this rule.

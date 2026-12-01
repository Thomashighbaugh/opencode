/**
 * tool-names.ts: shared tool-name matching for execute.before/after hooks.
 *
 * The host records shell calls as either `bash` or `shell`, depending on the
 * session (opencode.db, 2026-12-01: 26,419 `bash`, 27,271 `shell`). A guard
 * that matches only one name is inert in roughly half the sessions. Every hook
 * that cares about shell commands goes through isShellTool().
 *
 * Not a plugin: this directory has no index.ts and is not listed in
 * opencode.jsonc `plugins`.
 */

export const SHELL_TOOLS: ReadonlySet<string> = new Set(["bash", "shell"])

export function isShellTool(name: unknown): boolean {
  return SHELL_TOOLS.has(String(name ?? "").toLowerCase())
}

/** The command string of a shell tool call, or null when absent. */
export function shellCommand(input: unknown): string | null {
  const command = (input as { command?: unknown } | undefined)?.command
  return typeof command === "string" ? command : null
}

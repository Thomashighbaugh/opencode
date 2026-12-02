/**
 * env-protection: server entrypoint (OpenCode 2).
 *
 * Local replacement for `@opencode-plugins/env-protection` (which only ships V1
 * hooks). Blocks access to .env/.credential/.secret paths through:
 *   - the `read` tool (filePath / path)
 *   - the `grep` tool (path / include)
 *   - shell commands (`bash` or `shell`) whose segment starts with a reading
 *     command (cat, head, grep, source, ...) and names a protected path
 *
 * Shell matching is a heuristic, not a parser. It closes the obvious
 * `cat .env` bypass; it does not claim to stop every way a shell can read a file.
 */

import { isShellTool, shellCommand } from "../lib/tool-names.ts"

const PROTECTED = [".env", ".credential", ".secret"]
const MESSAGE = "Do not read .env files"

const READERS = new Set([
  "cat", "bat", "less", "more", "head", "tail", "grep", "rg", "ag", "awk", "sed",
  "cut", "sort", "uniq", "xxd", "od", "strings", "base64", "source", ".", "cp",
  "nl", "tac", "diff", "jq", "yq",
])

function mentionsProtected(text: string): boolean {
  const lower = text.toLowerCase()
  return PROTECTED.some((name) => lower.includes(name))
}

/** True when some command segment starts with a reader and names a protected path. */
export function shellReadsProtected(command: string): boolean {
  for (const segment of command.split(/;|&&|\|\||\||\n/)) {
    const words = segment.trim().split(/\s+/).filter(Boolean)
    while (words.length && (words[0] === "sudo" || /^[A-Za-z_][A-Za-z0-9_]*=/.test(words[0]!))) words.shift()
    const head = (words[0] ?? "").replace(/^.*\//, "")
    if (READERS.has(head) && words.slice(1).some(mentionsProtected)) return true
    // Input redirection from a protected file: `while read l; do ...; done < .env`
    const redirect = /(?<!<)<\s*([^\s<]+)/.exec(segment)
    if (redirect && mentionsProtected(redirect[1]!)) return true
  }
  return false
}

export default {
  id: "env-protection",
  async setup(ctx: any) {
    await ctx.tool.hook("execute.before", (event: any) => {
      const tool = String(event.tool).toLowerCase()
      const input = (event.input ?? {}) as Record<string, unknown>

      if (tool === "read") {
        const target = String(input.filePath ?? input.path ?? "")
        if (target && mentionsProtected(target)) throw new Error(MESSAGE)
        return
      }

      if (tool === "grep") {
        const targets = [input.path, input.include].filter((v): v is string => typeof v === "string")
        if (targets.some(mentionsProtected)) throw new Error(MESSAGE)
        return
      }

      if (isShellTool(tool)) {
        const command = shellCommand(input)
        if (command && shellReadsProtected(command)) throw new Error(MESSAGE)
      }
    })
  },
}

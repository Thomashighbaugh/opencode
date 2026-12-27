import { execFile } from "node:child_process"
import { promisify } from "node:util"
import { readFile, lstat, realpath } from "node:fs/promises"
import path from "node:path"
import { z } from "zod/v4"
import type { ToolDefinition } from "./types"

const run = promisify(execFile)
const ROOT = "/etc/nixos/external/mandir"
const checks = {
  fmt: ["cargo", ["fmt", "--all", "--", "--check"]],
  design: ["./scripts/design-lint.sh", []],
  docs: ["./scripts/docs-drift.py", []],
  panic: ["./scripts/panic-ratchet.sh", []],
  size: ["./scripts/file-size-gate.sh", []],
  diff: ["git", ["diff", "--check"]],
} as const

async function checkDiff(): Promise<string> {
  const diagnostics: string[] = []
  const canonicalRoot = await realpath(ROOT)
  for (const args of [["diff", "--check"], ["diff", "--cached", "--check"]]) {
    try {
      const { stdout, stderr } = await run("git", args, { cwd: ROOT })
      diagnostics.push(stdout, stderr)
    } catch (error) {
      const failure = error as { stdout?: string; stderr?: string; message?: string }
      diagnostics.push(failure.stdout ?? "", failure.stderr ?? failure.message ?? "git diff failed")
    }
  }
  try {
    const { stdout } = await run("git", ["ls-files", "--others", "--exclude-standard", "-z"], { cwd: ROOT })
    for (const name of stdout.split("\0").filter(Boolean)) {
      const file = path.resolve(ROOT, name)
      if (!file.startsWith(`${ROOT}/`)) continue
      try {
        if (!(await lstat(file)).isFile()) continue
        const canonicalFile = await realpath(file)
        if (!canonicalFile.startsWith(`${canonicalRoot}/`)) {
          diagnostics.push(`${name}: resolves outside Mandir root; skipped`)
          continue
        }
        const data = await readFile(canonicalFile)
        if (data.includes(0)) continue
        const text = data.toString("utf8")
        text.split("\n").forEach((line, index) => {
          if (/[ \t]+$/.test(line)) diagnostics.push(`${name}:${index + 1}: trailing whitespace`)
        })
      } catch (error) {
        diagnostics.push(`${name}: cannot scan untracked file (${String(error)})`)
      }
    }
  } catch (error) {
    diagnostics.push(`cannot list untracked files: ${String(error)}`)
  }
  return diagnostics.filter(Boolean).join("\n") || "diff: passed"
}

const tool: ToolDefinition<{ check: keyof typeof checks }> = {
  name: "mandir-static-check",
  description: "Run one fixed non-compiling static check in the Mandir repository.",
  input: z.object({
    check: z.enum(["fmt", "design", "docs", "panic", "size", "diff"]),
  }),
  async execute({ check }) {
    if (check === "diff") return { content: await checkDiff() }
    const [command, args] = checks[check]
    try {
      const { stdout, stderr } = await run(command, [...args], {
        cwd: ROOT,
        timeout: 120_000,
        maxBuffer: 1024 * 1024,
      })
      return { content: `${stdout}${stderr}` || `${check}: passed` }
    } catch (error) {
      const failure = error as { message?: string; stdout?: string; stderr?: string }
      return {
        content: `${failure.stdout ?? ""}${failure.stderr ?? ""}${failure.message ?? "check failed"}`,
      }
    }
  },
}

export default tool

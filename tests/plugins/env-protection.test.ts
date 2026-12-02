import { describe, expect, test, vi } from "vitest"

import plugin from "../../plugins/env-protection/index"

async function getBeforeHook() {
  let hook: ((event: any) => void | Promise<void>) | undefined
  const ctx = {
    tool: {
      hook: vi.fn(async (name: string, fn: any) => {
        if (name === "execute.before") hook = fn
      }),
    },
  }
  await plugin.setup(ctx)
  expect(hook).toBeTypeOf("function")
  return hook!
}

describe("env-protection plugin", () => {
  test("registers execute.before hook", async () => {
    const ctx = { tool: { hook: vi.fn(async () => {}) } }
    await plugin.setup(ctx)
    expect(ctx.tool.hook).toHaveBeenCalledWith("execute.before", expect.any(Function))
  })

  test("allows unrelated tools and harmless shell commands", async () => {
    const hook = await getBeforeHook()
    expect(() => hook({ tool: "write", input: { path: "/app/.env" } })).not.toThrow()
    expect(() => hook({ tool: "bash", input: { command: "git status --short" } })).not.toThrow()
    expect(() => hook({ tool: "shell", input: { command: "echo done > out.txt" } })).not.toThrow()
    expect(() => hook({ tool: "shell", input: { command: "python3 - <<'PY'\nprint(1)\nPY" } })).not.toThrow()
  })

  test("blocks shell reads of protected files under both tool names", async () => {
    const hook = await getBeforeHook()
    for (const tool of ["bash", "shell", "SHELL"]) {
      expect(() => hook({ tool, input: { command: "cat .env" } })).toThrow("Do not read .env files")
    }
    expect(() => hook({ tool: "shell", input: { command: "cd /app && head -5 config/.env.local" } })).toThrow()
    expect(() => hook({ tool: "shell", input: { command: "FOO=1 sudo /bin/cat secrets.secret" } })).toThrow()
    expect(() => hook({ tool: "shell", input: { command: "while read l; do echo $l; done < .env" } })).toThrow()
  })

  test("blocks the grep tool on protected paths", async () => {
    const hook = await getBeforeHook()
    expect(() => hook({ tool: "grep", input: { pattern: "KEY", path: "/app/.env" } })).toThrow()
    expect(() => hook({ tool: "grep", input: { pattern: "KEY", include: "*.env" } })).toThrow()
    expect(() => hook({ tool: "grep", input: { pattern: "KEY", path: "/app/src" } })).not.toThrow()
  })

  test("allows reads outside protected names", async () => {
    const hook = await getBeforeHook()
    expect(() => hook({ tool: "read", input: { filePath: "/app/src/config.ts" } })).not.toThrow()
  })

  test("blocks .env reads", async () => {
    const hook = await getBeforeHook()
    expect(() => hook({ tool: "read", input: { filePath: "/app/.env" } })).toThrow("Do not read .env files")
  })

  test("blocks .env variants case-insensitively", async () => {
    const hook = await getBeforeHook()
    expect(() => hook({ tool: "read", input: { filePath: "/app/.ENV.local" } })).toThrow()
    expect(() => hook({ tool: "read", input: { path: "/app/credentials.json.secret" } })).toThrow()
  })

  test("ignores missing path", async () => {
    const hook = await getBeforeHook()
    expect(() => hook({ tool: "read", input: {} })).not.toThrow()
  })
})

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

  test("allows non-read tools", async () => {
    const hook = await getBeforeHook()
    expect(() => hook({ tool: "bash", input: { command: "cat .env" } })).not.toThrow()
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

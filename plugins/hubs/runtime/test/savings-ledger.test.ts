import { describe, expect, test } from "bun:test"
import { mkdtempSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"

import { OptimizerStore } from "../src/db/store.ts"
import { compressShellOutput } from "../src/compress.ts"
import { replaceResultText, resultText } from "../src/text.ts"

/**
 * Regression set for the "saved 0 tok" sidebar metric.
 *
 * Two independent faults produced it: V2 tool results carry content as an array
 * of parts (so the string-only read saw an empty string and nothing was ever
 * compressed or logged), and the sidebar read a 24-hour window filtered by
 * session (so a session older than a day reported 0 however much it saved).
 */

describe("tool result text", () => {
  test("reads array-form content, which is what V2 tools return", () => {
    const result = { content: [{ type: "text", text: "hello " }, { type: "text", text: "world" }] }
    expect(resultText(result)).toBe("hello world")
  })

  test("reads plain string content", () => {
    expect(resultText({ content: "plain" })).toBe("plain")
  })

  test("falls back to structured output only when there is no content", () => {
    expect(resultText({ output: "structured" })).toBe("structured")
  })

  test("rewrites an all-text result", () => {
    const result = { content: [{ type: "text", text: "a".repeat(9000) }, { type: "text", text: "b" }] }
    expect(replaceResultText(result, "short")).toBe(true)
    expect(resultText(result)).toBe("short")
  })

  test("refuses to rewrite a result carrying a file part", () => {
    const result = { content: [{ type: "text", text: "x" }, { type: "file", uri: "u", mime: "m" }] }
    expect(replaceResultText(result, "y")).toBe(false)
    expect(resultText(result)).toBe("x")
  })
})

describe("savings ledger", () => {
  test("prepare creates the store and reports its path", async () => {
    const dir = mkdtempSync(join(tmpdir(), "hubs-runtime-"))
    const store = new OptimizerStore(dir)
    const info = await store.prepare()
    expect(info.ok).toBe(true)
    expect(info.db).toBe(join(dir, "runtime.db"))
    store.close()
  })

  test("savingsForSession is scoped by session, not by age", async () => {
    const dir = mkdtempSync(join(tmpdir(), "hubs-runtime-"))
    const store = new OptimizerStore(dir)
    await store.prepare()
    const tenDaysAgo = Math.floor(Date.now() / 1000) - 10 * 86_400
    store.logSavings({ type: "compression", tokens: 500, costUsd: 0, sessionID: "ses_old", detail: "x", createdAt: tenDaysAgo })
    store.logSavings({ type: "compression", tokens: 7, costUsd: 0, sessionID: "ses_new", detail: "y", createdAt: Math.floor(Date.now() / 1000) })

    const rows = store.savingsForSession("ses_old")
    expect(rows.length).toBe(1)
    expect(rows[0].tokens).toBe(500)
    expect(store.savingsForSession("ses_missing")).toEqual([])
    store.close()
  })

  test("the day window still hides old rows, which is why the sidebar no longer uses it", async () => {
    const dir = mkdtempSync(join(tmpdir(), "hubs-runtime-"))
    const store = new OptimizerStore(dir)
    await store.prepare()
    store.logSavings({
      type: "compression",
      tokens: 500,
      costUsd: 0,
      sessionID: "ses_old",
      detail: "x",
      createdAt: Math.floor(Date.now() / 1000) - 10 * 86_400,
    })
    expect(store.savings(1).length).toBe(0)
    expect(store.savings(30).length).toBe(1)
    store.close()
  })
})

describe("end-to-end saving", () => {
  test("array-form content compresses and reaches the ledger", async () => {
    const dir = mkdtempSync(join(tmpdir(), "hubs-runtime-"))
    const store = new OptimizerStore(dir)
    await store.prepare()

    // Exactly what a V2 builtin tool hands the after-hook: content is an array
    // of parts, not a string.
    const raw = Array.from({ length: 400 }, (_, i) => `step ${i}: compiling module ${i} ... ok`).join("\n")
    const result = { content: [{ type: "text", text: raw }] }

    const before = resultText(result)
    const { text, savedChars } = compressShellOutput(before)
    expect(before.length).toBeGreaterThan(8192)
    expect(savedChars).toBeGreaterThan(0)
    expect(replaceResultText(result, text)).toBe(true)

    store.logSavings({
      type: "compression",
      tokens: Math.floor(savedChars / 4),
      costUsd: 0,
      sessionID: "ses_e2e",
      detail: `output ${before.length} -> ${text.length} chars`,
      createdAt: Math.floor(Date.now() / 1000),
    })

    const rows = store.savingsForSession("ses_e2e")
    expect(rows.length).toBe(1)
    expect(rows[0].tokens).toBe(Math.floor(savedChars / 4))
    expect(resultText(result).length).toBeLessThan(before.length)
    store.close()
  })
})

describe("cumulative session totals", () => {
  test("buffers writes made before the lazy open settles", async () => {
    const dir = mkdtempSync(join(tmpdir(), "hubs-runtime-"))
    const store = new OptimizerStore(dir)
    // Logged synchronously, before the async open has finished.
    store.logSavings({ type: "compression", tokens: 10, costUsd: 0, sessionID: "ses_buf", detail: "a", createdAt: 1 })
    store.logSavings({ type: "compression", tokens: 15, costUsd: 0, sessionID: "ses_buf", detail: "b", createdAt: 2 })
    await store.ready()
    // A third write after the open must not be lost either.
    store.logSavings({ type: "compression", tokens: 25, costUsd: 0, sessionID: "ses_buf", detail: "c", createdAt: 3 })
    const total = store.savingsTotalForSession("ses_buf")
    expect(total.tokens).toBe(50)
    expect(total.events).toBe(3)
    store.close()
  })

  test("aggregates past the 500-row list cap", async () => {
    const dir = mkdtempSync(join(tmpdir(), "hubs-runtime-"))
    const store = new OptimizerStore(dir)
    await store.ready()
    for (let i = 0; i < 600; i++) {
      store.logSavings({ type: "compression", tokens: 1, costUsd: 0, sessionID: "ses_big", detail: "x", createdAt: i })
    }
    // Still capped for the list…
    expect(store.savingsForSession("ses_big").length).toBe(500)
    // …but the cumulative total sees every row.
    expect(store.savingsTotalForSession("ses_big").tokens).toBe(600)
    store.close()
  })

  test("counts only the four types that remove tokens from context", async () => {
    const dir = mkdtempSync(join(tmpdir(), "hubs-runtime-"))
    const store = new OptimizerStore(dir)
    await store.ready()
    store.logSavings({ type: "compression", tokens: 100, costUsd: 0, sessionID: "ses_types", detail: "", createdAt: 1 })
    store.logSavings({ type: "delta_compression", tokens: 50, costUsd: 0, sessionID: "ses_types", detail: "", createdAt: 2 })
    store.logSavings({ type: "meta-large-output", tokens: 9999, costUsd: 0, sessionID: "ses_types", detail: "", createdAt: 3 })
    store.logSavings({ type: "decision_extracted", tokens: 777, costUsd: 0, sessionID: "ses_types", detail: "", createdAt: 4 })
    const total = store.savingsTotalForSession("ses_types")
    expect(total.tokens).toBe(150)
    expect(total.events).toBe(2)
    store.close()
  })
})

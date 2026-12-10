import { describe, it, expect, beforeEach, afterEach } from "vitest"
import * as fs from "fs"
import * as os from "os"
import * as path from "path"

import promptCompiler from "../../tools/prompt-compiler"

/**
 * prompt-compiler runs on every subagent dispatch (plugins/hooks/hooks.ts wraps
 * the Task prompt through it), so a rewrite here changes what every agent is
 * asked to do. These cases pin the property that matters: the compiled prompt
 * must still mean the same thing. Compression that renumbers a sequence or
 * relabels a sentence is corruption, not optimisation.
 */

let dir: string
beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "prompt-compiler-"))
})
afterEach(() => {
  fs.rmSync(dir, { recursive: true, force: true })
})

const compile = async (args: any): Promise<any> =>
  JSON.parse((await promptCompiler.execute({ ...args }, { directory: dir } as any)).content)

describe("prompt-compiler", () => {
  it("leaves narrative instructions intact", async () => {
    const prompt = [
      "Fix the parser bug.",
      "",
      "First, read the tokenizer. Next, reproduce the failure. Then patch the branch that drops the trailing token. Finally, run the tests.",
      "",
      "The goal is a parser that stops losing the last token.",
    ].join("\n")
    const r = await compile({ prompt })
    expect(r.compiled).toContain("First, read the tokenizer")
    expect(r.compiled).toContain("Then patch the branch")
    expect(r.compiled).toContain("The goal is a parser")
    // No invented numbering and no relabelled sentence.
    expect(r.compiled).not.toMatch(/^\d\.\s/m)
    expect(r.compiled).not.toContain("TASK:")
  })

  it("collapses runs of blank lines", async () => {
    const r = await compile({ prompt: "a\n\n\n\n\nb" })
    expect(r.compiled).toBe("a\n\nb")
  })

  it("strips an Agent_Prompt block from prose", async () => {
    const prompt = "Real task here.<Agent_Prompt>role definition boilerplate</Agent_Prompt>"
    const r = await compile({ prompt })
    expect(r.compiled).toBe("Real task here.")
    expect(r.stages).toContain("boilerplate-stripped")
  })

  it("keeps an Agent_Prompt block that appears inside a fenced code example", async () => {
    const prompt = "Show me this shape:\n\n```html\n<Agent_Prompt>example</Agent_Prompt>\n```\n\nThen explain it."
    const r = await compile({ prompt })
    expect(r.compiled).toContain("<Agent_Prompt>example</Agent_Prompt>")
    expect(r.compiled).toContain("Then explain it.")
  })

  it("reports honest token counts and savings", async () => {
    const prompt = "x".repeat(400)
    const r = await compile({ prompt })
    expect(r.originalTokens).toBe(100)
    expect(r.compiledTokens).toBe(100)
    expect(r.savedTokens).toBe(0)
    expect(r.savingsPercent).toBe(0)
  })

  it("does not scope a file when scopeFiles is false", async () => {
    const f = path.join(dir, "big.ts")
    fs.writeFileSync(f, Array.from({ length: 400 }, (_, i) => `line${i}`).join("\n"))
    const prompt = "Review this:\n\n```ts\n" + fs.readFileSync(f, "utf-8") + "\n```"
    const r = await compile({ prompt, filePaths: ["big.ts"], scopeFiles: false })
    expect(r.compiled).toContain("line399")
  })

  it("scopes a large file dump in a code block and marks the omission", async () => {
    const f = path.join(dir, "big.ts")
    fs.writeFileSync(f, Array.from({ length: 600 }, (_, i) => `line${i}`).join("\n"))
    const prompt = "Review this:\n\n```ts\n// big.ts\n" + fs.readFileSync(f, "utf-8") + "\n```"
    const r = await compile({ prompt, filePaths: ["big.ts"], skipBoilerplate: false })
    expect(r.compiled).toContain("lines omitted by prompt compiler")
    expect(r.compiled.length).toBeLessThan(prompt.length)
  })

  it("leaves a small file dump alone", async () => {
    const f = path.join(dir, "small.ts")
    fs.writeFileSync(f, "export const a = 1\n")
    const prompt = "Review:\n\n```ts\n" + fs.readFileSync(f, "utf-8") + "\n```"
    const r = await compile({ prompt, filePaths: ["small.ts"], skipBoilerplate: false })
    expect(r.compiled).toContain("export const a = 1")
    expect(r.compiled).not.toContain("omitted")
  })

  it("appends a JSON output contract for a known agent type", async () => {
    const r = await compile({ prompt: "Review the diff.", agentType: "code-reviewer" })
    expect(r.compiled).toContain("Expected Output")
    expect(r.compiled).toContain('"verdict"')
  })

  it("rejects an empty prompt", async () => {
    const r = await compile({ prompt: "" })
    expect(r.success).toBe(false)
    expect(r.error).toMatch(/prompt required/)
  })
})

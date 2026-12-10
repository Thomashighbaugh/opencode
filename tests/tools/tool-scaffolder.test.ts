import { describe, it, expect, beforeEach, afterEach } from "vitest"
import * as fs from "fs"
import * as os from "os"
import * as path from "path"

import toolScaffolder from "../../tools/tool-scaffolder"

/**
 * The scaffolder's contract is "the generated file is a valid tool". Nothing
 * checked that: the only coverage was the shape of the scaffolder's own file.
 * These cases generate into a temp project and then validate the output with
 * the tool's own validator, plus the properties the registration depends on.
 */

let root: string
beforeEach(() => {
  root = fs.mkdtempSync(path.join(os.tmpdir(), "scaffolder-"))
})
afterEach(() => {
  fs.rmSync(root, { recursive: true, force: true })
})

const run = async (args: any): Promise<any> =>
  JSON.parse((await toolScaffolder.execute({ ...args }, { directory: root } as any)).content)

describe("tool-scaffolder", () => {
  it("generates a TypeScript tool at the documented path", async () => {
    const r = await run({
      action: "generate",
      name: "my-tool",
      description: "Does a thing",
      language: "typescript",
      scope: "project",
      params: JSON.stringify([{ name: "target", type: "string", required: true, description: "Where" }]),
    })
    expect(r.ok).toBe(true)
    const expected = path.join(root, ".opencode", "plugins", "my-tool", "index.ts")
    expect(r.path).toBe(expected)
    expect(fs.existsSync(expected)).toBe(true)

    const code = fs.readFileSync(expected, "utf-8")
    expect(code).toContain("export default")
    // A project plugin registers its tool through setup(ctx); it is not a
    // tools/*.ts definition, and the validator must accept this shape.
    expect(code).toContain("setup(")
    expect(code).toContain("ctx.tool.transform")
    expect(code).toContain("editor.add(")
    expect(code).toContain("const input")
    expect(code).toContain('name: "my-tool"')
    expect(code).toContain("target")
  })

  it("generates a bash script under the skill's scripts dir", async () => {
    const r = await run({
      action: "generate",
      name: "my-script",
      description: "Does a shell thing",
      language: "bash",
      scope: "project",
    })
    expect(r.ok).toBe(true)
    const expected = path.join(root, ".opencode", "skills", "my-script", "scripts", "my-script.sh")
    expect(fs.existsSync(expected)).toBe(true)
    const code = fs.readFileSync(expected, "utf-8")
    expect(code.startsWith("#!")).toBe(true)
  })

  it("validates the file it just generated", async () => {
    const gen = await run({ action: "generate", name: "check-me", description: "d", language: "typescript" })
    const v = await run({ action: "validate", outputPath: gen.path })
    expect(v.valid, JSON.stringify(v.issues)).toBe(true)
  })

  it("refuses to overwrite an existing file", async () => {
    await run({ action: "generate", name: "twice", description: "d", language: "typescript" })
    const second = await run({ action: "generate", name: "twice", description: "d", language: "typescript" })
    expect(second.error).toMatch(/already exists/)
  })

  it("rejects a name that is not kebab-case", async () => {
    for (const name of ["Bad Name", "with_underscore", "../escape", "UPPER"]) {
      const r = await run({ action: "generate", name, description: "d" })
      expect(r.error, name).toMatch(/Invalid tool name/)
    }
  })

  it("reports malformed params instead of generating a broken schema", async () => {
    const r = await run({
      action: "generate",
      name: "bad-params",
      description: "d",
      params: JSON.stringify({ not: "an array" }),
    })
    expect(r.error).toBeTruthy()
  })

  it("requires a name and a description", async () => {
    expect((await run({ action: "generate", description: "d" })).error).toMatch(/name and description/)
    expect((await run({ action: "generate", name: "x" })).error).toMatch(/name and description/)
  })

  it("reports a missing file on validate", async () => {
    const r = await run({ action: "validate", outputPath: path.join(root, "nope.ts") })
    expect(r.error).toMatch(/File not found/)
  })

  it("flags a file that is not a tool definition", async () => {
    const f = path.join(root, "plain.ts")
    fs.writeFileSync(f, "export const x = 1\n")
    const r = await run({ action: "validate", outputPath: f })
    expect(r.valid).toBe(false)
    expect(r.issues.length).toBeGreaterThan(0)
  })

  it("rejects an unknown action", async () => {
    expect((await run({ action: "frobnicate" })).error).toMatch(/Unknown action/)
  })
})

import { describe, it, expect, beforeEach, afterEach } from "vitest"
import * as fs from "fs"
import * as os from "os"
import * as path from "path"

import documentConvert from "../../tools/document-convert"

/**
 * document-convert is a deterministic local converter (no model calls). Its
 * failure modes are silent: the wrong file set, a truncated result that does
 * not say so, or an empty output reported as success. These cases use plain
 * text and HTML sources, which exercise the same path as PDF/DOCX without a
 * binary fixture.
 */

let dir: string
beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "doc-convert-"))
})
afterEach(() => {
  fs.rmSync(dir, { recursive: true, force: true })
})

const run = async (args: any): Promise<any> => {
  const r = await documentConvert.execute({ ...args }, { directory: dir } as any)
  return { text: r.content as string }
}

describe("document-convert", () => {
  it("converts one markdown file verbatim", async () => {
    const f = path.join(dir, "note.md")
    fs.writeFileSync(f, "# Title\n\nBody text.\n")
    const { text } = await run({ path: f })
    expect(text).toContain("# Title")
    expect(text).toContain("Body text.")
  })

  it("converts HTML to markdown", async () => {
    const f = path.join(dir, "page.html")
    fs.writeFileSync(f, "<h1>Head</h1><p>Para</p>")
    const { text } = await run({ path: f })
    expect(text).toContain("# Head")
    expect(text).toContain("Para")
    expect(text).not.toContain("<h1>")
  })

  it("labels each file when converting a directory", async () => {
    fs.writeFileSync(path.join(dir, "a.md"), "# A\n")
    fs.writeFileSync(path.join(dir, "b.md"), "# B\n")
    const { text } = await run({ path: dir })
    expect(text).toContain("a.md")
    expect(text).toContain("b.md")
    expect(text).toContain("# A")
    expect(text).toContain("# B")
  })

  it("does not recurse unless asked", async () => {
    const sub = path.join(dir, "sub")
    fs.mkdirSync(sub)
    fs.writeFileSync(path.join(sub, "deep.md"), "# Deep\n")
    expect((await run({ path: dir })).text).not.toContain("# Deep")
    expect((await run({ path: dir, recursive: true })).text).toContain("# Deep")
  })

  it("says when output was truncated and by how much", async () => {
    const f = path.join(dir, "big.md")
    fs.writeFileSync(f, "x".repeat(5000))
    const { text } = await run({ path: f, maxChars: 200 })
    expect(text).toContain("truncated")
    expect(text.length).toBeLessThan(400)
  })

  it("does not truncate below the limit", async () => {
    const f = path.join(dir, "small.md")
    fs.writeFileSync(f, "small body")
    const { text } = await run({ path: f, maxChars: 1000 })
    expect(text).not.toContain("truncated")
    expect(text).toContain("small body")
  })

  it("writes the full conversion to a file when output is given", async () => {
    const f = path.join(dir, "src.md")
    fs.writeFileSync(f, "# Wholly\n\n" + "y".repeat(2000))
    const out = path.join(dir, "out.md")
    const { text } = await run({ path: f, output: out, maxChars: 100 })
    expect(fs.existsSync(out)).toBe(true)
    expect(fs.readFileSync(out, "utf-8").length).toBeGreaterThan(2000)
    expect(text).toContain(out)
  })

  it("reports a missing path instead of returning empty success", async () => {
    const { text } = await run({ path: path.join(dir, "nope.md") })
    expect(text.toLowerCase()).toMatch(/not found|no such|missing|error/)
  })

  it("returns structured JSON when asked", async () => {
    const f = path.join(dir, "j.md")
    fs.writeFileSync(f, "# J\n\ncontent\n")
    const r = await documentConvert.execute({ path: f, format: "json" }, { directory: dir } as any)
    const parsed = JSON.parse(String(r.content))
    expect(Array.isArray(parsed) ? parsed.length : parsed.documents?.length).toBeGreaterThan(0)
  })
})

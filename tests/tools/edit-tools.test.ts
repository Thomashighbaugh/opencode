import { describe, it, expect, beforeEach, afterEach } from "vitest"
import * as fs from "fs"
import * as os from "os"
import * as path from "path"

import jsonEdit from "../../tools/json-edit"
import yamlEdit from "../../tools/yaml-edit"
import confEdit from "../../tools/conf-edit"
import regexEdit from "../../tools/regex-edit"
import multiEdit from "../../tools/multi-edit"

/**
 * Behaviour tests for the file-editing tools.
 *
 * These five tools rewrite files that contain source, config, and credentials.
 * A defect here does not throw and does not show up in a type check: it writes
 * the wrong bytes and reports success. Before this file, all 30 tool modules
 * were covered only by "the file exports a default with an input schema", which
 * says nothing about whether the edit lands where it should.
 *
 * Every case runs against a real temp file. Each asserts the parsed result AND
 * the bytes on disk, because a tool can report a change it did not make.
 */

let dir: string

beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "edit-tools-"))
})

afterEach(() => {
  fs.rmSync(dir, { recursive: true, force: true })
})

const write = (name: string, content: string): string => {
  const p = path.join(dir, name)
  fs.writeFileSync(p, content, "utf-8")
  return p
}

const read = (p: string): string => fs.readFileSync(p, "utf-8")

/** Parse a tool result payload. Every tool returns `{ content: JSON }`. */
const result = (r: { content: string }): any => JSON.parse(r.content)

const run = async (tool: any, args: any): Promise<any> =>
  result(await tool.execute(args, { directory: dir }))

// ── json-edit ────────────────────────────────────────────────────────────

describe("json-edit", () => {
  it("sets a nested value and leaves valid JSON behind", async () => {
    const f = write("a.json", JSON.stringify({ server: { port: 3000, host: "localhost" } }))
    const r = await run(jsonEdit, { file: f, action: "set", path: "$.server.port", value: 8080 })
    expect(r.success).toBe(true)
    expect(r.changed).toBe(true)
    expect(JSON.parse(read(f)).server.port).toBe(8080)
    expect(JSON.parse(read(f)).server.host).toBe("localhost")
  })

  it("creates a new top-level key when the path does not exist", async () => {
    const f = write("b.json", "{}")
    const r = await run(jsonEdit, { file: f, action: "set", path: "$.added", value: true })
    expect(r.success).toBe(true)
    expect(JSON.parse(read(f))).toEqual({ added: true })
  })

  it("refuses to invent a nested path it cannot create, and does not write", async () => {
    const before = JSON.stringify({ a: 1 })
    const f = write("c.json", before)
    const r = await run(jsonEdit, { file: f, action: "set", path: "$.deep.nested.key", value: 1 })
    expect(r.success).toBe(false)
    expect(read(f)).toBe(before)
  })

  it("deletes an object key", async () => {
    const f = write("d.json", JSON.stringify({ keep: 1, drop: 2 }))
    await run(jsonEdit, { file: f, action: "delete", path: "$.drop" })
    expect(JSON.parse(read(f))).toEqual({ keep: 1 })
  })

  it("deletes an array element by index without leaving a hole", async () => {
    const f = write("e.json", JSON.stringify({ list: ["a", "b", "c"] }))
    await run(jsonEdit, { file: f, action: "delete", path: "$.list[1]" })
    expect(JSON.parse(read(f)).list).toEqual(["a", "c"])
  })

  it("appends and inserts into an array", async () => {
    const f = write("f.json", JSON.stringify({ list: [1, 2] }))
    await run(jsonEdit, { file: f, action: "arrayAppend", path: "$.list", value: 3 })
    await run(jsonEdit, { file: f, action: "arrayInsert", path: "$.list", index: 0, value: 0 })
    expect(JSON.parse(read(f)).list).toEqual([0, 1, 2, 3])
  })

  it("removes by value and reports a missing value as an error", async () => {
    const f = write("g.json", JSON.stringify({ list: ["a", "b"] }))
    const missing = await run(jsonEdit, { file: f, action: "arrayRemove", path: "$.list", removeValue: "z" })
    expect(missing.success).toBe(false)
    expect(JSON.parse(read(f)).list).toEqual(["a", "b"])

    await run(jsonEdit, { file: f, action: "arrayRemove", path: "$.list", removeValue: "a" })
    expect(JSON.parse(read(f)).list).toEqual(["b"])
  })

  it("rejects an out-of-bounds index instead of removing the wrong element", async () => {
    const f = write("h.json", JSON.stringify({ list: [1, 2] }))
    const r = await run(jsonEdit, { file: f, action: "arrayRemove", path: "$.list", index: 5 })
    expect(r.success).toBe(false)
    expect(JSON.parse(read(f)).list).toEqual([1, 2])
  })

  it("requires index or removeValue for arrayRemove", async () => {
    const f = write("i.json", JSON.stringify({ list: [1] }))
    const r = await run(jsonEdit, { file: f, action: "arrayRemove", path: "$.list" })
    expect(r.success).toBe(false)
    expect(r.error).toMatch(/index|removeValue/)
  })

  it("merges into an object but refuses an array value", async () => {
    const f = write("j.json", JSON.stringify({ cfg: { a: 1 } }))
    const bad = await run(jsonEdit, { file: f, action: "merge", path: "$.cfg", value: [1] })
    expect(bad.success).toBe(false)

    await run(jsonEdit, { file: f, action: "merge", path: "$.cfg", value: { b: 2 } })
    expect(JSON.parse(read(f)).cfg).toEqual({ a: 1, b: 2 })
  })

  it("leaves the file untouched when the JSON does not parse", async () => {
    const before = "{ not json"
    const f = write("k.json", before)
    const r = await run(jsonEdit, { file: f, action: "set", path: "$.a", value: 1 })
    expect(r.success).toBe(false)
    expect(r.error).toMatch(/Invalid JSON/)
    expect(read(f)).toBe(before)
  })

  it("honours indentSize and the trailing-newline default", async () => {
    const f = write("l.json", JSON.stringify({ a: { b: 1 } }))
    await run(jsonEdit, { file: f, action: "set", path: "$.a.b", value: 2, indentSize: 4 })
    expect(read(f)).toMatch(/\n {8}"b": 2/)
    expect(read(f).endsWith("\n")).toBe(true)

    await run(jsonEdit, { file: f, action: "set", path: "$.a.b", value: 3, trailingNewline: false })
    expect(read(f).endsWith("\n")).toBe(false)
  })

  it("does not write in dry-run mode but still reports the change", async () => {
    const before = JSON.stringify({ a: 1 })
    const f = write("m.json", before)
    const r = await run(jsonEdit, { file: f, action: "set", path: "$.a", value: 2, dryRun: true })
    expect(r.success).toBe(true)
    expect(r.dryRun).toBe(true)
    expect(r.wouldChange).toBe(true)
    expect(read(f)).toBe(before)
  })

  it("reports changed: false when the value is already what was asked for", async () => {
    const before = JSON.stringify({ a: 1 }, null, 2) + "\n"
    const f = write("n.json", before)
    const r = await run(jsonEdit, { file: f, action: "set", path: "$.a", value: 1 })
    expect(r.changed).toBe(false)
    expect(read(f)).toBe(before)
  })

  it("returns every match for a wildcard path", async () => {
    const f = write("o.json", JSON.stringify({ book: [{ author: "x" }, { author: "y" }] }))
    const r = await run(jsonEdit, { file: f, action: "get", path: "$.book[*].author" })
    expect(r.matches).toBe(2)
    expect(r.value).toEqual(["x", "y"])
  })

  it("rejects an unknown action", async () => {
    const f = write("p.json", "{}")
    const r = await run(jsonEdit, { file: f, action: "frobnicate", path: "$.a" })
    expect(r.success).toBe(false)
    expect(r.error).toMatch(/Invalid action/)
  })
})

// ── yaml-edit ────────────────────────────────────────────────────────────

describe("yaml-edit", () => {
  it("sets a nested value without disturbing siblings", async () => {
    const f = write("a.yaml", "server:\n  port: 3000\n  host: localhost\n")
    const r = await run(yamlEdit, { file: f, action: "set", path: "server.port", value: 8080 })
    expect(r.success).toBe(true)
    const text = read(f)
    expect(text).toContain("port: 8080")
    expect(text).toContain("host: localhost")
  })

  it("preserves block scalars and comments when writing", async () => {
    const f = write("b.yaml", "# leading comment\nscript: |\n  line one\n  line two\nname: demo\n")
    await run(yamlEdit, { file: f, action: "set", path: "name", value: "changed" })
    const text = read(f)
    expect(text).toContain("name: changed")
    expect(text).toContain("line one")
    expect(text).toContain("# leading comment")
  })

  it("reads an array index", async () => {
    const f = write("c.yaml", "hosts:\n  - one\n  - two\n")
    const r = await run(yamlEdit, { file: f, action: "get", path: "hosts.1" })
    expect(r.value).toBe("two")
  })

  it("refuses to parse invalid YAML and leaves the file alone", async () => {
    const before = "a: [unclosed\n"
    const f = write("d.yaml", before)
    const r = await run(yamlEdit, { file: f, action: "set", path: "a", value: 1 })
    expect(r.success).toBe(false)
    expect(read(f)).toBe(before)
  })
})

// ── conf-edit ────────────────────────────────────────────────────────────

describe("conf-edit", () => {
  it("gets a key from a .env file", async () => {
    const f = write(".env", "API_KEY=abc\nDEBUG=true\n")
    const r = await run(confEdit, { file: f, action: "get", key: "API_KEY" })
    expect(r.success).toBe(true)
    expect(r.matches).toHaveLength(1)
    expect(r.matches[0].value).toBe("abc")
  })

  it("sets an existing key and appends a missing one", async () => {
    const f = write(".env", "A=1\nB=2\n")
    await run(confEdit, { file: f, action: "set", key: "A", value: "9" })
    await run(confEdit, { file: f, action: "set", key: "C", value: "3" })
    const text = read(f)
    expect(text).toContain("A=9")
    expect(text).toContain("B=2")
    expect(text).toContain("C=3")
  })

  it("does not treat a commented line as the key", async () => {
    const f = write(".env", "# A=old\nA=new\n")
    const r = await run(confEdit, { file: f, action: "get", key: "A" })
    expect(r.matches).toHaveLength(1)
    expect(r.matches[0].value).toBe("new")
  })

  it("commentOut then uncomment restores the original line", async () => {
    const f = write(".env", "A=1\nB=2\n")
    await run(confEdit, { file: f, action: "commentOut", key: "A" })
    expect(read(f)).toContain("# A=1")
    await run(confEdit, { file: f, action: "uncomment", key: "A" })
    expect(read(f).split("\n")).toContain("A=1")
  })

  it("deletes only the target key", async () => {
    const f = write(".env", "A=1\nB=2\n")
    await run(confEdit, { file: f, action: "delete", key: "A" })
    expect(read(f)).not.toContain("A=1")
    expect(read(f)).toContain("B=2")
  })

  it("scopes a set to one INI section", async () => {
    const f = write("app.ini", "[db]\nurl=one\n\n[cache]\nurl=two\n")
    await run(confEdit, { file: f, action: "set", key: "url", value: "changed", section: "cache" })
    const text = read(f)
    expect(text).toContain("[db]\nurl=one")
    expect(text).toContain("[cache]\nurl=changed")
  })

  it("preserves CRLF line endings", async () => {
    const f = write("crlf.env", "A=1\r\nB=2\r\n")
    await run(confEdit, { file: f, action: "set", key: "A", value: "9" })
    expect(read(f)).toContain("\r\n")
    expect(read(f)).toContain("A=9")
  })

  it("supports a custom separator and comment character", async () => {
    const f = write("custom.conf", "a: 1\n; b: 2\n")
    const r = await run(confEdit, { file: f, action: "get", key: "a", separator: ":", commentChar: ";" })
    expect(r.matches[0].value).toBe("1")
    // The skipped line is a comment under the custom character, not a key.
    const b = await run(confEdit, { file: f, action: "get", key: "b", separator: ":", commentChar: ";" })
    expect(b.success).toBe(false)
  })

  it("reports a missing key as an error rather than inventing one", async () => {
    const f = write(".env", "A=1\n")
    const r = await run(confEdit, { file: f, action: "delete", key: "NOPE" })
    expect(r.success).toBe(false)
    expect(read(f)).toContain("A=1")
  })

  it("does not write in dry-run mode", async () => {
    const before = "A=1\n"
    const f = write(".env", before)
    const r = await run(confEdit, { file: f, action: "set", key: "A", value: "2", dryRun: true })
    expect(r.success).toBe(true)
    expect(read(f)).toBe(before)
  })
})

// ── regex-edit ───────────────────────────────────────────────────────────

describe("regex-edit", () => {
  it("replace changes only the first occurrence", async () => {
    const f = write("a.txt", "x x x\n")
    await run(regexEdit, { file: f, action: "replace", pattern: "x", replacement: "y" })
    expect(read(f)).toBe("y x x\n")
  })

  it("replaceAll changes every occurrence", async () => {
    const f = write("b.txt", "x x x\n")
    await run(regexEdit, { file: f, action: "replaceAll", pattern: "x", replacement: "y" })
    expect(read(f)).toBe("y y y\n")
  })

  it("replaceAll still replaces every match when flags omit g", async () => {
    // The action name is the contract: a caller passing "i" for a
    // case-insensitive replace should not silently get a single replacement.
    const f = write("c.txt", "Foo foo FOO\n")
    const r = await run(regexEdit, { file: f, action: "replaceAll", pattern: "foo", replacement: "bar", flags: "i" })
    expect(r.success).toBe(true)
    expect(read(f)).toBe("bar bar bar\n")
  })

  it("reports an unmatched pattern and does not touch the file", async () => {
    const before = "hello\n"
    const f = write("d.txt", before)
    const r = await run(regexEdit, { file: f, action: "replace", pattern: "zzz", replacement: "y" })
    expect(r.success).toBe(false)
    expect(read(f)).toBe(before)
  })

  it("getLines returns every matching line, including adjacent ones", async () => {
    // Regression: with a stateful /g regex, `test` resumes from lastIndex and
    // skips the second of two matching lines in a row.
    const f = write("e.txt", "a1\nb1\nc1\nd\n")
    const r = await run(regexEdit, { file: f, action: "getLines", pattern: "1" })
    expect(r.matchingLines).toBe(3)
    expect(r.matches.map((m: any) => m.line)).toEqual([1, 2, 3])
  })

  it("insertBefore and insertAfter place content relative to the match", async () => {
    const f = write("f.txt", "one\ntwo\nthree\n")
    await run(regexEdit, { file: f, action: "insertBefore", pattern: "^two$", content: "before" })
    await run(regexEdit, { file: f, action: "insertAfter", pattern: "^two$", content: "after" })
    expect(read(f)).toBe("one\nbefore\ntwo\nafter\nthree\n")
  })

  it("deleteMatching removes every matching line and reports the count", async () => {
    const f = write("g.txt", "keep\nDROP 1\ndrop 2\nkeep2\n")
    const r = await run(regexEdit, { file: f, action: "deleteMatching", pattern: "^drop", flags: "i" })
    expect(r.success).toBe(true)
    expect(read(f)).toBe("keep\nkeep2\n")
  })

  it("deleteRange deletes the inclusive range and rejects out-of-bounds", async () => {
    const f = write("h.txt", "1\n2\n3\n4\n5\n")
    const bad = await run(regexEdit, { file: f, action: "deleteRange", startLine: 3, endLine: 99 })
    expect(bad.success).toBe(false)
    await run(regexEdit, { file: f, action: "deleteRange", startLine: 2, endLine: 3 })
    expect(read(f)).toBe("1\n4\n5\n")
  })

  it("insertAtLine accepts one past the last line and rejects further", async () => {
    const f = write("i.txt", "a\nb\n")
    const bad = await run(regexEdit, { file: f, action: "insertAtLine", line: 9, content: "x" })
    expect(bad.success).toBe(false)
    await run(regexEdit, { file: f, action: "insertAtLine", line: 2, content: "c" })
    expect(read(f).split("\n")).toEqual(["a", "c", "b", ""])
  })

  it("preserves CRLF files", async () => {
    const f = write("crlf.txt", "a\r\nb\r\n")
    await run(regexEdit, { file: f, action: "replace", pattern: "b", replacement: "c" })
    expect(read(f)).toBe("a\r\nc\r\n")
  })

  it("does not write in dry-run mode", async () => {
    const before = "abc\n"
    const f = write("j.txt", before)
    const r = await run(regexEdit, { file: f, action: "replace", pattern: "a", replacement: "z", dryRun: true })
    expect(r.dryRun).toBe(true)
    expect(read(f)).toBe(before)
  })

  it("rejects an invalid regex without corrupting the file", async () => {
    const before = "abc\n"
    const f = write("k.txt", before)
    await expect(run(regexEdit, { file: f, action: "replace", pattern: "([", replacement: "x" })).rejects.toThrow()
    expect(read(f)).toBe(before)
  })
})

// ── multi-edit ───────────────────────────────────────────────────────────

describe("multi-edit", () => {
  const seed = () => {
    write("one.ts", "const a = 1\n")
    write("two.ts", "const a = 2\n")
    write("three.md", "const a = 3\n")
  }

  it("defaults to dry run so a batch replace cannot surprise the caller", async () => {
    seed()
    const r = await run(multiEdit, { glob: "*.ts", action: "replaceAll", pattern: "a", replacement: "b", cwd: dir })
    expect(r.success).toBe(true)
    expect(r.dryRun).toBe(true)
    expect(r.changed).toBe(2)
    expect(read(path.join(dir, "one.ts"))).toContain("const a = 1")
  })

  it("writes every matched file when dryRun is false, and only those", async () => {
    seed()
    await run(multiEdit, { glob: "*.ts", action: "replaceAll", pattern: "a", replacement: "b", cwd: dir, dryRun: false })
    expect(read(path.join(dir, "one.ts"))).toBe("const b = 1\n")
    expect(read(path.join(dir, "two.ts"))).toBe("const b = 2\n")
    expect(read(path.join(dir, "three.md"))).toBe("const a = 3\n")
  })

  it("replaceAll replaces every match even when flags omit g", async () => {
    write("rep.ts", "aa aa aa\n")
    await run(multiEdit, { glob: "rep.ts", action: "replaceAll", pattern: "aa", replacement: "b", flags: "i", cwd: dir, dryRun: false })
    expect(read(path.join(dir, "rep.ts"))).toBe("b b b\n")
  })

  it("find reports matches from adjacent lines with their line numbers", async () => {
    write("find.txt", "hit1\nhit2\nmiss\n")
    const r = await run(multiEdit, { glob: "*.txt", action: "find", pattern: "hit", cwd: dir })
    expect(r.totalMatches).toBe(2)
    expect(r.matches.map((m: any) => m.line)).toEqual([1, 2])
    expect(r.scannedFiles).toBe(1)
  })

  it("refuses a glob that exceeds maxFiles rather than partially editing", async () => {
    seed()
    const r = await run(multiEdit, { glob: "*.ts", action: "replaceAll", pattern: "a", replacement: "b", cwd: dir, maxFiles: 1, dryRun: false })
    expect(r.success).toBe(false)
    expect(read(path.join(dir, "one.ts"))).toContain("const a = 1")
  })

  it("requires a replacement for replace actions", async () => {
    seed()
    const r = await run(multiEdit, { glob: "*.ts", action: "replaceAll", pattern: "a", cwd: dir })
    expect(r.success).toBe(false)
    expect(r.error).toMatch(/replacement is required/)
  })

  it("skips binary extensions", async () => {
    fs.writeFileSync(path.join(dir, "logo.png"), "binary-ish")
    const r = await run(multiEdit, { glob: "*", action: "replaceAll", pattern: "binary", replacement: "x", cwd: dir, dryRun: false })
    expect(r.success).toBe(true)
    expect(read(path.join(dir, "logo.png"))).toBe("binary-ish")
  })

  it("returns a clean no-files result for a glob that matches nothing", async () => {
    const r = await run(multiEdit, { glob: "*.nope", action: "find", pattern: "x", cwd: dir })
    expect(r.success).toBe(true)
    expect(r.totalFiles).toBe(0)
  })
})

import { describe, it, expect, beforeEach, afterEach } from "vitest"
import * as fs from "fs"
import * as os from "os"
import * as path from "path"

import genRoutingDocs from "../../tools/gen-routing-docs"
import { loadAllHubs } from "../../plugins/hubs/data/hub-data"

/**
 * The generated routing table is documentation the model is expected to trust,
 * so it must cover the hubs that actually exist and agree with their data. It
 * also used to write the file inside a cached closure, so a cache hit reported
 * "generated" while writing nothing.
 */

let dir: string
beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "routing-docs-"))
})
afterEach(() => {
  fs.rmSync(dir, { recursive: true, force: true })
})

describe("gen-routing-docs", () => {
  it("emits one row per hub subcommand", async () => {
    const md = (await genRoutingDocs.execute({}, { directory: dir } as any)).content
    const rows = md.split("\n").filter((l: string) => l.startsWith("| ") && !l.startsWith("| Hub"))
    const expected = loadAllHubs().reduce((n, h) => n + h.subcommands.length, 0)
    expect(rows.length).toBe(expected)
  })

  it("names every hub and every subcommand label", async () => {
    const md = (await genRoutingDocs.execute({}, { directory: dir } as any)).content
    for (const hub of loadAllHubs()) {
      expect(md).toContain(`| ${hub.name} |`)
      for (const sub of hub.subcommands) {
        expect(md, `${hub.name}/${sub.label}`).toContain(`| ${hub.name} | ${sub.label} |`)
      }
    }
  })

  it("has four columns in every row", async () => {
    const md = (await genRoutingDocs.execute({}, { directory: dir } as any)).content
    for (const line of md.split("\n").filter((l: string) => l.startsWith("| ") && !l.startsWith("| Hub") && !l.startsWith("|----"))) {
      const cells = line.split("|").slice(1, -1)
      expect(cells.length, line).toBe(4)
      expect(cells.every((c: string) => c.trim().length > 0), line).toBe(true)
    }
  })

  it("is deterministic", async () => {
    const a = (await genRoutingDocs.execute({}, { directory: dir } as any)).content
    const b = (await genRoutingDocs.execute({}, { directory: dir } as any)).content
    expect(b).toBe(a)
  })

  it("writes the same text it would have printed", async () => {
    const out = path.join(dir, "routing.md")
    const printed = (await genRoutingDocs.execute({}, { directory: dir } as any)).content
    const r = JSON.parse((await genRoutingDocs.execute({ output: out }, { directory: dir } as any)).content)
    expect(r.generated).toBe(true)
    expect(fs.readFileSync(out, "utf-8")).toBe(printed)
  })

  it("writes the file even when the generated text is already cached", async () => {
    const out = path.join(dir, "again.md")
    await genRoutingDocs.execute({}, { directory: dir } as any) // warm the cache
    await genRoutingDocs.execute({ output: out }, { directory: dir } as any)
    expect(fs.existsSync(out)).toBe(true)
    expect(fs.readFileSync(out, "utf-8")).toContain("| Hub | Subcommand |")
  })

  it("does not print to stdout as a side effect", async () => {
    const writes: string[] = []
    const original = process.stdout.write.bind(process.stdout)
    ;(process.stdout as any).write = (chunk: any) => { writes.push(String(chunk)); return true }
    try {
      await genRoutingDocs.execute({ output: path.join(dir, "x.md") }, { directory: dir } as any)
    } finally {
      ;(process.stdout as any).write = original
    }
    expect(writes.join("")).toBe("")
  })
})

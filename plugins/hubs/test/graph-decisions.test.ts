import { afterAll, describe, expect, test } from "bun:test"
import * as fs from "node:fs"
import * as path from "node:path"

import * as g from "../data/skills/graph-context/scripts/graphlib.ts"

fs.mkdirSync("/tmp/opencode", { recursive: true })
const root = fs.mkdtempSync(path.join("/tmp/opencode", "graph-adr-"))
const ctxDir = path.join(root, ".opencode", "context")
fs.mkdirSync(ctxDir, { recursive: true })
const file = path.join(ctxDir, "decisions.md")
afterAll(() => fs.rmSync(root, { recursive: true, force: true }))

const ADRS = [
  "# ADR: Use better-sqlite3 for graph.db",
  "",
  "**Status:** Accepted",
  "",
  "---",
  "",
  "# ADR: Use bun:sqlite under Bun",
  "",
  "**Status:** Accepted",
  "**Supersedes:** Use better-sqlite3 for graph.db",
  "**Tags:** graph, bun",
  "",
].join("\n")

const PARENT = "decision:context/decisions"
const decisionCount = () => (g.getGraphStats(root) as any).byType.find((t: any) => t.type === "decision")?.c ?? 0
const adrNeighbors = () => (g.getNeighbors(root, PARENT, 1) as any[]).filter((n) => n.edge_type === "part_of")

describe("backfillFromDecisions", () => {
  test("no decisions.md is a skip, not an error", async () => {
    expect(await g.backfillFromDecisions(root)).toEqual({ skipped: "no decisions.md" })
  })

  test("one node per ADR, part_of the wiki node, with supersedes", async () => {
    fs.writeFileSync(file, ADRS)
    g.upsertNode(root, { id: PARENT, type: "decision", title: "decisions", path: "context/decisions.md" })
    const stats: any = await g.backfillFromDecisions(root)
    expect(stats.nodes).toBe(2)
    expect(stats.supersedes).toBe(1)
    const adrs = adrNeighbors()
    expect(adrs.map((n) => n.title).sort()).toEqual(["Use better-sqlite3 for graph.db", "Use bun:sqlite under Bun"])
    expect(adrs.every((n) => n.path === null)).toBe(true)
    const newer = adrs.find((n) => n.title === "Use bun:sqlite under Bun")!
    const older = adrs.find((n) => n.title.startsWith("Use better"))!
    const out = g.getNeighbors(root, newer.id, 1, "out") as any[]
    expect(out.some((n) => n.id === older.id && n.edge_type === "supersedes")).toBe(true)
  })

  test("rerunning is idempotent", async () => {
    const before = decisionCount()
    await g.backfillFromDecisions(root)
    expect(decisionCount()).toBe(before)
  })

  test("an ADR removed from the file is removed from the graph", async () => {
    fs.writeFileSync(file, ADRS.split("---")[0]!)
    const stats: any = await g.backfillFromDecisions(root)
    expect(stats.removed).toBe(1)
    expect(adrNeighbors().map((n) => n.title)).toEqual(["Use better-sqlite3 for graph.db"])
  })
})

import { describe, expect, test } from "bun:test"

import { hubNames, hubSummaries, render, renderIndex, resume, route, status } from "../src/core"

describe("registry", () => {
  test("exposes the 11 lifecycle menus in phase order", () => {
    expect(hubNames()).toEqual([
      "hubs-00-bootstrap", "hubs-01-assets", "hubs-02-research", "hubs-03-think", "hubs-04-build", "hubs-05-verify",
      "hubs-06-run", "hubs-07-ship", "hubs-08-remember", "hubs-09-write", "hubs-10-observe",
    ])
  })

  test("summaries carry subcommand lists", () => {
    const summaries = hubSummaries()
    expect(summaries).toHaveLength(11)
    const ship = summaries.find((entry) => entry.name === "hubs-07-ship")
    expect(ship?.subcommands).toContain("commit")
  })
})

describe("route", () => {
  test("returns the full spec payload", () => {
    const result = route("hubs-07-ship", "commit")
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.payload.hub).toBe("hubs-07-ship")
    expect(result.payload.subcommand).toBe("commit")
    expect(result.payload.reminder).toBeTruthy()
    expect(result.payload.detailedDescription).toBeTruthy()
    expect(result.payload.delegation).toBeTruthy()
    expect(result.payload.canResume).toBe(false)
  })

  test("a merged subcommand asks for a mode and lists every mode with its description", () => {
    const result = route("hubs-06-run", "loop")
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.payload.needsMode).toBe(true)
    const modes = result.payload.modes as Array<{ id: string; label: string; description: string; detail?: string }>
    expect(modes.length).toBeGreaterThan(3)
    for (const m of modes) {
      expect(m.description.length).toBeGreaterThan(0)
      expect(m.detail).toBeUndefined()
    }
    expect(result.payload.modeDetail).toBeNull()
  })

  test("--mode returns only that mode's procedure", () => {
    const result = route("hubs-06-run", "loop", "--mode ralph")
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.payload.needsMode).toBe(false)
    expect(result.payload.mode).toBe("ralph")
    expect(String(result.payload.modeDetail).length).toBeGreaterThan(0)
  })

  test("an old name preselects its mode", () => {
    const result = route("orchestrate-hub", "ralph")
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.payload.hub).toBe("hubs-06-run")
    expect(result.payload.subcommand).toBe("loop")
    expect(result.payload.mode).toBe("ralph")
    expect(result.payload.needsMode).toBe(false)
  })

  test("an old modifier name preselects the modifier", () => {
    const result = route("orchestrate-hub", "harden")
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.payload.hub).toBe("hubs-06-run")
    expect(String(result.payload.flags)).toContain("--harden")
    const details = result.payload.modifierDetails as Array<{ id: string }> | null
    expect(details?.some((d) => d.id === "harden")).toBe(true)
  })

  test("inlines rules and skill metadata", () => {
    const result = route("verify-hub", "audit")
    expect(result.ok).toBe(true)
    if (!result.ok) return
    const rules = result.payload.rulesContent as Array<{ name: string; content: string }> | null
    expect(rules?.some((rule) => rule.name === "security")).toBe(true)
  })

  test("exposes the youtube ingest mode", () => {
    const result = route("knowledge-hub", "yt-transcript")
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.payload.hub).toBe("hubs-08-remember")
    expect(result.payload.mode).toBe("youtube")
    const detail = String(result.payload.modeDetail)
    expect(detail).toContain("tgrab")
    expect(detail).toContain(".opencode/context/research/youtube/")
  })

  test("resolves legacy hub/subcommand pairs", () => {
    const result = route("skills-hub", "add")
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.payload.hub).toBe("hubs-01-assets")
    expect(result.payload.subcommand).toBe("new")
    expect(result.payload.mode).toBe("quick")
  })

  test("reports unknown hubs and subcommands without throwing", () => {
    const unknownHub = route("nope-hub", "x")
    expect(unknownHub.ok).toBe(false)
    const unknownSub = route("hubs-07-ship", "nope")
    expect(unknownSub.ok).toBe(false)
    if (!unknownSub.ok) expect(unknownSub.available).toContain("commit")
  })

  test("render is parseable JSON", () => {
    const text = render(route("hubs-07-ship", "commit"))
    expect(typeof JSON.parse(text)).toBe("object")
    expect(JSON.parse(renderIndex()).hubs).toHaveLength(11)
  })
})

describe("state", () => {
  test("status lists subcommands with delegation", () => {
    const result = status("hubs-07-ship")
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(Array.isArray(result.payload.subcommands)).toBe(true)
  })

  test("resume on a stateless hub reports statelessness", () => {
    const hub = hubSummaries().find((entry) => entry.name === "hubs-07-ship")
    expect(hub?.hasState).toBe(false)
    const result = resume("hubs-07-ship")
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.error).toContain("stateless")
  })
})

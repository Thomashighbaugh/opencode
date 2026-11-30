/**
 * Restructure parity.
 *
 * Every pre-restructure "<hub>/<sub>" name must resolve to a real subcommand and,
 * where the old name became a mode or modifier, to a mode that exists. No label
 * may appear in two menus, and every mode must carry a description for the picker.
 */

import { describe, expect, test } from "bun:test"

import { hub, hubNames, route } from "../src/core"
import { loadSubcommandSpec } from "../data/hub-data"
import { NEW_ROUTE_MAP } from "../data/legacy-routes"

describe("retired runtime command parity", () => {
  const legacy: Array<[string, string, string, string]> = [
    ["rio/status", "hubs-10-observe", "status", "live"],
    ["rio/config", "hubs-10-observe", "status", "flags"],
    ["rio/doctor", "hubs-00-bootstrap", "doctor", "runtime"],
    ["rio/audit", "hubs-10-observe", "tokens", "audit"],
    ["rio/report", "hubs-10-observe", "status", "breakdown"],
    ["rio/coach", "hubs-10-observe", "tokens", "coach"],
    ["rio/savings", "hubs-10-observe", "tokens", "savings"],
    ["rio/route", "hubs-10-observe", "tokens", "route"],
    ["rio/recall", "hubs-08-remember", "recall", "search"],
    ["rio/memory-review", "hubs-08-remember", "context", "audit"],
    ["rio/compact", "hubs-08-remember", "window", "compact"],
    ["rio/expand", "hubs-08-remember", "window", "expand"],
  ]

  for (const [old, h, s, mode] of legacy) {
    test(`${old} resolves to ${h}/${s} --mode ${mode}`, () => {
      const [oldHub, oldSub] = old.split("/")
      const r = route(oldHub!, oldSub!)
      expect(r.ok).toBe(true)
      if (!r.ok) return
      expect(r.payload.hub).toBe(h)
      expect(r.payload.subcommand).toBe(s)
      expect(r.payload.mode).toBe(mode)
    })
  }
})

describe("resume subcommands are removed", () => {
  test("no menu carries a resume subcommand", () => {
    for (const name of hubNames()) {
      for (const sub of hub(name)!.subcommands) {
        expect(sub.label.startsWith("resume")).toBe(false)
      }
    }
  })
})

describe("menu contents", () => {
  const labels = (name: string) => hub(name)!.subcommands.map((s) => s.label)

  test("hubs-10-observe carries status, tokens and sandbox", () => {
    for (const l of ["status", "tokens", "sandbox"]) expect(labels("hubs-10-observe")).toContain(l)
  })

  test("hubs-08-remember carries capture, context, recall, ingest, learn and window", () => {
    for (const l of ["capture", "context", "recall", "ingest", "learn", "window"]) {
      expect(labels("hubs-08-remember")).toContain(l)
    }
  })

  test("agents-md lives in hubs-00-bootstrap map, not in the writing menu", () => {
    expect(labels("hubs-00-bootstrap")).toContain("map")
    expect(labels("hubs-09-write")).not.toContain("agents-md")
    const r = route("copyedit-hub", "agents-md")
    expect(r.ok).toBe(true)
    if (r.ok) {
      expect(r.payload.hub).toBe("hubs-00-bootstrap")
      expect(r.payload.mode).toBe("agents-md")
    }
  })

  test("story/voice and workspace are gone", () => {
    const all = hubNames().flatMap(labels)
    expect(all).not.toContain("voice")
    expect(all).not.toContain("workspace")
  })
})

describe("no duplicate labels across menus", () => {
  test("every subcommand label is unique", () => {
    const seen = new Map<string, string>()
    const dups: string[] = []
    for (const name of hubNames()) {
      for (const sub of hub(name)!.subcommands) {
        if (seen.has(sub.label)) dups.push(`${sub.label}: ${seen.get(sub.label)} vs ${name}`)
        else seen.set(sub.label, name)
      }
    }
    expect(dups).toEqual([])
  })
})

describe("every legacy route lands on a real target", () => {
  test("subcommand exists and its mode or modifier exists", () => {
    const bad: string[] = []
    for (const [old, target] of Object.entries(NEW_ROUTE_MAP)) {
      const hashAt = target.indexOf("#")
      const dest = hashAt === -1 ? target : target.slice(0, hashAt)
      const frag = hashAt === -1 ? "" : target.slice(hashAt + 1)
      const slash = dest.indexOf("/")
      const h = dest.slice(0, slash)
      const s = dest.slice(slash + 1)
      if (!hubNames().includes(h) || !labels(h).includes(s)) {
        bad.push(`${old} -> ${target}: no such subcommand`)
        continue
      }
      const spec = loadSubcommandSpec(h, s)
      if (!spec) { bad.push(`${old} -> ${target}: no spec`); continue }
      if (frag.startsWith("+")) {
        if (!spec.modifiers?.some((m) => m.id === frag.slice(1))) bad.push(`${old} -> ${target}: no such modifier`)
      } else if (frag) {
        if (!spec.modes?.some((m) => m.id === frag)) bad.push(`${old} -> ${target}: no such mode`)
      }
    }
    expect(bad).toEqual([])
  })

  function labels(name: string): string[] {
    return hub(name)?.subcommands.map((s) => s.label) ?? []
  }
})

describe("every mode is described", () => {
  test("each mode and modifier has an id, a label and a description", () => {
    const bad: string[] = []
    for (const name of hubNames()) {
      for (const sub of hub(name)!.subcommands) {
        const spec = loadSubcommandSpec(name, sub.label)
        for (const m of [...(spec?.modes ?? []), ...(spec?.modifiers ?? [])]) {
          if (!m.id || !m.label || !m.description) bad.push(`${name}/${sub.label}#${m.id}`)
        }
      }
    }
    expect(bad).toEqual([])
  })
})

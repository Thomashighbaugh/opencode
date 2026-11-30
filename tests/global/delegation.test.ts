import { describe, it, expect } from "vitest"
import * as fs from "fs"
import * as path from "path"
import { getGlobalConfigDir } from "../helpers/load-config"
import { HUB_FILE_MAP, LEGACY_ROUTE_MAP, loadSubcommandSpec, resolveRoute } from "../../plugins/hubs/data/hub-data"
import { validateTarget } from "../../tools/validate-delegation"

// Import each hub manifest directly (vitest resolves .ts imports via vite)
import bootstrapHub from "../../plugins/hubs/data/hubs-00-bootstrap"
import assetsHub from "../../plugins/hubs/data/hubs-01-assets"
import researchHub from "../../plugins/hubs/data/hubs-02-research"
import thinkHub from "../../plugins/hubs/data/hubs-03-think"
import buildHub from "../../plugins/hubs/data/hubs-04-build"
import verifyHub from "../../plugins/hubs/data/hubs-05-verify"
import runHub from "../../plugins/hubs/data/hubs-06-run"
import shipHub from "../../plugins/hubs/data/hubs-07-ship"
import rememberHub from "../../plugins/hubs/data/hubs-08-remember"
import writeHub from "../../plugins/hubs/data/hubs-09-write"
import observeHub from "../../plugins/hubs/data/hubs-10-observe"

const GLOBAL_DIR = getGlobalConfigDir()

const hubs = [
  bootstrapHub,
  assetsHub,
  researchHub,
  thinkHub,
  buildHub,
  verifyHub,
  runHub,
  shipHub,
  rememberHub,
  writeHub,
  observeHub
]

function checkDelegation(
  label: string,
  hubName: string,
  skill?: string,
  agent?: string,
  command?: string,
  inline?: boolean
): { ok: boolean; message?: string } {
  const types: string[] = []
  if (skill) types.push("skill")
  if (agent) types.push("agent")
  if (command) types.push("command")
  if (inline) types.push("inline")

  if (types.length === 0) {
    return { ok: false, message: `${hubName}/${label}: no delegation type` }
  }

  if (types.length > 1) {
    return { ok: false, message: `${hubName}/${label}: ambiguous (${types.join(", ")})` }
  }

  if (inline) return { ok: true }

  const type = types[0] as "skill" | "agent" | "command" | "inline"
  const target = skill || agent || command || ""
  const result = validateTarget(hubName, label, type, target, GLOBAL_DIR)
  if (result.status === "ok") return { ok: true }
  return {
    ok: false,
    message: `${hubName}/${label}: ${type} "${target}" — ${result.status}${result.error ? `: ${result.error}` : ""}`
  }
}

describe("hub subcommand delegation", () => {
  it("loads all 11 hub definitions", () => {
    expect(hubs.length).toBe(11)
    const names = hubs.map((h) => h.name).sort()
    expect(names).toEqual(
      [
        "hubs-00-bootstrap",
        "hubs-01-assets",
        "hubs-02-research",
        "hubs-03-think",
        "hubs-04-build",
        "hubs-05-verify",
        "hubs-06-run",
        "hubs-07-ship",
        "hubs-08-remember",
        "hubs-09-write",
        "hubs-10-observe"
      ].sort()
    )
  })

  for (const hub of hubs) {
    describe(`${hub.name} (${hub.subcommands.length} subcommands)`, () => {
      it.each(
        hub.subcommands.map((s) => ({
          label: s.label,
          skill: s.skill,
          agent: s.agent,
          command: s.command,
          inline: s.inline
        }))
      )("$label resolves to valid target", ({ label, skill, agent, command, inline }) => {
        const result = checkDelegation(label, hub.name, skill, agent, command, inline)
        expect(result.ok, result.message || "").toBe(true)
      })
    })
  }
})

// ─── validateTarget: the real function, not a copy ────────────────────────
//
// These exist because the suite above used to reimplement the path logic. The
// copy stripped `@` and the tool did not, so 21 routes read as `missing` in
// production while every test passed. Each case below runs the shipped function.

describe("validateTarget: @-prefixed agent targets", () => {
  it("resolves a bare agent name", () => {
    const r = validateTarget("think-hub", "deep-thinker", "agent", "deep-thinker", GLOBAL_DIR)
    expect(r.status).toBe("ok")
    expect(r.resolvedPath).toBe(path.join(GLOBAL_DIR, "agents", "deep-thinker.md"))
  })

  it("resolves an @-prefixed agent name to the same file", () => {
    // The regression. `@analyst` names `agents/analyst.md`; probing for
    // `agents/@analyst.md` reports a route that dispatches perfectly well as
    // missing, which is how 11.5% of the manifest became a false failure.
    const bare = validateTarget("research-hub", "analyst", "agent", "analyst", GLOBAL_DIR)
    const at = validateTarget("research-hub", "analyst", "agent", "@analyst", GLOBAL_DIR)
    expect(at.status).toBe("ok")
    expect(at.resolvedPath).toBe(bare.resolvedPath)
  })

  it("does not probe a literal @ in the filename", () => {
    const r = validateTarget("verify-hub", "critic", "agent", "@critic", GLOBAL_DIR)
    expect(r.resolvedPath).not.toContain("@")
  })

  it("every @-prefixed agent spec in the manifest resolves", () => {
    // The whole class, asserted against the real config rather than a sample.
    const atSpecs = hubs.flatMap((h) =>
      h.subcommands.flatMap((s) => {
        const modeAgents = (loadSubcommandSpec(h.name, s.label)?.modes ?? []).map((m) => m.agent)
        return [s.agent, ...modeAgents]
          .filter((a): a is string => !!a && a.startsWith("@"))
          .map((agent) => ({ hub: h.name, label: s.label, agent }))
      })
    )
    expect(atSpecs.length).toBeGreaterThan(0)
    const broken = atSpecs
      .map((s) => validateTarget(s.hub, s.label, "agent", s.agent, GLOBAL_DIR))
      .filter((r) => r.status !== "ok")
    expect(broken.map((r) => `${r.hub}/${r.subcommand}`)).toEqual([])
  })
})

describe("validateTarget: other delegation types", () => {
  it("resolves a skill target to its SKILL.md", () => {
    const r = validateTarget("verify-hub", "self-improve", "skill", "self-improvement", GLOBAL_DIR)
    expect(r.status).toBe("ok")
    expect(r.resolvedPath).toMatch(/skills[\\/]self-improvement[\\/]SKILL\.md$/)
  })

  it("reports a genuinely missing target as missing", () => {
    // The other direction: the `@` fix must not turn the tool into a rubber stamp.
    const r = validateTarget("x", "y", "agent", "@definitely-not-a-real-agent-xyz", GLOBAL_DIR)
    expect(r.status).toBe("missing")
    expect(r.error).toBeTruthy()
  })

  it("an inline subcommand needs no target", () => {
    const r = validateTarget("build-hub", "optimize", "inline", "", GLOBAL_DIR)
    expect(r.status).toBe("ok")
  })

  it("an empty target on a real delegation is empty, not missing", () => {
    // Distinct statuses: "you forgot to set it" is a different bug from
    // "the file is not there", and conflating them hides the first.
    const r = validateTarget("x", "y", "skill", "", GLOBAL_DIR)
    expect(r.status).toBe("empty")
  })

  it("a skill target is not @-stripped into a false negative", () => {
    // The strip is agent-specific. `@skill` is not a convention, so it must
    // stay unresolved rather than silently resolving to a different skill.
    const r = validateTarget("x", "y", "skill", "@self-improvement", GLOBAL_DIR)
    expect(r.status).toBe("missing")
  })
})

// ─── Lifecycle restructure ──────────────────────────────────────────────
// The 10 topical menus became 11 lifecycle phases. Overlapping subcommands were
// merged into one subcommand with modes. These tests pin that every old name
// still resolves, and that every mode's delegation target exists.

describe("pre-restructure hub names still resolve", () => {
  const OLD: Array<[string, string, string, string]> = [
    ["hub-setup", "setup", "hubs-00-bootstrap", "setup"],
    ["hub-setup", "setup-status", "hubs-00-bootstrap", "setup"],
    ["hub-setup", "migrate-v2", "hubs-00-bootstrap", "migrate"],
    ["scaffold-hub", "config", "hubs-01-assets", "config"],
    ["init-project", "setup", "hubs-00-bootstrap", "setup"],
    ["skills-hub", "add", "hubs-01-assets", "new"],
    ["orchestrate-hub", "ralph", "hubs-06-run", "loop"],
    ["knowledge-hub", "agents-md", "hubs-00-bootstrap", "map"],
    ["git-hub", "changelog", "hubs-07-ship", "release"]
  ]

  it.each(OLD)("%s/%s resolves to %s/%s", (h, s, newHub, newSub) => {
    const r = resolveRoute(h, s)
    expect(r.hub).toBe(newHub)
    expect(r.sub).toBe(newSub)
    expect(loadSubcommandSpec(h, s), `${h}/${s} has no spec`).not.toBeNull()
  })

  it("the retired menus have no manifest entry", () => {
    for (const old of ["scaffold-hub", "hub-setup", "knowledge-hub", "copyedit-hub", "runtime-hub"]) {
      expect(Object.keys(HUB_FILE_MAP)).not.toContain(old)
    }
  })

  it("every legacy route points at a hub that exists", () => {
    // A rename that leaves a route aimed at a deleted hub fails only when a user
    // types the old name, which is the worst moment to find out.
    const dead = Object.keys(LEGACY_ROUTE_MAP)
      .map((key) => {
        const slash = key.indexOf("/")
        return resolveRoute(key.slice(0, slash), key.slice(slash + 1)).hub
      })
      .filter((h) => !HUB_FILE_MAP[h])
    expect([...new Set(dead)]).toEqual([])
  })

  it("hubs-00-bootstrap keeps the init state dir so old checkpoints still resolve", () => {
    expect(bootstrapHub.stateDir).toBe("init")
  })
})

describe("mode delegation targets", () => {
  it("every mode agent and skill resolves to a real file", () => {
    const broken: string[] = []
    for (const h of hubs) {
      for (const s of h.subcommands) {
        for (const m of loadSubcommandSpec(h.name, s.label)?.modes ?? []) {
          if (m.agent) {
            const r = validateTarget(h.name, `${s.label}#${m.id}`, "agent", m.agent, GLOBAL_DIR)
            if (r.status !== "ok") broken.push(`${h.name}/${s.label}#${m.id} agent ${m.agent}`)
          }
          if (m.skill) {
            const r = validateTarget(h.name, `${s.label}#${m.id}`, "skill", m.skill, GLOBAL_DIR)
            if (r.status !== "ok") broken.push(`${h.name}/${s.label}#${m.id} skill ${m.skill}`)
          }
        }
      }
    }
    expect(broken).toEqual([])
  })
})


import { describe, it, expect } from "vitest"
import * as fs from "fs"
import * as path from "path"
import { loadConfig, getGlobalConfigDir, parseJsonc } from "../helpers/load-config"

// This repo IS the global config directory — resolve from tests/ to project root
const CONFIG_DIR = path.resolve(__dirname, "..", "..")
const GLOBAL_DIR = getGlobalConfigDir()

// Known valid top-level keys from OpenCode schema (https://opencode.ai/config.json)
const VALID_KEYS = new Set([
  "$schema",
  "shell",
  "logLevel",
  "server",
  "command",
  "skills",
  "references",
  "watcher",
  "snapshots",
  "plugins",
  "share",
  "update",
  "model",
  "small_model",
  "default_agent",
  "username",
  "timezone",
  "agents",
  "commands",
  "providers",
  "policies",
  "mcp",
  "formatter",
  "lsp",
  "instructions",
  "permissions",
  "media",
  "enterprise",
  "tool_output",
  "compaction",
  "warming",
  "websearch",
  "worktree",
  "automations",
  "experimental"
])

// Keys that are deprecated — V1 names superseded by the V2 schema
const DEPRECATED_KEYS = new Set([
  "reference", // → references
  "autoshare", // → share
  "autoupdate", // → update
  "mode", // → agents
  "layout", // deprecated, always stretch
  "maxSteps", // → steps (inside AgentConfig)
  "agent", // → agents
  "command", // → commands
  "provider", // → providers
  "plugin", // → plugins
  "permission", // → permissions (ordered rule array)
  "snapshot", // → snapshots
  "attachment", // → media
  "logLevel", // dropped in V2
  "server", // dropped in V2
  "disabled_providers", // dropped in V2
  "enabled_providers" // dropped in V2
])

// Keys that are NOT valid at top level
const INVALID_KEYS = new Set(["rules", "agentPaths", "project", "tools", "extends"])

describe("opencode.jsonc schema compliance", () => {
  const configRoot = loadConfig(CONFIG_DIR)
  if (!configRoot) throw new Error(`No opencode.json(c) found in ${CONFIG_DIR}`)

  const { config, configPath } = configRoot
  const topKeys = Object.keys(config)

  describe("top-level keys", () => {
    it("loads config file successfully", () => {
      expect(config).toBeDefined()
      expect(typeof config).toBe("object")
    })

    it("has no completely unknown keys (warn-only)", () => {
      const unknown = topKeys.filter((k) => !VALID_KEYS.has(k) && !DEPRECATED_KEYS.has(k) && !INVALID_KEYS.has(k))
      // Unknown keys are informational warnings, not failures
      if (unknown.length > 0) {
        console.warn(`[schema] Unknown top-level keys (may not be recognized): ${unknown.join(", ")}`)
      }
      expect(unknown).toEqual([])
    })

    it("has no deprecated keys", () => {
      const deprecated = topKeys.filter((k) => DEPRECATED_KEYS.has(k))
      expect(deprecated).toEqual([])
    })

    it("has no invalid keys", () => {
      const invalid = topKeys.filter((k) => INVALID_KEYS.has(k))
      expect(invalid).toEqual([])
    })

    it("all keys are either valid or known-deprecated", () => {
      const allKnown = new Set([...VALID_KEYS, ...DEPRECATED_KEYS, ...INVALID_KEYS])
      const unknown = topKeys.filter((k) => !allKnown.has(k))
      expect(unknown).toEqual([])
    })
  })

  describe("recommended keys", () => {
    it("should have $schema pointing to OpenCode config schema", () => {
      expect(config["$schema"]).toBe("https://opencode.ai/config.json")
    })

    it("should NOT pin a model — model is chosen at runtime", () => {
      // This config deliberately pins no model. OpenCode (or the user) selects
      // the model at runtime, so a hardcoded `model` here would override that.
      expect(config.model).toBeUndefined()
      expect(config.small_model).toBeUndefined()
    })

    it("should have a default_agent configured", () => {
      expect(config.default_agent).toBeDefined()
      expect(typeof config.default_agent).toBe("string")
    })
  })

  describe("project templates pin no model", () => {
    // Six of the seven archetypes shipped `"default_model":
    // "opencode/deepseek-v4-flash-free"` and nothing in the repo ever read the
    // field — dead metadata that still looked like a pin, and would have been
    // copied into a provisioned project by whoever added the first consumer. The
    // policy tests above only covered opencode.jsonc and agents/, which is
    // exactly how these survived.
    it("every archetype manifest leaves default_model unset", () => {
      const dir = path.join(CONFIG_DIR, "templates", "projects")
      const manifests = fs
        .readdirSync(dir)
        .map((name) => path.join(dir, name, "manifest.json"))
        .filter((f) => fs.existsSync(f))

      expect(manifests.length).toBeGreaterThan(0)
      const pinned = manifests
        .filter((f) => parseJsonc(fs.readFileSync(f, "utf-8"))?.default_model != null)
        .map((f) => path.relative(CONFIG_DIR, f))
      expect(pinned, `template(s) pin a model: ${pinned.join(", ")}`).toEqual([])
    })
  })

  describe("permissions structure", () => {
    // V2 prepends an allow-all base policy plus .env ask-guards to every agent,
    // so a config-level `permissions` key is optional and only used to restrict.
    it("uses the V2 permissions array when present", () => {
      if (config.permissions === undefined) return
      expect(Array.isArray(config.permissions)).toBe(true)
      for (const rule of config.permissions as Array<Record<string, unknown>>) {
        expect(typeof rule.action).toBe("string")
        expect(typeof rule.resource).toBe("string")
        expect(["allow", "ask", "deny"]).toContain(rule.effect)
      }
    })

    it("does not use the V1 permission object", () => {
      expect(config.permission).toBeUndefined()
    })
  })

  describe("mcp structure (V2)", () => {
    const mcp = config.mcp as Record<string, unknown> | undefined

    it("nests servers under mcp.servers", () => {
      expect(mcp).toBeDefined()
      expect(mcp!.servers).toBeDefined()
      expect(typeof mcp!.servers).toBe("object")
    })

    it("has no flat server names at the mcp root", () => {
      const stray = Object.keys(mcp!).filter((k) => k !== "servers" && k !== "timeout")
      expect(stray, `servers must live under mcp.servers, not mcp.${stray.join(", mcp.")}`).toEqual([])
    })

    it("uses disabled, never the V1 enabled key", () => {
      for (const [name, server] of Object.entries(mcp!.servers as Record<string, Record<string, unknown>>)) {
        expect(`enabled` in server, `${name} uses V1 "enabled"; omit it or use "disabled"`).toBe(false)
      }
    })
  })

  describe("providers structure (V2)", () => {
    const providers = config.providers as Record<string, Record<string, unknown>> | undefined

    it("uses package and settings, not npm and options", () => {
      for (const [id, provider] of Object.entries(providers ?? {})) {
        expect(provider.npm, `${id} uses V1 "npm"`).toBeUndefined()
        expect(provider.options, `${id} uses V1 "options"`).toBeUndefined()
        expect(typeof provider.package).toBe("string")
        expect(typeof provider.settings).toBe("object")
      }
    })

    it("declares modelID on every model", () => {
      for (const [id, provider] of Object.entries(providers ?? {})) {
        const models = (provider.models ?? {}) as Record<string, Record<string, unknown>>
        for (const [alias, model] of Object.entries(models)) {
          expect(model.modelID, `${id}/${alias} is missing modelID`).toBeDefined()
        }
      }
    })

    it("keeps literal secrets out of the config", () => {
      const text = fs.readFileSync(configPath, "utf-8")
      expect(text).not.toMatch(/ntl_live_|sk-[A-Za-z0-9]{20,}|AIzaSy/)
    })
  })
})

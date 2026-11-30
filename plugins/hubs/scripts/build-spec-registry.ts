/**
 * Build Script: Pre-compile hub subcommand specs into a single JSON registry.
 *
 * Scans all plugins/hubs/data/hubs/<hub>/<subcommand>.ts files, extracts the
 * HubSubcommandSpec fields, and writes a single JSON file at
 * plugins/hubs/data/hubs/spec-registry.json.
 *
 * Usage: bun plugins/hubs/scripts/build-spec-registry.ts
 *        bun plugins/hubs/scripts/build-spec-registry.ts --watch
 *
 * The registry is a cache, not a replacement. loadSubcommandSpec() in
 * hub-data.ts checks the registry first, then falls back to require().
 */

import * as fs from "fs"
import * as path from "path"
import { fileURLToPath } from "node:url"

// The registry is built by requiring the TS spec modules; Node's ESM loader
// cannot do that and would silently write an empty registry. Fail loudly.
if (typeof (globalThis as any).Bun === "undefined") {
  console.error("build-spec-registry must run under Bun: bun plugins/hubs/scripts/build-spec-registry.ts")
  process.exit(1)
}

// ─── Config ───────────────────────────────────────────────────────────

const HERE = typeof __dirname !== "undefined" ? __dirname : path.dirname(fileURLToPath(import.meta.url))
const HUBS_DIR = path.join(HERE, "..", "data", "hubs")
const OUTPUT_PATH = path.join(HUBS_DIR, "spec-registry.json")

// Fields from HubSubcommandSpec that are JSON-serializable
const SPEC_FIELDS = [
  "label", "description", "reminder", "skill", "agent", "command",
  "inline", "phases", "detailedDescription", "tools", "rules",
  "relatedSkills", "examples", "warnings", "modes", "modifiers",
] as const

// ─── Logic ────────────────────────────────────────────────────────────

function getHubDirs(): string[] {
  return fs.readdirSync(HUBS_DIR).filter((entry) => {
    const fullPath = path.join(HUBS_DIR, entry)
    return fs.statSync(fullPath).isDirectory()
  })
}

function getSpecFiles(hubDir: string): string[] {
  const fullPath = path.join(HUBS_DIR, hubDir)
  return fs.readdirSync(fullPath).filter(
    (entry) => entry.endsWith(".ts") && entry !== "index.ts"
  )
}

function extractSpec(hubDir: string, fileName: string): Record<string, unknown> | null {
  const filePath = path.join(HUBS_DIR, hubDir, fileName)
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const mod = require(filePath)
    const spec = (mod.default || mod.spec) as Record<string, unknown>
    if (!spec || typeof spec !== "object") {
      return null
    }

    // Extract only the known serializable fields
    const entry: Record<string, unknown> = {}
    for (const field of SPEC_FIELDS) {
      if (field in spec) {
        entry[field] = spec[field]
      }
    }

    // Must have at least 'label' to be useful
    if (!entry.label) {
      return null
    }

    return entry
  } catch {
    return null
  }
}

function buildRegistry(): Record<string, Record<string, unknown>> {
  const registry: Record<string, Record<string, unknown>> = {}
  const hubDirs = getHubDirs()

  for (const hubDir of hubDirs) {
    const specFiles = getSpecFiles(hubDir)
    if (specFiles.length === 0) continue

    for (const fileName of specFiles) {
      const key = fileName.replace(/\.ts$/, "")
      const entry = extractSpec(hubDir, fileName)
      if (entry) {
        registry[`${hubDir}/${key}`] = entry
      }
    }
  }

  return registry
}

// ─── Main ─────────────────────────────────────────────────────────────

const WATCH_FLAGS = ["--watch", "-w"]

function main(): void {
  const isWatch = process.argv.slice(2).some((arg) => WATCH_FLAGS.includes(arg))

  const registry = buildRegistry()
  const count = Object.keys(registry).length

  // Sort keys so the output is deterministic. Directory traversal order from
  // readdirSync varies by filesystem, which otherwise rewrites the whole file
  // on every rebuild and buries real changes in a ~2000-line phantom diff.
  // Consumers treat this as a keyed lookup (hub-data.ts loadSpecRegistry), and
  // TUI display order comes from the tools/hub-*.ts manifests, so key order
  // here is not load-bearing.
  const sorted = Object.fromEntries(Object.entries(registry).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)))

  fs.writeFileSync(OUTPUT_PATH, JSON.stringify(sorted, null, 2), "utf-8")

  if (isWatch) {
    console.log("\nWatching for changes... (Ctrl+C to stop)")
    const dirs = getHubDirs().map((d) => path.join(HUBS_DIR, d))
    dirs.forEach((d) => {
      fs.watch(d, (eventType, fileName) => {
        if (fileName && fileName.endsWith(".ts") && fileName !== "index.ts") {
          console.log(`\nChange detected: ${fileName} (${eventType})`)
          // Rebuild — simple approach: clear require cache for the changed file
          const filePath = path.join(d, fileName)
          delete require.cache[require.resolve(filePath)]
          main()
        }
      })
    })
    // Keep process alive
    setInterval(() => {}, 60000)
  }
}

main()

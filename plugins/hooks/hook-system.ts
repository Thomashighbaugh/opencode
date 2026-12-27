import { existsSync, readdirSync } from "fs"
import { join } from "path"
import { pathToFileURL } from "url"

import type { ChildRegistry } from "./child-registry"

/**
 * hook-system.ts — the contract the hooks plugin offers to hook modules, and
 * the loader that discovers them.
 *
 * The plugin is the MECHANISM: it owns the V2 adapter, dispatch, child-process
 * bookkeeping, and this interface. It defines no specific hooks of its own.
 * Specific hooks are modules in:
 *
 *   <config>/hooks/            user hooks, global to every project
 *   <project>/.opencode/hooks/ project hooks (skipped when the "project" is
 *                              this user-scoped config itself)
 *
 * A module is any `.ts` file (not starting with `_`) exporting:
 *
 *   export function register(system: HookSystem): void | Promise<void>
 *
 * Modules are loaded in filename order, user directory before project
 * directory. A module that throws is logged and skipped: it never takes down
 * plugin startup or the other modules.
 */

/** The subset of a cache namespace a hook module may use. */
export interface HookCache {
  get<T = unknown>(key: string): T | undefined
  set(key: string, value: string, ttlMs?: number): void
}

/** The plugin's cache instances, handed to hook modules so stats stay shared. */
export interface HookCacheApi {
  get(namespace: string): HookCache
  key(...parts: string[]): string
}

export interface HookSystem {
  /** Project root the session is running in. */
  directory: string
  /** Registry that reaps child processes on exit, reload, or over-age. */
  childRegistry: ChildRegistry
  /** Cache namespaces owned by the plugin, so a hook never loads its own copy. */
  cache: HookCacheApi
  /** Subscribe to a raw host event type (`file.edited`, `session.created`, ...). */
  on(eventType: string, handler: (event: any) => void | Promise<void>): void
  /** Register a handler for a V1 hook domain (`experimental.chat.system.transform`, `chat.message`, ...). */
  hook(domain: string, handler: (input: any, output: any) => void | Promise<void>): void
  /** Contribute a field to `__hubsDiagnostics()`. Last registration of a name wins. */
  diagnostics(name: string, provider: () => unknown): void
}

export interface HookModule {
  register(system: HookSystem): void | Promise<void>
}

// ── Diagnostics registry ─────────────────────────────────────────────────────
// Modules contribute their own fields; the plugin's __hubsDiagnostics() spreads
// them. Keeps vectorize/goal/... specifics out of the plugin while preserving
// the fields the diagnostics surface always reported.

const diagnosticsProviders = new Map<string, () => unknown>()

/** Contribute a field to `__hubsDiagnostics()`. Last registration of a name wins. */
export function registerDiagnostics(name: string, provider: () => unknown): void {
  diagnosticsProviders.set(name, provider)
}

export function collectDiagnostics(): Record<string, unknown> {
  const out: Record<string, unknown> = {}
  for (const [name, provider] of diagnosticsProviders) {
    try {
      out[name] = provider()
    } catch (err) {
      out[name] = { error: err instanceof Error ? err.message : String(err) }
    }
  }
  return out
}

// ── Loader ───────────────────────────────────────────────────────────────────

/** Load every hook module from the given directories, in order. */
export async function loadHookModules(dirs: string[], system: HookSystem): Promise<string[]> {
  const loaded: string[] = []
  for (const dir of dirs) {
    if (!existsSync(dir)) continue
    let files: string[]
    try {
      files = readdirSync(dir)
        .filter((name) => name.endsWith(".ts") && !name.startsWith("_"))
        .sort()
    } catch {
      continue
    }
    for (const name of files) {
      const file = join(dir, name)
      try {
        const mod = await import(pathToFileURL(file).href)
        const register = mod.register ?? mod.default?.register
        if (typeof register !== "function") continue
        await register(system)
        loaded.push(file)
      } catch (err) {
        // A broken hook module is reported, never fatal: the plugin still
        // starts and the other hooks still run.
        console.error(`[hooks] hook module failed (${file}):`, err instanceof Error ? err.message : err)
      }
    }
  }
  return loaded
}

/**
 * Hooks entry point for the Hubs plugin.
 *
 * This file is the MECHANISM only: it resolves the hook directories, loads the
 * hook modules from them, and composes the handlers they register onto the V1
 * hook map that index.ts re-registers on the V2 domains.
 *
 * No specific hook is defined here. User hooks live in <config>/hooks/ and
 * project hooks in <project>/.opencode/hooks/.
 */
import { existsSync } from "fs"
import { join, resolve } from "path"
import { homedir } from "os"

import { getCache, CacheManager, cacheStatsByNamespace } from "../../tools/cache-utils"

import { ChildRegistry } from "./child-registry"
import { resolveRuntime } from "./runtime"
import {
  collectDiagnostics,
  loadHookModules,
  registerDiagnostics,
  type HookSystem,
} from "./hook-system"

/**
 * Where hook modules are loaded from: the user hooks directory of this config,
 * plus the project hooks directory when the session is a real project. This
 * config IS the user-scoped configuration, so when the session runs in it the
 * .opencode/hooks dir is not a project hooks dir and is not loaded.
 */
function hookDirectories(directory: string): string[] {
  // The config root: where this plugin lives (plugins/hooks -> ../..), with the
  // conventional install location as a fallback for environments where
  // __dirname is not a real filesystem path (some test runners).
  const roots = [join(__dirname, "..", ".."), join(homedir(), ".config", "opencode")]
  const configRoot = roots.find((root) => existsSync(join(root, "plugins", "hooks"))) ?? roots[0]
  const dirs = [join(configRoot, "hooks")]
  if (resolve(directory) !== resolve(configRoot)) dirs.push(join(directory, ".opencode", "hooks"))
  return dirs
}

export async function createHooksRuntime({ directory }: { directory: string }) {
  const childRegistry = new ChildRegistry()
  childRegistry.start()
  activeChildRegistry = childRegistry

  const hooks: any = {}

  // ── Specific hooks live outside this plugin ──────────────────────
  // The plugin is the mechanism (dispatch, V2 mapping, child bookkeeping).
  // Hook modules come from <config>/hooks/ (user) and, when the session is a
  // real project, <project>/.opencode/hooks/ (project). A module registers
  // handlers through HookSystem; they compose after the core handlers, so
  // ordering matches the old in-file implementation.
  const moduleHooks = new Map<string, Array<(input: any, output: any) => void | Promise<void>>>()
  const eventHandlers = new Map<string, Array<(event: any) => void | Promise<void>>>()
  const hookSystem: HookSystem = {
    directory,
    childRegistry,
    cache: { get: getCache, key: CacheManager.key },
    on(eventType, handler) {
      const list = eventHandlers.get(eventType) ?? []
      list.push(handler)
      eventHandlers.set(eventType, list)
    },
    hook(domain, handler) {
      const list = moduleHooks.get(domain) ?? []
      list.push(handler)
      moduleHooks.set(domain, list)
    },
    diagnostics(name, provider) {
      registerDiagnostics(name, provider)
    },
  }
  await loadHookModules(hookDirectories(directory), hookSystem)
  for (const [domain, handlers] of moduleHooks) {
    const previous = hooks[domain]
    hooks[domain] = async (input: any, output: any) => {
      if (previous) await previous(input, output)
      for (const handler of handlers) await handler(input, output)
    }
  }
  if (eventHandlers.size > 0) {
    const previousEvent = hooks.event
    hooks.event = async ({ event }: any) => {
      if (previousEvent) await previousEvent({ event })
      for (const handler of eventHandlers.get(event?.type) ?? []) {
        try { await handler(event) } catch { /* a hook module must never break dispatch */ }
      }
    }
  }

  return hooks
}

// ─── Diagnostics ────────────────────────────────────────────────────────────
// Module-level handle to the plugin's child registry, otherwise unreachable
// from outside the plugin, which made "is it leaking a child?" unanswerable
// without attaching to the process from outside. Safe to call at any time.
let activeChildRegistry: ChildRegistry | null = null

export function __hubsDiagnostics() {
  return {
    runtime: resolveRuntime(),
    // Fields contributed by hook modules (vectorize stats, embedder state, ...).
    // The plugin reports only what it owns; the hooks own the rest.
    ...collectDiagnostics(),
    childCount: activeChildRegistry ? activeChildRegistry.size : 0,
    children: activeChildRegistry ? activeChildRegistry.describe() : [],
    cache: cacheStatsByNamespace(),
  }
}

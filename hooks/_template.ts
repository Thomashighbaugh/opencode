/**
 * _template.ts - a starting point for a hook module.
 *
 * Copy to `my-hook.ts` (drop the underscore) and edit. Files starting with `_`
 * are never loaded. See README.md for the two directories and the rules.
 */
import type { HookSystem } from "../plugins/hooks/hook-system"

export function register(system: HookSystem): void {
  // Raw host events: file.edited, file.watcher.updated, session.created, ...
  system.on("file.edited", (event: any) => {
    // const file = event?.properties?.file
  })

  // V1 hook domains: experimental.chat.system.transform, chat.message,
  // tool.execute.before, tool.execute.after, experimental.session.compacting,
  // permission.ask, command.execute.before
  system.hook("experimental.chat.system.transform", async (input: any, output: any) => {
    // output.system.push("<my-context>\n...\n</my-context>")
  })

  // Contribute a field to __hubsDiagnostics()
  system.diagnostics("my-hook", () => ({ loaded: true }))
}

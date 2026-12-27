# hooks/

Hook modules for the hooks plugin. The plugin (`plugins/hooks/`) is the
mechanism: it owns dispatch, the V2 adapter, child-process bookkeeping and the
module contract in `plugins/hooks/hook-system.ts`. This directory holds the
hooks themselves.

## Two directories

| Directory | Scope |
| --- | --- |
| `<config>/hooks/` (this one) | User hooks, apply to every project |
| `<project>/.opencode/hooks/` | Project hooks, apply only in that project |

When the session's directory IS this user-scoped config, only this directory is
loaded. Both are loaded in filename order, user hooks before project hooks.

## A hook module

Any `.ts` file not starting with `_` that exports `register`. Support libraries
live in `lib/`: the loader scans only this directory's top level, so a library
is never imported as a module (one that needs `bun:sqlite`, for example, cannot
load under a Node test runner).

```ts
import type { HookSystem } from "../plugins/hooks/hook-system"

export function register(system: HookSystem): void {
  system.on("file.edited", (event) => {
    // raw host event
  })
  system.hook("experimental.chat.system.transform", async (input, output) => {
    output.system.push("<my-context>...</my-context>")
  })
  system.diagnostics("my-hook", () => ({ ok: true }))
}
```

`_template.ts` is the copy-me starting point (the `_` prefix keeps it from
loading). `vectorize.ts` is a working example: context/code vector indexing and
injection.

## Rules

- **Never import native modules into the plugin process.** veclib, better-sqlite3,
  sqlite-vec and @huggingface/transformers load only in spawned children (see
  `vectorize.ts`; the regression guards in
  `skills/vectorize-context/tests/cli.test.ts` pin this). Importing them here
  froze the machine once.
- **Register every child** with `system.childRegistry` so a crash or reload
  cannot strand it.
- **Degrade when a dependency is absent.** If the script or store a hook needs
  is missing, return quietly; never throw into a turn.
- **Event-driven, not polled.** No `setInterval`; react to `system.on` events and
  debounce bursts.
- A hook may import mechanism from `plugins/hooks/` (runtime, child registry,
  the `HookSystem` type). It may not be imported BY the plugin.
- **Value imports carry an explicit `.ts` extension** (`from "../tools/cache-utils.ts"`).
  Hook modules are imported at runtime by absolute path, so under Node they
  resolve natively with no bundler; Bun accepts the same specifier. Type-only
  imports may stay extensionless (they are erased).

<!-- Parent: ../AGENTS.md -->

# hooks (V2 adapter over the V1 modules)

`index.ts` boots the V1 factory in `hooks.ts` and re-registers its hook map on the
V2 domains — a port by mapping, not a rewrite:

| V1 hook | V2 registration |
| --- | --- |
| `event` | `ctx.event.subscribe` |
| `tool.execute.before` / `.after` | `ctx.tool.hook` (after writes changed output back to `event.result.content`) |
| `chat.message` | `ctx.session.hook("prompt")` |
| `experimental.chat.system.transform` | `ctx.session.hook("context")` — strings converted to `{type:"text"}` parts |
| `experimental.session.compacting` | `ctx.session.hook("compaction")` — appends to `result.summary`, else queues context for the next turn |
| `permission.ask` | `ctx.permission.hook("evaluate")` — maps `shell` → legacy `bash` |
| `command.execute.before` / goal dispatch | `ctx.command.transform` for `/goal`; retired mode commands are no longer registered |

Specific hooks are not defined in this plugin. `hook-system.ts` is the contract
(`HookSystem`) and the loader: modules in `<config>/hooks/` (user) and
`<project>/.opencode/hooks/` (project) register their own handlers. `hubs.ts`
registers the session, tool, context, compaction, permission, chat and command
handlers; `vectorize.ts` registers retrieval. Their support libraries (modes,
keywords, goal, telemetry, adhd, distill, cache, compaction) live in
`hooks/lib/`, which the loader never scans.

`session.ts` is the only behaviour service kept in the plugin: context queueing,
state paths, and heartbeat/stall helpers used by the modules.

`/goal` is registered directly on `ctx.command.transform`; it supports
`/goal <objective>`, `status`, `pause`, `resume`, `clear`, `complete`, and
`blocked`. Goal continuation is driven by `hooks/lib/goal-wire.ts` on `session.idle`,
which reads the finished turn from the OpenCode DB, checks completion markers,
records the turn budget, and submits a continuation with `resume: true`.
The read tries the V1 tables (`message`, `part`) and then V2 (`session_message`,
with token deltas from `session_v2`). Before the V2 fallback, `/goal` did nothing in
V2 sessions.

Known gap: V2 has no global command-execute hook, so arbitrary command text
cannot be intercepted; retired mode commands are no longer registered.

<!-- Parent: ../AGENTS.md -->

# runtime — memory and token efficiency

Part of the hubs plugin. `runtime` has two labeled halves:

- **Memory** — `MemoryService`, the `memory_learn` / `memory_recall` / `memory_get` /
  `memory_forget` tools, per-turn memory injection, and decision/artifact promotion.
  Shares `.opencode/state/vector/memory.db` with the `hubs-08-remember` menu.
- **Token efficiency** — fill %, quality scoring, request accounting, mechanical alternatives,
  shell compression, and nudges. Backs the `hubs-10-observe` token and status subcommands.

`plugins/hubs/index.ts` calls `setup()`; this module does not register itself as a standalone
plugin and imports nothing back from the hub router.

| Path | Role |
| --- | --- |
| `index.ts` | Memory + token-efficiency entry — tools, hooks, compaction and turn analytics |
| `src/decisions.ts` | **Decision extractor** — cue/veto/`ask` pipeline over turn output |
| `src/menu.ts` | Menu item table and dispatch (`buildMenuItems`, `runMenuAction`) |
| `src/service.ts`, `src/config.ts` | Feature flags and service wiring |
| `src/analyze.ts`, `src/quality.ts`, `src/intel.ts`, `src/nudges.ts` | Fill %, quality grade, digests, nudges |
| `src/compress.ts`, `src/mechanical.ts` | Local output compression and tool-promotion helpers |
| `src/memory.ts`, `src/db/` | Memory service and SQLite stores (memory + opencode telemetry) |
| `src/jit.ts` | JIT memory: appends memories tied to the file or error a tool call just hit |
| `src/edit-memory.ts` | Edit memory: writes one mechanical note per edited file, per session |
| `src/checkpoint.ts`, `src/continuity.ts`, `src/compaction.ts` | Checkpoint / resume / compaction mode |
| `src/pricing/`, `src/rerank.ts`, `src/text.ts`, `src/privacy.ts` | Cost table, reranking, text utils, redaction |
| `test/` | Bun tests (`bun test plugins/runtime`) |

## Tools

| Tool | Purpose |
| --- | --- |
| `runtime-status` | Live context health, fill %, tool count, quality grade |
| `runtime-decide` | Pick one label from a registered option set with a **local ONNX model** — no inference request |
| `runtime` | Dispatch a runtime/token-use action by id (backs the hubs knowledge and runtime subcommands) |
| `memory_learn` / `memory_recall` / `memory_get` / `memory_forget` | Local memory CRUD and hybrid recall |

The `/runtime` menu is retired. Its commands live in `/hubs-10-observe` (status, flags, health, token use) and `/hubs-08-remember` (memory, recall, context, window); `/runtime` is a one-line pointer.

`runtime-decide` is the "don't escalate to a bigger model for a mechanical choice" surface. It takes a
**registered** decision id and a piece of text, and returns one label from that decision's fixed
option set. It cannot be given new options:

```
runtime-decide { decision: "asksChoice", text: "Pick one: rewrite or revert." }
runtime-decide { stats: true }
```

There is deliberately no free-form `question` + `contrast` path. Options typed at call time have no
fixed membership and no corpus, so any threshold attached to them is invented — which would make
`source: "model"` a guess wearing a measurement's clothes. A question worth asking locally is worth
adding to the registry, where its separation gets measured before it ships.

## The decisions model

`src/decisions.ts` replaced a single `DECISION_RE` word list that was wrong in both directions on
real output: it accepted "I resolved the merge conflict" (work) and "confirm the build passes"
(an instruction), and it missed "Going with q8", "From now on…", "Final call: …" and "Use bun,
not npm". A missed decision is dropped at compaction and is never recoverable, so the cue set is
written for precision first and then widened deliberately.

Pipeline per sentence, each step cheaper than the next:

| Step | Signal |
| --- | --- |
| 1 | **Veto** — an option, a hypothetical, a question (`?`, could/would/might, `if we`, `let me know`, …) |
| 2 | **Cue** — a commitment marker (`Decision:`, `we agreed`, `going with`, `from now on`, `final call`, `let's <verb>`, …) |
| 3 | **`ask`** — only for cued sentences that contain second-person address |
| 4 | **default** — nothing cached means no verdict |

Vetoes run first because "Should we stick with Postgres?" contains "stick with". The `ask` call is
gated on `/\b(?:you|your)\b/i` because the question classifier lives on `nli-deberta-v3-xsmall`
(threshold 0.677), where a preference statement scores 0.289 — well below the threshold — while
mobilebert, the gate's own model, cannot separate asks from preference statements at all.

Measured cue-only on the 30/30 corpus in `tests/global/fixtures/decision-corpus.ts`:
**96.7 % recall, 100 % precision**, one documented miss ("Right, so: runtime owns memory, …").

### Why the model is not the primary signal

Zero-shot NLI cannot separate *committed* from *reported* stance: across five framings on 30/30
realistic sentences it measured AUC 0.37–0.75, and an embedding-prototype attempt scored at
chance. The 0.972 seen earlier was an artefact of a small balanced set. So the extractor keeps the
commitment signal in cues — auditable, free, and correctable without retraining — and uses the
model only where it measurably works. See
`skills/vectorize-context/scripts/decisions.ts` for the registered decisions, their thresholds,
and the rejected ones.

## Feature flags

All default `true`, env-overridable:

`HUBS_PRECISE_PROMPTS`, `HUBS_ANTI_DUPLICATION`, `HUBS_SINGLE_CONCERN`, `HUBS_QUICK_ROUTING`,
`HUBS_PRE_COMPUTATION`, `HUBS_CUT_EXPLORE_AGENT`, `HUBS_PREFER_FEWER_LARGER_REQUESTS`,
`HUBS_MECHANICAL_ALTERNATIVES`, `HUBS_PROMOTE_TO_PROJECT_TOOLING`,
`HUBS_PREFER_TYPESCRIPT_OVER_PYTHON`, `HUBS_MEMORY`, `HUBS_KEEP_WARM`, `HUBS_JIT_MEMORY`, `HUBS_EDIT_MEMORY`.

## Savings ledger

One file for the whole machine: `~/.local/share/opencode/runtime/runtime.db` (not per project — it holds
quality cache, savings and checkpoints keyed by session and project). `/hubs-00-bootstrap setup|refresh`
creates it through the `runtime` tool action `init`; it also opens lazily if a write happens first.

Rows are written by the `tool.execute.after` hook. Only four types are savings:

| Counts as saved | Does not |
| --- | --- |
| `compression`, `delta_compression`, `structure_map`, `search_compression` | `meta-large-output` (raw size of a large result), `decision_extracted` (length of extracted text), `artifact_sweep` (0) |

Summing the right-hand column reports sizes as if they were savings, and double-counts
`compression` for the same output. The sidebar and `runtime savings` both exclude them.

Two facts that made this metric read 0 for weeks:

- `Tool.Result.content` is `string | ReadonlyArray<{ type, text }>`, and V2 builtin tools return the
  array form. The hook read only the string form, so `before` was always `""`, nothing was compressed,
  and nothing was logged. Both shapes go through `resultText` / `replaceResultText` in `src/text.ts`;
  a result with non-text parts is never rewritten, because a saving that was not applied must not be
  logged.
- The sidebar asked for a 24-hour window and then filtered by session. A session older than a day
  reported 0 no matter what it had saved. `store.savingsForSession(id)` scopes by session and has no
  window.

`store.ready()` awaits the lazy open; reads used to race it and return `[]` for the first seconds after
startup.

## Edit memory

`src/edit-memory.ts` runs as an `execute.after` hook next to JIT memory. When an edit-family tool completes (`edit`, `write`, `regex-edit`, `json-edit`, `yaml-edit`, `conf-edit`, `multi-edit`), it writes one memory for that file.

| Field | Source |
| --- | --- |
| path | the tool's `path` / `filePath` / `file` / `glob`, project-relative; escapes, `.opencode/state` and vendored trees are skipped |
| content | identifiers the edit added and removed, read from `oldString`/`newString` (or written content): `Edited src/a.ts with edit: added backoff; removed sleepMs.` |
| category | `workflow`, importance 2 |
| embedding | `MemoryService.learn`, local ONNX embedder - no remote inference |

No model call decides the note. One memory per file per session: a later edit of the same file replaces the earlier note, so the store does not fill with one row per keystroke. `HUBS_EDIT_MEMORY=false` turns it off, and `HUBS_MEMORY=false` disables it along with the rest of the memory system.

## JIT memory

`src/jit.ts` runs as an `execute.after` hook, registered after the compression hook so compression cannot strip what it appends. It answers "what do I know about this file or this error" instead of "what do I know about this task" (the latter is the per-turn recall in the context hook).

| Trigger | Lookup |
| --- | --- |
| `read` or an edit-family tool on a project path | `MemoryService.memoriesForFile`: active memories whose `memory_files` entry covers the path, exact or glob (`covers`/`globToRegExp`) |
| shell output with a failure line | `MemoryService.recall` on that line, keeping `gotcha` memories scoring 0.2 or higher |

Limits: each memory is shown at most once per session, and one injection holds at most 3 memories and 1600 characters. The hook only reads memory and never writes it. `HUBS_JIT_MEMORY=false` turns it off. Memory paths are matched relative to the project root, so a memory learned for `src/**/*.ts` surfaces when any matching file is opened.

graph.db opens through `bun:sqlite` under Bun (`graphlib.ts` `openBunDatabase`). Loading better-sqlite3 under Bun panics with `NAPI FATAL ERROR`, and try/catch cannot catch that panic.

`HUBS_DATA_DIR` overrides the data directory (default `~/.local/share/opencode/runtime`).

## Testing

- `bun test plugins/runtime` — plugin-local behaviour.
- `npx vitest run tests/global/decisions.test.ts` — the engine and extractor contracts.
- Nudges deliver by injection only (no toast, no off switch).
- `ctx` is typed `any` throughout; the todo/hubs TUI plugins infer from `Plugin.Definition`
  instead of casting.

<!-- MANUAL: -->

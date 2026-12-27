<!-- Parent: ../AGENTS.md -->

# todo (V2)

The human's project todo list. Committed, distinct from the agent's `todowrite` list.

| Path | Role |
| --- | --- |
| `index.ts` | Server entry: intentional no-op (no agent tool — the human owns this list) |
| `tui.tsx` | `/todo` + palette menu: Enter sends the item to the agent and keeps it open; ctrl+a add, ctrl+i insert, ctrl+d delete, ctrl+r archive, ctrl+o open archive |
| `ops.ts` | Pure operations (add/list/archiveItem/remove/archive/resolveId) used by TUI and tests |
| `todo-store.ts` | Store: one markdown file per item in `.opencode/todo/` (YAML frontmatter, read mechanically), archived into `.opencode/todo/archive/`; seeds `README.md` + `TEMPLATE.md`; migrates a legacy `todos.json`/`archive.jsonl` to `.bak` on first read |

Adapted from [agent-style's `todo/` drop box](https://github.com/yzhao062/agent-style/tree/main/todo): a folder of markdown files an agent reads mechanically. Difference here: items are committed and durable, and the `/todo` menu both reads and writes them. Listing and opening an item make no model call.

Tests: `tests/plugins/todo-ops.test.ts`, `tests/global/todo-store.test.ts`.

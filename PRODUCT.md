# Product

## What this is

OpenCode Hubs: a deeply customized harness for the OpenCode 2 coding agent —
one primary agent (`hubs`), 31 specialist subagents, 11 lifecycle command
menus, a local memory/retrieval plane, and a test suite that checks behaviour
instead of prose (`README.md:1-11`, `AGENTS.md` Overview).

This repository is the operator's entire agent environment: the layer between
a model and a repository — which agent runs, what it may read, what it
remembers, how work is routed, and what counts as done. The older V1 setup is
frozen on branch `v1`; `opencode2` does not load it (`README.md:8-10`).

## Who uses it

One operator, in a terminal, driving coding sessions. Everything they touch
is either the OpenCode TUI (rendered by the host, themed by `cli.json`) or
Markdown in a terminal/editor (`cli.json` `session.markdown: "rendered"`).

## Surface and mode

- **Operate** — the TUI: command pickers, a skills sidebar, prompts, diffs.
  Scanability and keyboard speed outrank expression.
- **Read** — the corpus around it: `AGENTS.md`, `rules/`, `.opencode/context/`,
  plugin `AGENTS.md` files. Dense, table-first reference prose.

## Principles (inferred from the code, not declared)

- The configuration is the product; prose that nothing enforces is trimmed
  (test suite + hooks enforce what `README.md` claims).
- No model is pinned anywhere — the operator or the runtime chooses
  (`tests/global/schema.test.ts:117-122`, `tests/global/agent-format.test.ts:70-76`).
- Restrict by exception: the V2 base policy allows everything, configs add
  only deny/ask rules (`opencode.jsonc` header comments, `templates/`).
- Durable knowledge is committed context; volatile state stays ignored
  (`.opencode/context/` vs `.opencode/state/`, `AGENTS.md` State vs Context).

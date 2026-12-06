# Design

Generated from the existing code by `design-system document`. Values below are
recorded from the files cited, not invented; anything inferred is labelled
**inferred** and anything absent is labelled **absent**.

## Visual direction

**Operate + Read, terminal-native, quiet.** The interface is the OpenCode 2
TUI plus Markdown read in a terminal. There is no web surface, no CSS, and no
brand layer of this repo's own: no `.css`/`.scss`/Tailwind config exists
outside `node_modules`, third-party browser-extension state
(`.opencode/state/browse/`), and one unused starter template
(`skills/design-system-starter/templates/design-tokens-template.json`).
The host TUI owns rendering; this repo supplies theme selection, keybinds,
and two small TUI contributions (`plugins/hubs/tui.tsx`,
`plugins/design-system/tui.tsx`).

## Colour strategy

- **Theme follows the host system theme.** `cli.json:3-5` sets
  `"theme": { "name": "system" }` — no palette is pinned in this repo.
- **Semantic slots, not literals.** TUI code reads host theme tokens
  (`ctx.theme.current.text`, `.textMuted`, `.primary`,
  `ctx.theme.text.muted`) so surfaces adapt to light/dark host themes
  (`plugins/hubs/tui.tsx:34-38,475-503`; `plugins/design-system/tui.tsx:35,127`).
- **Fallbacks only for a missing token:** muted text `#888888`, text/primary
  `#ffffff` (`plugins/hubs/tui.tsx:475-503`).
- **Inferred:** colour is used for hierarchy only — primary for the one
  interactive row (hub menu names), muted for everything informational.
  No accent palette, gradients, or status colours exist in project code.

## Typography

- **Absent in code — the terminal chooses.** No font family, size, or weight
  is set anywhere in the repo; OpenTUI `<text>` inherits the terminal font.
- **Markdown is the reading typography.** Session rendering is
  `session.markdown: "rendered"`, `session.thinking: "hide"`,
  `session.verbosity: "low"` (`cli.json` `session` block), so prose arrives
  compact: table > bullets > prose (`rules/output-compression.md`), plain
  prose with no AI tells (`rules/writing-style.md`).
- **Inferred:** hierarchy in prose is structural (headings, tables, code
  spans), not typographic — the corpus (`AGENTS.md`, `rules/*.md`,
  `.opencode/context/`) uses `#`/`##` headings, tables, and backticked paths.

## Spacing and rhythm

- **TUI:** flex columns with `gap={0}` and `padding={1}` cell units; nothing
  larger exists (`plugins/hubs/tui.tsx:244,474`;
  `plugins/design-system/tui.tsx:126`).
- **Dividers:** a 32-character `─` rule separates sidebar status lines from
  the menu list (`plugins/hubs/tui.tsx:476,479`).
- **Indent:** expanded subcommands are 4-space indented under their hub row
  (`plugins/hubs/tui.tsx:505`); dialog bodies get one cell of padding inside
  an `xlarge`, centred dialog (`plugins/hubs/tui.tsx:243-249`).
- **Layout:** tabs horizontal with numeric indicators, sidebar `auto`,
  scrollbar on (`cli.json` `tabs`/`session` blocks). **Absent:** breakpoints
  — the terminal resizes continuously and OpenTUI flex handles it.

## Component patterns

- **Hubs sidebar** (`plugins/hubs/tui.tsx:472-514`): status lines (tokens,
  memory, graph, refreshed every 3s at `:461`) in muted text, a divider, a
  `Hubs · N menus · /hubs` header in text colour, then one row per menu —
  `▸ /name (count)` in primary, `▾` when expanded, subcommands muted beneath.
  Left-click toggles, right-click opens the picker dialog.
- **Definition popup** (`plugins/hubs/tui.tsx:239-250`): full-width scrollbox,
  single muted text block, `padding={1}`.
- **Picker** (`plugins/hubs/tui.tsx:259-288`): host `ui.dialog.select` with
  filter input, title/description/category per option, and side actions
  (`ctrl+l` index, `ctrl+s` full definition).
- **Prose components:** the table is the workhorse — nearly every `AGENTS.md`
  and rule file leads with one (`AGENTS.md` Rules/Hub Commands tables);
  lists are capped and numbered where order matters
  (`rules/output-compression.md`, `rules/adhd-mode.md`).

## Motion and sound

- Animations on (`cli.json:155` `"animations": true`), scroll acceleration on
  (`cli.json` `scroll` block), highlights off (`cli.json:179`).
- Attention: sound on at volume 0.6, notifications off (`cli.json`
  `attention` block). **Inferred:** feedback is auditory and brief; nothing
  animates for decoration beyond host transitions.
- Diff view: word wrap, `view: "auto"` (`cli.json` `diffs` block).

## Constraints

- **Keyboard-first.** Leader is `ctrl+x` with a 2000 ms timeout
  (`cli.json` `keybinds.leader`, `leader.timeout`); most of `cli.json` is
  keybindings. Mouse is a shortcut (sidebar rows), never the only path.
- **Host-owned rendering.** Plugins may not set fonts, sizes, or shadows —
  **absent:** no shadow/elevation values exist; depth is conveyed by dialog
  modality and dividers only.
- **No pinned palette or model.** Theme name is `system`; no model key
  appears in config or agent frontmatter (enforced by
  `tests/global/schema.test.ts`, `tests/global/agent-format.test.ts`).
- **Terminal width is the breakpoint.** Content must survive narrow widths:
  status lines are single lines, menus collapse (`prefs.collapsed`,
  `plugins/hubs/tui.tsx:473`), and prose tables are the densest structure.

## Sources

| Source | What it contributed |
| --- | --- |
| `cli.json:3-5,155,179` + `keybinds`/`session`/`tabs`/`diffs`/`attention` blocks | theme, motion, layout, session rendering |
| `plugins/hubs/tui.tsx:34-38,239-250,259-288,461,472-514` | sidebar, popup, picker patterns; colour fallbacks |
| `plugins/design-system/tui.tsx:35,126-127` | muted text token, `padding={1}` dialog body |
| `rules/writing-style.md`, `rules/output-compression.md`, `rules/adhd-mode.md` | prose hierarchy and density |
| `AGENTS.md`, `README.md:1-11` | surface, mode, product scope |
| (searched, absent) | no CSS/SCSS/Tailwind/tokens in project code; font stack; shadows; breakpoints |

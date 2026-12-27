# The `todo/` Folder

The project's human-owned todo list. Each item is a markdown file with YAML
frontmatter, read mechanically by the `/todo` menu — no model call is ever made
to list or open an item. Adapted from
[agent-style's `todo/` drop box](https://github.com/yzhao062/agent-style/tree/main/todo),
with one change: these items are committed and durable, not a transient,
gitignored drop box.

## How It Works

1. The `/todo` menu lists every `.md` file in this folder (except `README.md`
   and `TEMPLATE.md`).
2. Each item shows its `title`; if `title` is absent it shows `description`,
   and failing that the first line of the body.
3. Pressing Enter sends the item's body to the agent. Archiving moves the file
   into `archive/`. Deleting removes it.
4. You can also drop a markdown file in here by hand, or reference one in a
   prompt as `@todo/whatever.md`.

## Metadata Fields

| Field | Required | Meaning |
| --- | --- | --- |
| `title` | recommended | Short label shown in the menu |
| `description` | optional | Longer label, used only when `title` is absent |
| `status` | optional | `open` (default) or `done` |
| `created` | optional | ISO date the item was raised |
| `id` | optional | Stable id; the filename slug is used when absent |

The body (everything after the closing `---`) is the full task content and is
what the `/todo` menu hands to the agent. Copy `TEMPLATE.md` to start a new
item.

import * as fs from 'node:fs'
import * as path from 'node:path'

/**
 * todo-store.ts — the durable, per-project todo store behind the `/todo` menu.
 *
 * ── Why this is separate from the agent's todos ─────────────────────────────
 *
 * The `taskTodos` tool keeps the **agent's** in-session task list at
 * `.opencode/state/todos.json` (gitignored, ephemeral). This store is the
 * **human's** list: it lives at `.opencode/todo/` and is committed, because its
 * whole purpose is to outlive the chat history the agent keeps losing itself in.
 * The two never touch.
 *
 * ── Layout (`<project>/.opencode/todo/`) ────────────────────────────────────
 *
 *   README.md        the convention + the YAML metadata fields (tracked)
 *   TEMPLATE.md      a copy-me starting point for a new item (tracked)
 *   <slug>.md        one open todo: YAML frontmatter + a markdown body
 *   archive/<slug>.md  completed items, moved here on archive
 *
 * Adapted from the agent-style `todo/` drop box
 * (https://github.com/yzhao062/agent-style/tree/main/todo): same idea of a
 * folder of markdown files an agent reads mechanically, but the items here are
 * committed and durable rather than a transient, gitignored drop box, and the
 * `/todo` menu both reads and writes them.
 *
 * ── Why markdown + YAML frontmatter ─────────────────────────────────────────
 *
 * Each item is a file the human can read, edit, drop in by hand, or reference
 * as `@todo/whatever.md` in a prompt. The menu reads them MECHANICALLY: parse
 * the frontmatter, show `title` (or `description` when `title` is absent, or the
 * first body line as a last resort). No model call is ever made to use the list.
 *
 * Pure fs + string work, no TUI imports, so it is unit-testable.
 */

export interface TodoItem {
  id: string
  title?: string
  description?: string
  /** The full task content — the markdown body. Sent to the agent on Enter. */
  body: string
  /** Display label: title ?? description ?? first body line. */
  text: string
  status: 'open'
  createdAt: string
  /** Absolute path to the backing `.md` file. */
  file: string
}

export interface ArchiveEntry {
  id: string
  title?: string
  description?: string
  body: string
  text: string
  createdAt: string
  completedAt: string
  file: string
}

export interface TodoStore {
  version: number
  items: TodoItem[]
}

const STORE_VERSION = 1
const RESERVED = new Set(['readme.md', 'template.md'])

export function todoDir(directory: string): string {
  return path.join(directory, '.opencode', 'todo')
}

export function archiveDir(directory: string): string {
  return path.join(todoDir(directory), 'archive')
}

export function readmeFile(directory: string): string {
  return path.join(todoDir(directory), 'README.md')
}

export function templateFile(directory: string): string {
  return path.join(todoDir(directory), 'TEMPLATE.md')
}

export function newId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`
}

// Strictly increasing ISO timestamp per process. Two items added in the same
// millisecond still get distinct `created` values, so sorting the list by
// `created` preserves the order they were raised in.
let lastStamp = 0
function monotonicNow(): string {
  let now = Date.now()
  if (now <= lastStamp) now = lastStamp + 1
  lastStamp = now
  return new Date(now).toISOString()
}

// ── Frontmatter (mechanical, no YAML dependency) ──────────────────────────────
// Values are serialized with JSON.stringify, which emits valid double-quoted
// YAML scalars; parsing JSON-parses a quoted value and otherwise takes the plain
// trimmed scalar. The task body lives after the closing `---`, so multi-line
// content never touches the frontmatter.

function parseFrontmatter(raw: string): { meta: Record<string, string>; body: string } {
  const m = raw.match(/^\uFEFF?---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/)
  if (!m) return { meta: {}, body: raw.trim() }
  const meta: Record<string, string> = {}
  for (const line of m[1].split(/\r?\n/)) {
    const idx = line.indexOf(':')
    if (idx === -1) continue
    const key = line.slice(0, idx).trim()
    if (!key) continue
    let value = line.slice(idx + 1).trim()
    if (value.startsWith('"')) {
      try { value = JSON.parse(value) } catch { /* keep the raw scalar */ }
    }
    meta[key] = value
  }
  return { meta, body: (m[2] ?? '').trim() }
}

function serializeTodo(meta: Record<string, string>, body: string): string {
  const lines = Object.entries(meta)
    .filter(([, v]) => v !== undefined && v !== null && String(v) !== '')
    .map(([k, v]) => `${k}: ${JSON.stringify(String(v))}`)
  return `---\n${lines.join('\n')}\n---\n\n${body.trim()}\n`
}

function firstLine(s: string): string {
  return (s.split(/\r?\n/).find((l) => l.trim()) ?? '').trim()
}

function displayText(meta: Record<string, string>, body: string): string {
  return (meta.title?.trim() || '') || (meta.description?.trim() || '') || firstLine(body) || '(untitled)'
}

function titleFrom(text: string): string {
  const first = firstLine(text)
  return first.length <= 80 ? first : `${first.slice(0, 79)}…`
}

function slugify(text: string, id: string): string {
  const base = String(text)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60) || 'todo'
  return `${base}-${id}.md`
}

function fileToItem(file: string): TodoItem | null {
  let raw: string
  try { raw = fs.readFileSync(file, 'utf-8') } catch { return null }
  const { meta, body } = parseFrontmatter(raw)
  const text = displayText(meta, body)
  return {
    id: meta.id?.trim() || path.basename(file, '.md'),
    title: meta.title?.trim() || undefined,
    description: meta.description?.trim() || undefined,
    body: body || text,
    text,
    status: 'open',
    createdAt: meta.created?.trim() || meta.createdAt?.trim() || '',
    file,
  }
}

// ── Scaffolding + legacy migration ────────────────────────────────────────────

export function ensureScaffold(directory: string): void {
  try {
    const dir = todoDir(directory)
    fs.mkdirSync(dir, { recursive: true })
    if (!fs.existsSync(readmeFile(directory))) fs.writeFileSync(readmeFile(directory), README_BODY)
    if (!fs.existsSync(templateFile(directory))) fs.writeFileSync(templateFile(directory), TEMPLATE_BODY)
  } catch { /* best-effort — never block the menu */ }
}

/** One-shot, idempotent conversion of the old JSON store to markdown files. */
function migrateLegacy(directory: string): void {
  try {
    const dir = todoDir(directory)
    const legacy = path.join(dir, 'todos.json')
    if (fs.existsSync(legacy) && !fs.existsSync(`${legacy}.bak`)) {
      const raw = JSON.parse(fs.readFileSync(legacy, 'utf-8'))
      const items = Array.isArray(raw?.items) ? raw.items : []
      fs.mkdirSync(dir, { recursive: true })
      for (const it of items) {
        const text = String(it?.text ?? '').trim()
        if (!text) continue
        const id = String(it?.id ?? newId())
        const createdAt = String(it?.createdAt ?? new Date().toISOString())
        const file = path.join(dir, slugify(titleFrom(text), id))
        if (fs.existsSync(file)) continue
        fs.writeFileSync(file, serializeTodo({ title: titleFrom(text), status: 'open', created: createdAt, id }, text))
      }
      fs.renameSync(legacy, `${legacy}.bak`)
    }
    const legacyArchive = path.join(dir, 'archive.jsonl')
    if (fs.existsSync(legacyArchive) && !fs.existsSync(`${legacyArchive}.bak`)) {
      const adir = archiveDir(directory)
      fs.mkdirSync(adir, { recursive: true })
      for (const line of fs.readFileSync(legacyArchive, 'utf-8').split('\n')) {
        if (!line.trim()) continue
        let e: any
        try { e = JSON.parse(line) } catch { continue }
        const text = String(e?.text ?? '').trim()
        if (!text) continue
        const id = String(e?.id ?? newId())
        const file = path.join(adir, slugify(titleFrom(text), id))
        if (fs.existsSync(file)) continue
        fs.writeFileSync(
          file,
          serializeTodo(
            { title: titleFrom(text), status: 'done', created: String(e?.createdAt ?? ''), completed: String(e?.completedAt ?? ''), id },
            text,
          ),
        )
      }
      fs.renameSync(legacyArchive, `${legacyArchive}.bak`)
    }
  } catch { /* best-effort — a failed migration must not block the menu */ }
}

// ── Public store operations ───────────────────────────────────────────────────

export function readTodos(directory: string): TodoStore {
  ensureScaffold(directory)
  migrateLegacy(directory)
  const dir = todoDir(directory)
  let names: string[] = []
  try { names = fs.readdirSync(dir) } catch { return { version: STORE_VERSION, items: [] } }
  const items: TodoItem[] = []
  for (const name of names) {
    if (!name.toLowerCase().endsWith('.md') || RESERVED.has(name.toLowerCase())) continue
    const full = path.join(dir, name)
    try { if (!fs.statSync(full).isFile()) continue } catch { continue }
    const item = fileToItem(full)
    if (item) items.push(item)
  }
  items.sort((a, b) => (a.createdAt || '').localeCompare(b.createdAt || '') || a.id.localeCompare(b.id))
  return { version: STORE_VERSION, items }
}

function findById(directory: string, id: string): TodoItem | undefined {
  return readTodos(directory).items.find((i) => i.id === id)
}

export function addTodo(directory: string, text: string): TodoItem | null {
  const trimmed = String(text ?? '').trim()
  if (!trimmed) return null
  ensureScaffold(directory)
  const id = newId()
  const title = titleFrom(trimmed)
  const createdAt = monotonicNow()
  const meta = { title, status: 'open', created: createdAt, id }
  const file = path.join(todoDir(directory), slugify(title, id))
  // Temp-then-rename: a torn write would drop the item.
  const tmp = `${file}.${process.pid}.tmp`
  fs.writeFileSync(tmp, serializeTodo(meta, trimmed))
  fs.renameSync(tmp, file)
  return { id, title, description: undefined, body: trimmed, text: displayText(meta, trimmed), status: 'open', createdAt, file }
}

export function deleteTodo(directory: string, id: string): boolean {
  const item = findById(directory, id)
  if (!item) return false
  try { fs.rmSync(item.file, { force: true }) } catch { return false }
  return true
}

/**
 * Move an item to the archive directory.
 *
 * Write the archive copy FIRST, remove the open file second. If the archive
 * write throws, the open item is untouched, so the caller can report the
 * failure and nothing is lost. The reverse order could delete an item that
 * never reached the archive.
 */
export function completeTodo(directory: string, id: string): ArchiveEntry | null {
  const item = findById(directory, id)
  if (!item) return null
  const completedAt = new Date().toISOString()
  const adir = archiveDir(directory)
  fs.mkdirSync(adir, { recursive: true })
  const label = item.title || item.text
  const meta = { title: label, status: 'done', created: item.createdAt, completed: completedAt, id: item.id }
  const archivePath = path.join(adir, slugify(label, item.id))
  fs.writeFileSync(archivePath, serializeTodo(meta, item.body))
  fs.rmSync(item.file, { force: true })
  return {
    id: item.id,
    title: item.title,
    description: item.description,
    body: item.body,
    text: item.text,
    createdAt: item.createdAt,
    completedAt,
    file: archivePath,
  }
}

export function readArchive(directory: string): ArchiveEntry[] {
  const adir = archiveDir(directory)
  let names: string[] = []
  try { names = fs.readdirSync(adir) } catch { return [] }
  const out: ArchiveEntry[] = []
  for (const name of names) {
    if (!name.toLowerCase().endsWith('.md')) continue
    const full = path.join(adir, name)
    let raw: string
    try { raw = fs.readFileSync(full, 'utf-8') } catch { continue }
    const { meta, body } = parseFrontmatter(raw)
    out.push({
      id: meta.id?.trim() || path.basename(name, '.md'),
      title: meta.title?.trim() || undefined,
      description: meta.description?.trim() || undefined,
      body: body || displayText(meta, body),
      text: displayText(meta, body),
      createdAt: meta.created?.trim() || '',
      completedAt: meta.completed?.trim() || meta.completedAt?.trim() || '',
      file: full,
    })
  }
  out.sort((a, b) => (a.completedAt || '').localeCompare(b.completedAt || ''))
  return out
}

/** Markdown checklist of the open items — re-ingestible by the agent as a plan. */
export function renderOpen(items: TodoItem[]): string {
  return items.map((i) => `- [ ] ${i.text}`).join('\n')
}

export function renderItem(item: TodoItem): string {
  return `- [ ] ${item.text}`
}

// ── Tracked scaffold files ────────────────────────────────────────────────────

const README_BODY = `# The \`todo/\` Folder

The project's human-owned todo list. Each item is a markdown file with YAML
frontmatter, read mechanically by the \`/todo\` menu — no model call is ever made
to list or open an item. Adapted from
[agent-style's \`todo/\` drop box](https://github.com/yzhao062/agent-style/tree/main/todo),
with one change: these items are committed and durable, not a transient,
gitignored drop box.

## How It Works

1. The \`/todo\` menu lists every \`.md\` file in this folder (except \`README.md\`
   and \`TEMPLATE.md\`).
2. Each item shows its \`title\`; if \`title\` is absent it shows \`description\`,
   and failing that the first line of the body.
3. Pressing Enter sends the item's body to the agent. Archiving moves the file
   into \`archive/\`. Deleting removes it.
4. You can also drop a markdown file in here by hand, or reference one in a
   prompt as \`@todo/whatever.md\`.

## Metadata Fields

| Field | Required | Meaning |
| --- | --- | --- |
| \`title\` | recommended | Short label shown in the menu |
| \`description\` | optional | Longer label, used only when \`title\` is absent |
| \`status\` | optional | \`open\` (default) or \`done\` |
| \`created\` | optional | ISO date the item was raised |
| \`id\` | optional | Stable id; the filename slug is used when absent |

The body (everything after the closing \`---\`) is the full task content and is
what the \`/todo\` menu hands to the agent. Copy \`TEMPLATE.md\` to start a new
item.
`

const TEMPLATE_BODY = `---
title: Short summary shown in the /todo menu
description: Optional longer label, used only when title is absent
status: open
created: 2026-01-01
---

Write the full task here in the body. The /todo menu sends this whole body to
the agent when you press Enter, so include whatever context the work needs.
`

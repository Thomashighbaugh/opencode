import { describe, it, expect, beforeEach, afterEach } from "vitest"
import * as fs from "node:fs"
import * as os from "node:os"
import * as path from "node:path"
import {
  addTodo,
  completeTodo,
  deleteTodo,
  readArchive,
  readmeFile,
  readTodos,
  renderItem,
  renderOpen,
  templateFile,
  todoDir,
} from "../../plugins/todo/todo-store"

/**
 * The `/todo` store is pure fs + strings, so it is tested directly — the TUI
 * menu that drives it is not exercised here, only the durable behaviour the
 * human relies on: save, complete (archive), delete, read back, and the
 * mechanical read of markdown-with-YAML item files.
 */

let dir: string

beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "todo-store-"))
})

afterEach(() => {
  fs.rmSync(dir, { recursive: true, force: true })
})

describe("todo store", () => {
  it("reads an absent store as empty", () => {
    expect(readTodos(dir)).toEqual({ version: 1, items: [] })
    expect(readArchive(dir)).toEqual([])
  })

  it("seeds README.md and TEMPLATE.md, excluded from the item list", () => {
    readTodos(dir)
    expect(fs.existsSync(readmeFile(dir))).toBe(true)
    expect(fs.existsSync(templateFile(dir))).toBe(true)
    expect(readTodos(dir).items).toHaveLength(0)
  })

  it("saves an item as a markdown file and reads it back", () => {
    const item = addTodo(dir, "  ship the todo plugin  ")
    expect(item).not.toBeNull()
    expect(item!.text).toBe("ship the todo plugin")
    expect(item!.file.endsWith(".md")).toBe(true)
    expect(fs.existsSync(item!.file)).toBe(true)

    const store = readTodos(dir)
    expect(store.items).toHaveLength(1)
    expect(store.items[0].text).toBe("ship the todo plugin")
    expect(store.items[0].id).toBe(item!.id)
  })

  it("refuses an empty or whitespace-only item", () => {
    expect(addTodo(dir, "")).toBeNull()
    expect(addTodo(dir, "    ")).toBeNull()
    expect(readTodos(dir).items).toHaveLength(0)
  })

  it("assigns distinct ids", () => {
    const ids = new Set([addTodo(dir, "a")!.id, addTodo(dir, "b")!.id, addTodo(dir, "c")!.id])
    expect(ids.size).toBe(3)
  })

  it("completes an item: removes it from the active list, writes it into the archive", () => {
    const a = addTodo(dir, "first")!
    addTodo(dir, "second")

    const entry = completeTodo(dir, a.id)
    expect(entry).not.toBeNull()
    expect(entry!.text).toBe("first")
    expect(entry!.completedAt).toBeTruthy()
    expect(fs.existsSync(a.file)).toBe(false)

    expect(readTodos(dir).items.map((i) => i.text)).toEqual(["second"])
    const archive = readArchive(dir)
    expect(archive).toHaveLength(1)
    expect(archive[0].text).toBe("first")
  })

  it("completing a missing id is a no-op returning null", () => {
    expect(completeTodo(dir, "nope")).toBeNull()
  })

  it("deletes an item, and reports a miss", () => {
    const item = addTodo(dir, "delete me")!
    expect(deleteTodo(dir, item.id)).toBe(true)
    expect(readTodos(dir).items).toHaveLength(0)
    expect(deleteTodo(dir, item.id)).toBe(false)
  })

  it("reads a hand-dropped markdown item with title, then description, then first-line fallback", () => {
    const d = todoDir(dir)
    fs.mkdirSync(d, { recursive: true })
    fs.writeFileSync(path.join(d, "a.md"), "---\ntitle: Has Title\n---\nbody text\n")
    fs.writeFileSync(path.join(d, "b.md"), "---\ndescription: Only Description\n---\nbody text\n")
    fs.writeFileSync(path.join(d, "c.md"), "---\nstatus: open\n---\nFirst body line\nsecond line\n")
    const texts = readTodos(dir).items.map((i) => i.text).sort()
    expect(texts).toContain("Has Title")
    expect(texts).toContain("Only Description")
    expect(texts).toContain("First body line")
  })

  it("migrates a legacy todos.json / archive.jsonl on first read", () => {
    const d = todoDir(dir)
    fs.mkdirSync(d, { recursive: true })
    fs.writeFileSync(
      path.join(d, "todos.json"),
      JSON.stringify({
        version: 1,
        items: [
          { id: "abc-123", text: "legacy one", createdAt: "2026-01-01T00:00:00.000Z" },
          { id: "def-456", text: "legacy two", createdAt: "2026-01-02T00:00:00.000Z" },
        ],
      }),
    )
    fs.writeFileSync(
      path.join(d, "archive.jsonl"),
      JSON.stringify({ id: "old-9", text: "done long ago", createdAt: "2025-12-01T00:00:00.000Z", completedAt: "2025-12-02T00:00:00.000Z" }) + "\n",
    )

    const store = readTodos(dir)
    expect(store.items.map((i) => i.text)).toEqual(["legacy one", "legacy two"])
    expect(store.items.map((i) => i.id)).toEqual(["abc-123", "def-456"])
    expect(readArchive(dir).map((e) => e.text)).toEqual(["done long ago"])

    // Legacy files are moved aside so the migration never re-runs.
    expect(fs.existsSync(path.join(d, "todos.json"))).toBe(false)
    expect(fs.existsSync(path.join(d, "todos.json.bak"))).toBe(true)
    expect(fs.existsSync(path.join(d, "archive.jsonl"))).toBe(false)
    expect(fs.existsSync(path.join(d, "archive.jsonl.bak"))).toBe(true)
  })

  it("writes the item atomically (no leftover temp file)", () => {
    addTodo(dir, "atomic")
    const stray = fs.readdirSync(todoDir(dir)).filter((f) => f.endsWith(".tmp"))
    expect(stray).toEqual([])
  })

  it("renders the open list and a single item as an ingestible checklist", () => {
    const a = addTodo(dir, "alpha")!
    addTodo(dir, "beta")
    expect(renderOpen(readTodos(dir).items)).toBe("- [ ] alpha\n- [ ] beta")
    expect(renderItem(a)).toBe("- [ ] alpha")
  })
})

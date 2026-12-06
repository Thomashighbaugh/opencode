// agents.ts: the agents only the hubs plugin uses, registered through ctx.agent.transform.
//
// V2 creates an agent when editor.update(id, fn) is called with an unknown id
// (https://opencode.ai/docs/build/plugins/server). The plugin therefore keeps one
// copy of each agent under data/agents/ and registers it at setup. Nothing is
// written into the host agents/ directory.
//
// Agents shared with other consumers (global skills, rules) live in the global
// agents/ directory, where the host discovers them natively.

import fs from "node:fs"
import os from "node:os"
import path from "node:path"

export interface VendoredAgent {
  id: string
  path: string
  content: string
}

export interface AgentPermission {
  action: string
  resource: string
  effect: "allow" | "deny" | "ask"
}

export interface AgentSpec {
  id: string
  description: string
  mode: "primary" | "subagent"
  hidden: boolean
  system: string
  permissions: AgentPermission[]
}

const WILDCARD = String.fromCharCode(42)
const EFFECTS = new Set(["allow", "deny", "ask"])

// V1 tool names to V2 permission actions (https://opencode.ai/docs/migrate-v1):
// bash is shell, task is subagent, write and patch are edit.
const ACTIONS: Record<string, string> = {
  edit: "edit",
  read: "read",
  bash: "shell",
  write: "edit",
  patch: "edit",
  task: "subagent",
  web_search: "websearch",
  web_fetch: "webfetch",
}

export function agentsRoot(): string {
  return path.join(__dirname, "..", "data", "agents")
}

export function configAgentsDir(): string {
  const config = process.env.OPENCODE_CONFIG_DIR ?? path.join(os.homedir(), ".config", "opencode")
  return path.join(config, "agents")
}

function readAgentDir(root: string): VendoredAgent[] {
  if (!fs.existsSync(root)) return []
  return fs
    .readdirSync(root)
    .filter((file) => file.endsWith(".md"))
    .sort()
    .map((file) => {
      const full = path.join(root, file)
      return { id: file.slice(0, -3), path: full, content: fs.readFileSync(full, "utf-8") }
    })
}

/** Agents owned by this plugin (data/agents). */
export function loadVendoredAgents(): VendoredAgent[] {
  return readAgentDir(agentsRoot())
}

/** Agents in the host agents/ directory. Read only, for the dispatcher roster. */
export function loadGlobalAgents(): VendoredAgent[] {
  return readAgentDir(configAgentsDir())
}

function splitFrontmatter(content: string): { head: string; body: string } {
  const text = content.replace(/\r\n/g, "\n")
  if (!text.startsWith("---\n")) return { head: "", body: text }
  const end = text.indexOf("\n---", 4)
  if (end < 0) return { head: "", body: text }
  const after = text.indexOf("\n", end + 1)
  return { head: text.slice(4, end), body: after < 0 ? "" : text.slice(after + 1) }
}

function unquote(value: string): string {
  if (value.length >= 2) {
    const first = value[0]
    if ((first === '"' || first === "'") && value[value.length - 1] === first) return value.slice(1, -1)
  }
  return value
}

type Block = Record<string, string>

function parseHead(head: string): { scalars: Record<string, string>; blocks: Record<string, Block> } {
  const scalars: Record<string, string> = {}
  const blocks: Record<string, Block> = {}
  let current: string | null = null
  for (const raw of head.split("\n")) {
    const line = raw.trim()
    if (!line || line.startsWith("#")) continue
    const idx = raw.indexOf(":")
    if (idx < 0) continue
    const key = raw.slice(0, idx).trim()
    const value = unquote(raw.slice(idx + 1).trim())
    if (/^\s/.test(raw) && current) {
      blocks[current]![key] = value
      continue
    }
    if (value === "") {
      current = key
      blocks[key] = {}
      continue
    }
    current = null
    scalars[key] = value
  }
  return { scalars, blocks }
}

function actionName(name: string): string {
  const trimmed = name.trim()
  return ACTIONS[trimmed.toLowerCase()] ?? trimmed
}

// Frontmatter carries permissions four ways. The native V2 form is a
// `permissions:` array (flow maps `- { action, resource, effect }` or block
// entries `- action:` / `resource:` / `effect:`); the legacy V1 forms are a
// permission map, a tools map of booleans, and a comma list of
// disallowedTools. All become one ordered V2 array, later sources winning
// per action+resource.
function nativePermissions(head: string): AgentPermission[] {
  const rules: AgentPermission[] = []
  const push = (action: string, resource: string, effect: string) => {
    if (!action || !EFFECTS.has(effect)) return
    const rule = { action: actionName(unquote(action.trim())), resource: unquote(resource.trim()), effect: effect as AgentPermission["effect"] }
    const i = rules.findIndex((r) => r.action === rule.action && r.resource === rule.resource)
    if (i >= 0) rules[i] = rule
    else rules.push(rule)
  }
  for (const m of head.matchAll(/-\s*\{\s*action:\s*([^,}]+?)\s*,\s*resource:\s*("(?:[^"\\]|\\.)*"|[^,}]+?)\s*,\s*effect:\s*([a-z]+)\s*\}/g)) {
    push(m[1]!, m[2]!, m[3]!)
  }
  if (rules.length) return rules
  let inBlock = false
  let cur: Partial<AgentPermission> = {}
  const flush = () => {
    if (cur.action && cur.resource && cur.effect) push(cur.action, cur.resource, cur.effect)
    cur = {}
  }
  for (const raw of head.split("\n")) {
    if (/^permissions:\s*$/.test(raw)) { inBlock = true; continue }
    if (!inBlock) continue
    if (/^\S/.test(raw)) { inBlock = false; flush(); continue }
    const entry = raw.match(/^\s*-\s*action:\s*(\S+)\s*$/)
    if (entry) { flush(); cur.action = entry[1]; continue }
    const field = raw.match(/^\s+(resource|effect):\s*(.+?)\s*$/)
    if (field) (cur as any)[field[1]] = field[2]
  }
  flush()
  return rules
}

function toPermissions(head: string, scalars: Record<string, string>, blocks: Record<string, Block>): AgentPermission[] {
  const byKey = new Map<string, AgentPermission["effect"]>()
  for (const [name, value] of Object.entries(blocks.tools ?? {})) {
    if (value === "false") byKey.set(actionName(name), "deny")
  }
  for (const name of (scalars.disallowedTools ?? "").split(",")) {
    if (name.trim()) byKey.set(actionName(name), "deny")
  }
  for (const [name, value] of Object.entries(blocks.permission ?? {})) {
    if (EFFECTS.has(value)) byKey.set(actionName(name), value as AgentPermission["effect"])
  }
  const rules: AgentPermission[] = [...byKey].map(([action, effect]) => ({ action, resource: WILDCARD, effect }))
  for (const rule of nativePermissions(head)) {
    const i = rules.findIndex((r) => r.action === rule.action && r.resource === rule.resource)
    if (i >= 0) rules[i] = rule
    else rules.push(rule)
  }
  return rules
}

/**
 * Turn an agent markdown file into V2 Agent.Info fields. The body is the system
 * prompt. `hubs` is the only primary agent; every other bundled agent is a subagent.
 */
export function parseAgent(id: string, content: string): AgentSpec {
  const { head, body } = splitFrontmatter(content)
  const { scalars, blocks } = parseHead(head)
  return {
    id,
    description: scalars.description ?? "",
    mode: id === "hubs" ? "primary" : "subagent",
    hidden: scalars.hidden === "true",
    system: body.trim(),
    permissions: toPermissions(head, scalars, blocks),
  }
}

/** Register agents on an AgentEditor (ctx.agent.transform). Returns the ids registered. */
export function registerAgents(editor: any, agents: VendoredAgent[] = loadVendoredAgents()): string[] {
  const ids: string[] = []
  for (const agent of agents) {
    const spec = parseAgent(agent.id, agent.content)
    editor.update(spec.id, (target: any) => {
      target.description = spec.description
      target.mode = spec.mode
      target.hidden = spec.hidden
      target.system = spec.system
      target.permissions = spec.permissions
    })
    ids.push(spec.id)
  }
  return ids
}

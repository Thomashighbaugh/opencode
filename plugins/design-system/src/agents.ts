// Agents owned by design-system (designer, frontend-design). Nothing else uses them,
// so the plugin keeps the only copy under agents/ and registers it at setup through
// ctx.agent.transform. editor.update creates an agent when the id is new
// (https://opencode.ai/docs/build/plugins/server). Nothing is written to the host.
import fs from "node:fs"
import path from "node:path"

export interface DesignAgent {
  id: string
  description: string
  hidden: boolean
  system: string
}

export function agentsRoot(): string {
  return path.join(__dirname, "..", "agents")
}

export function parseAgent(id: string, content: string): DesignAgent {
  const text = content.replace(/\r\n/g, "\n")
  let head = ""
  let body = text
  if (text.startsWith("---\n")) {
    const end = text.indexOf("\n---", 4)
    if (end >= 0) {
      head = text.slice(4, end)
      const after = text.indexOf("\n", end + 1)
      body = after < 0 ? "" : text.slice(after + 1)
    }
  }
  const field = (name: string): string => {
    for (const line of head.split("\n")) {
      if (line.startsWith(name + ":")) return line.slice(name.length + 1).trim().replace(/^["']|["']$/g, "")
    }
    return ""
  }
  return { id, description: field("description"), hidden: field("hidden") === "true", system: body.trim() }
}

export function loadAgents(): DesignAgent[] {
  const root = agentsRoot()
  if (!fs.existsSync(root)) return []
  return fs
    .readdirSync(root)
    .filter((file) => file.endsWith(".md"))
    .sort()
    .map((file) => parseAgent(file.slice(0, -3), fs.readFileSync(path.join(root, file), "utf-8")))
}

// Every bundled agent is a subagent. Only the hubs agent is primary.
export function registerAgents(editor: any, agents: DesignAgent[] = loadAgents()): string[] {
  for (const agent of agents) {
    editor.update(agent.id, (target: any) => {
      target.description = agent.description
      target.mode = "subagent"
      target.hidden = agent.hidden
      target.system = agent.system
    })
  }
  return agents.map((agent) => agent.id)
}

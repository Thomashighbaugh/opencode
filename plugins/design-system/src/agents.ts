// Agents owned by design-system (designer, frontend-design). Nothing else uses them,
// so they live here and are installed into the host agents/ directory on setup.
// The V2 agent editor has no add(), so a plugin can only ship these as files.
import fs from "node:fs"
import os from "node:os"
import path from "node:path"

export function agentsRoot(): string {
  return path.join(__dirname, "..", "agents")
}

export function configAgentsDir(): string {
  const config = process.env.OPENCODE_CONFIG_DIR ?? path.join(os.homedir(), ".config", "opencode")
  return path.join(config, "agents")
}

// Every bundled agent is a subagent. Only the hubs agent is primary.
export function normalizeAgent(content: string): string {
  if (!content.startsWith("---\n")) return content
  const end = content.indexOf("\n---", 4)
  if (end < 0) return content
  const lines = content
    .slice(4, end)
    .split("\n")
    .filter((line) => !line.startsWith("mode:"))
  lines.push("mode: subagent")
  return `---\n${lines.join("\n")}\n---${content.slice(end + 4)}`
}

export function installAgents(destination = configAgentsDir()): { written: string[]; unchanged: string[] } {
  const written: string[] = []
  const unchanged: string[] = []
  const root = agentsRoot()
  try {
    if (!fs.existsSync(root)) return { written, unchanged }
    fs.mkdirSync(destination, { recursive: true })
    for (const file of fs.readdirSync(root).filter((f) => f.endsWith(".md")).sort()) {
      const id = file.slice(0, -3)
      const target = path.join(destination, file)
      const content = normalizeAgent(fs.readFileSync(path.join(root, file), "utf-8"))
      if (fs.existsSync(target) && fs.readFileSync(target, "utf-8") === content) {
        unchanged.push(id)
        continue
      }
      fs.writeFileSync(target, content)
      written.push(id)
    }
  } catch {
    // A read-only config must not take the plugin down.
  }
  return { written, unchanged }
}

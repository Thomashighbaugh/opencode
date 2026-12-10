import { z } from "zod/v4"
import * as fs from "fs"
import * as path from "path"
import { homedir } from "os"
import { withToolCache, invalidateToolCache } from "./cache-utils"
import { isSafeSegment, isInsideRoot } from "./paths"
import type { ToolDefinition } from "./types"

const USER_CONFIG_DIR = process.env.OPENCODE_CONFIG_DIR || path.join(homedir(), '.config', 'opencode')

interface AgentContext {
  projectRoot: string
  stateDir: string
  plansDir: string
  logsDir: string
  artifactsDir: string
  projectMemory: Record<string, unknown> | null
  notepad: string | null
  activeModes: string[]
  userConfigDir: string
}

function getContextPaths(projectRoot: string): { stateDir: string; plansDir: string; logsDir: string; artifactsDir: string } {
  const stateDir = path.join(projectRoot, '.opencode', 'state')
  return {
    stateDir,
    plansDir: path.join(stateDir, 'plans'),
    logsDir: path.join(stateDir, 'logs'),
    artifactsDir: path.join(stateDir, 'artifacts')
  }
}

function readProjectMemory(stateDir: string): Record<string, unknown> | null {
  const memoryPath = path.join(stateDir, 'project-memory.json')
  if (!fs.existsSync(memoryPath)) return null
  try {
    return JSON.parse(fs.readFileSync(memoryPath, 'utf-8'))
  } catch {
    return null
  }
}

function readNotepad(stateDir: string): string | null {
  const notepadPath = path.join(stateDir, 'notepad.md')
  if (!fs.existsSync(notepadPath)) return null
  return fs.readFileSync(notepadPath, 'utf-8')
}

function getActiveModes(stateDir: string): string[] {
  if (!fs.existsSync(stateDir)) return []
  const activeModes: string[] = []
  const modeFiles = ['ralph-state.json', 'autopilot-state.json', 'ultrawork-state.json', 'team-state.json', 'ultraqa-state.json']
  for (const file of modeFiles) {
    const filePath = path.join(stateDir, file)
    if (fs.existsSync(filePath)) {
      try {
        const state = JSON.parse(fs.readFileSync(filePath, 'utf-8'))
        if (state.active) {
          activeModes.push(file.replace('-state.json', ''))
        }
      } catch {}
    }
  }
  return activeModes
}

const VALID_CTX_ACTIONS = ['get', 'update-memory', 'update-notepad', 'clear-mode', 'list-plans', 'get-state'] as const
const READ_ONLY_ACTIONS = new Set(['get', 'list-plans', 'get-state'])
const MUTATION_ACTIONS = new Set(['update-memory', 'update-notepad', 'clear-mode'])

function executeAgentContext(args: any, projectRoot: string, paths: ReturnType<typeof getContextPaths>): string {
  switch (args.action) {
    case 'get': {
      const ctx: AgentContext = {
        projectRoot,
        ...paths,
        projectMemory: readProjectMemory(paths.stateDir),
        notepad: readNotepad(paths.stateDir),
        activeModes: getActiveModes(paths.stateDir),
        userConfigDir: USER_CONFIG_DIR
      }
      return JSON.stringify(ctx)
    }
    
    case 'update-memory': {
      if (!args.data) return JSON.stringify({ error: 'No data provided for memory update' })
      fs.mkdirSync(paths.stateDir, { recursive: true })
      const memoryPath = path.join(paths.stateDir, 'project-memory.json')
      fs.writeFileSync(memoryPath, JSON.stringify(args.data, null, 2), 'utf-8')
      return JSON.stringify({ success: true, path: memoryPath })
    }
    
    case 'update-notepad': {
      if (typeof args.data !== 'string') return JSON.stringify({ error: 'Notepad content must be a string' })
      fs.mkdirSync(paths.stateDir, { recursive: true })
      const notepadPath = path.join(paths.stateDir, 'notepad.md')
      fs.writeFileSync(notepadPath, args.data, 'utf-8')
      return JSON.stringify({ success: true, path: notepadPath })
    }
    
    case 'clear-mode': {
      if (!args.mode) return JSON.stringify({ error: 'Mode name required for clear-mode' })
      // The mode name becomes a filename; a traversal here would unlink any
      // "<anything>-state.json" the process can reach.
      if (!isSafeSegment(args.mode)) return JSON.stringify({ error: `Invalid mode name: ${args.mode}` })
      const statePath = path.join(paths.stateDir, `${args.mode}-state.json`)
      if (!isInsideRoot(paths.stateDir, statePath)) {
        return JSON.stringify({ error: `Invalid mode name: ${args.mode}` })
      }
      if (fs.existsSync(statePath)) {
        fs.unlinkSync(statePath)
        return JSON.stringify({ success: true, cleared: args.mode })
      }
      return JSON.stringify({ error: `No state file for mode '${args.mode}'` })
    }
    
    case 'list-plans': {
      if (!fs.existsSync(paths.plansDir)) return JSON.stringify({ plans: [] })
      const plans = fs.readdirSync(paths.plansDir)
        .filter(f => f.endsWith('.md'))
        .map(f => ({
          name: f,
          path: path.join(paths.plansDir, f),
          modified: fs.statSync(path.join(paths.plansDir, f)).mtime
        }))
      return JSON.stringify({ plans })
    }
    
    case 'get-state': {
      if (!args.mode) return JSON.stringify({ error: 'Mode name required for get-state' })
      const statePath = path.join(paths.stateDir, `${args.mode}-state.json`)
      if (!fs.existsSync(statePath)) return JSON.stringify({ error: `No state for mode '${args.mode}'`, exists: false })
      try {
        return JSON.stringify({ 
          mode: args.mode, 
          state: JSON.parse(fs.readFileSync(statePath, 'utf-8')),
          path: statePath 
        })
      } catch {
        return JSON.stringify({ error: 'Failed to parse state file', path: statePath })
      }
    }
    
    default:
      return JSON.stringify({ error: `Unknown action: ${args.action}` })
  }
}

const input = z.object({
  action: z.string().describe(`Action to perform on the context. Valid: ${VALID_CTX_ACTIONS.join(", ")}`),
  data: z
    .any()
    .optional()
    .describe("Data for update operations (memory object, notepad content, or mode name for clear-mode)"),
  mode: z.string().optional().describe("Mode name for get-state or clear-mode actions"),
})

export default {
  name: "agentContext",
  description:
    "Get or update agent context including project memory, notepad, active modes, and Hubs state directories",
  input,
  async execute(args, context) {
    const projectRoot = context.directory || process.cwd()
    const paths = getContextPaths(projectRoot)

    if (READ_ONLY_ACTIONS.has(args.action)) {
      return { content: withToolCache("agentContext", args, () => executeAgentContext(args, projectRoot, paths), 300_000) }
    }

    if (MUTATION_ACTIONS.has(args.action)) {
      invalidateToolCache("agentContext")
    }

    return { content: executeAgentContext(args, projectRoot, paths) }
  },
} satisfies ToolDefinition<z.infer<typeof input>>
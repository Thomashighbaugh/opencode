import { z } from "zod/v4"
import * as fs from "fs"
import * as path from "path"
import { withToolCache, invalidateToolCache } from "./cache-utils"
import type { ToolDefinition } from "./types"

type TodoStatus = 'pending' | 'in_progress' | 'completed' | 'cancelled'
type TodoPriority = 'high' | 'medium' | 'low'

interface TodoItem {
  content: string
  status: 'pending' | 'in_progress' | 'completed' | 'cancelled'
  priority: 'high' | 'medium' | 'low'
}

function getTodoPath(projectRoot: string): string {
  return path.join(projectRoot, '.opencode', 'state', 'todos.json')
}

function readTodos(projectRoot: string): TodoItem[] {
  try {
    const todoPath = getTodoPath(projectRoot)
    if (!fs.existsSync(todoPath)) return []
    const data = JSON.parse(fs.readFileSync(todoPath, 'utf-8'))
    return data.todos || []
  } catch {
    return []
  }
}

function writeTodos(projectRoot: string, todos: TodoItem[]): void {
  const stateDir = path.join(projectRoot, '.opencode', 'state')
  fs.mkdirSync(stateDir, { recursive: true })
  fs.writeFileSync(getTodoPath(projectRoot), JSON.stringify({ todos }, null, 2))
}

const VALID_TODO_ACTIONS = ['create', 'add', 'update', 'get', 'clear', 'next', 'summary'] as const
const VALID_STATUSES = ['pending', 'in_progress', 'completed', 'cancelled'] as const
const VALID_PRIORITIES = ['high', 'medium', 'low'] as const
const READ_ONLY_ACTIONS = new Set(['get', 'next', 'summary'])
const MUTATION_ACTIONS = new Set(['create', 'add', 'update', 'clear'])

const input = z.object({
  action: z.string().describe(`Action to perform. Valid: ${VALID_TODO_ACTIONS.join(", ")}`),
  items: z.array(z.any()).optional().describe("Todo items for create/add actions"),
  content: z.string().optional().describe("Task content for single add/update"),
  status: z.string().optional().describe(`Status for update. Valid: ${VALID_STATUSES.join(", ")}`),
  priority: z.string().optional().describe(`Priority level. Valid: ${VALID_PRIORITIES.join(", ")}`),
  index: z.number().optional().describe("Index for update action"),
})

export default {
  name: "taskTodos",
  description: "Manage task todos: create list, add items, update status, get current, or clear all",
  input,
  async execute(args, context) {
    const projectRoot = context.directory || process.cwd()

    if (READ_ONLY_ACTIONS.has(args.action)) {
      return { content: withToolCache("taskTodos", args, () => executeTodos(args, projectRoot), 300_000) }
    }

    if (MUTATION_ACTIONS.has(args.action)) {
      invalidateToolCache("taskTodos")
    }

    return { content: executeTodos(args, projectRoot) }
  },
} satisfies ToolDefinition<z.infer<typeof input>>

function executeTodos(args: any, projectRoot: string): string {
    switch (args.action) {
      case 'create': {
        const todos: TodoItem[] = (args.items || []).map((item: any) => ({
          content: typeof item === 'string' ? item : item.content,
          status: item.status || 'pending',
          priority: item.priority || 'medium'
        }))
        writeTodos(projectRoot, todos)
        return JSON.stringify({ created: todos.length, todos })
      }
      
      case 'add': {
        const todos = readTodos(projectRoot)
        const raw: any[] = args.items?.length ? args.items : args.content ? [args.content] : []
        if (raw.length === 0) {
          return JSON.stringify({ error: 'content or items required for add' })
        }
        for (const item of raw) {
          todos.push({
            content: typeof item === 'string' ? item : item.content,
            status: (typeof item === 'string' ? args.status : item.status) || 'pending',
            priority: (typeof item === 'string' ? args.priority : item.priority) || 'medium'
          })
        }
        writeTodos(projectRoot, todos)
        return JSON.stringify({ added: raw.length, total: todos.length })
      }
      
      case 'update': {
        const todos = readTodos(projectRoot)
        const idx = args.index !== undefined ? args.index : todos.findIndex(t => t.content === args.content)
        
        // Negative indices other than -1 would index backwards into the array
        // and throw on a missing element.
        if (!Number.isInteger(idx) || idx < 0 || idx >= todos.length) {
          return JSON.stringify({ error: 'Task not found' })
        }
        if (args.status && !VALID_STATUSES.includes(args.status)) {
          return JSON.stringify({ error: `Invalid status: ${args.status}. Valid: ${VALID_STATUSES.join(', ')}` })
        }
        if (args.priority && !VALID_PRIORITIES.includes(args.priority)) {
          return JSON.stringify({ error: `Invalid priority: ${args.priority}. Valid: ${VALID_PRIORITIES.join(', ')}` })
        }
        
        if (args.status) todos[idx].status = args.status as 'pending' | 'in_progress' | 'completed' | 'cancelled'
        if (args.priority) todos[idx].priority = args.priority as 'high' | 'medium' | 'low'
        
        writeTodos(projectRoot, todos)
        return JSON.stringify({ updated: idx, task: todos[idx] })
      }
      
      case 'get': {
        return JSON.stringify({ todos: readTodos(projectRoot), path: getTodoPath(projectRoot) })
      }
      
      case 'clear': {
        writeTodos(projectRoot, [])
        return JSON.stringify({ cleared: true })
      }
      
      case 'next': {
        const todos = readTodos(projectRoot)
        const next = todos.find(t => t.status === 'pending') || todos.find(t => t.status === 'in_progress')
        return JSON.stringify(next || { message: 'All tasks completed' })
      }
      
      case 'summary': {
        const todos = readTodos(projectRoot)
        const summary = {
          total: todos.length,
          pending: todos.filter(t => t.status === 'pending').length,
          inProgress: todos.filter(t => t.status === 'in_progress').length,
          completed: todos.filter(t => t.status === 'completed').length,
          cancelled: todos.filter(t => t.status === 'cancelled').length,
          high: todos.filter(t => t.priority === 'high' && t.status !== 'completed').length
        }
        return JSON.stringify(summary)
      }
      
      default:
        return JSON.stringify({ error: `Unknown action: ${args.action}` })
    }
}
import { z } from "zod/v4"
import * as fs from "fs"
import * as path from "path"
import { withToolCache, invalidateToolCache } from "./cache-utils"
import type { ToolDefinition } from "./types"

interface ArtifactsManifest {
  created: string
  skill: string
  artifacts: Record<string, string>
}

const ARTIFACTS_ROOT = path.join('.opencode', 'state', 'artifacts')

/**
 * A skill or artifact name becomes a path segment. Anything containing a
 * separator, a traversal segment, or a leading dot is rejected: the model
 * supplies both, so an artifact named "../../../.ssh/authorized_keys" would
 * otherwise write outside the state directory. Prompt injection is enough to
 * produce that string; this is the boundary that stops it.
 */
const SAFE_SEGMENT = /^[A-Za-z0-9][A-Za-z0-9._-]*$/

function isSafeSegment(value: unknown): value is string {
  return typeof value === "string" && value.length > 0 && value.length <= 128 && SAFE_SEGMENT.test(value)
}

function getArtifactsDir(projectRoot: string, skill?: string): string {
  const base = path.join(projectRoot, ARTIFACTS_ROOT)
  return skill ? path.join(base, skill) : base
}

function getManifestPath(projectRoot: string, skill: string): string {
  return path.join(getArtifactsDir(projectRoot, skill), 'manifest.json')
}

/** True when `candidate` resolves inside `dir`, after symlink-free normalisation. */
function isInside(dir: string, candidate: string): boolean {
  const rel = path.relative(path.resolve(dir), path.resolve(candidate))
  return rel.length > 0 && !rel.startsWith('..') && !path.isAbsolute(rel)
}

/** A manifest is derived data: a corrupt one is rebuilt, never fatal. */
function readManifest(manifestPath: string): ArtifactsManifest | null {
  try {
    return JSON.parse(fs.readFileSync(manifestPath, 'utf-8'))
  } catch {
    return null
  }
}

const MANIFEST_FILE = 'manifest.json'

/** Artifact files in a directory, excluding the manifest that describes them. */
function artifactFiles(dir: string): string[] {
  return fs
    .readdirSync(dir)
    .filter(f => f !== MANIFEST_FILE && (f.endsWith('.md') || f.endsWith('.json')))
}

const VALID_ARTIFACT_ACTIONS = ['save', 'load', 'list', 'list-all', 'delete', 'get-latest'] as const
const VALID_ARTIFACT_TYPES = ['text', 'json', 'markdown'] as const
const READ_ONLY_ACTIONS = new Set(['load', 'list', 'list-all', 'get-latest'])
const MUTATION_ACTIONS = new Set(['save', 'delete'])
const EXTENSIONS = ['.md', '.json', '.txt']

const input = z.object({
  action: z.string().describe(`Action to perform. Valid: ${VALID_ARTIFACT_ACTIONS.join(", ")}`),
  skill: z.string().optional().describe("Skill name for artifact scope"),
  name: z.string().optional().describe("Artifact name (for save/load/delete)"),
  content: z.string().optional().describe("Content for save action"),
  type: z.string().optional().describe(`Content type (default: markdown). Valid: ${VALID_ARTIFACT_TYPES.join(", ")}`),
  limit: z.number().optional().describe("Max items for list action"),
})

export default {
  name: "artifacts",
  description: "Manage skill artifacts: save, load, list, or delete artifacts created by skills",
  input,
  async execute(args, context) {
    const projectRoot = context.directory || process.cwd()

    if (!VALID_ARTIFACT_ACTIONS.includes(args.action as any)) {
      return { content: JSON.stringify({ error: `Unknown action: ${args.action}` }) }
    }
    if (args.skill !== undefined && !isSafeSegment(args.skill)) {
      return { content: JSON.stringify({ error: `Invalid skill name: ${args.skill}` }) }
    }
    if (args.name !== undefined && !isSafeSegment(args.name)) {
      return { content: JSON.stringify({ error: `Invalid artifact name: ${args.name}` }) }
    }

    if (READ_ONLY_ACTIONS.has(args.action)) {
      return { content: withToolCache("artifacts", args, () => executeArtifacts(args, projectRoot), 300_000) }
    }

    if (MUTATION_ACTIONS.has(args.action)) {
      invalidateToolCache("artifacts")
    }

    return { content: executeArtifacts(args, projectRoot) }
  },
} satisfies ToolDefinition<z.infer<typeof input>>

function executeArtifacts(args: any, projectRoot: string): string {
  switch (args.action) {
    case 'save': {
      if (!args.skill || !args.name || !args.content) {
        return JSON.stringify({ error: 'skill, name, and content required for save' })
      }

      const artifactsDir = getArtifactsDir(projectRoot, args.skill)
      fs.mkdirSync(artifactsDir, { recursive: true })

      const ext = args.type === 'json' ? '.json' : '.md'
      const artifactPath = path.join(artifactsDir, `${args.name}${ext}`)
      if (!isInside(artifactsDir, artifactPath)) {
        return JSON.stringify({ error: `Invalid artifact name: ${args.name}` })
      }
      fs.writeFileSync(artifactPath, args.content)

      const manifestPath = getManifestPath(projectRoot, args.skill)
      const manifest: ArtifactsManifest = readManifest(manifestPath) ?? {
        created: new Date().toISOString(),
        skill: args.skill,
        artifacts: {},
      }
      manifest.artifacts[args.name] = artifactPath
      fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2))

      return JSON.stringify({ saved: args.name, path: artifactPath, skill: args.skill })
    }

    case 'load': {
      if (!args.skill || !args.name) return JSON.stringify({ error: 'skill and name required for load' })

      const artifactsDir = getArtifactsDir(projectRoot, args.skill)
      const manifestPath = getManifestPath(projectRoot, args.skill)
      let artifactPath: string | undefined = readManifest(manifestPath)?.artifacts?.[args.name]

      // A manifest entry pointing outside the artifacts dir is stale or
      // tampered with; fall back to the on-disk probe rather than reading it.
      if (artifactPath && !isInside(artifactsDir, artifactPath)) artifactPath = undefined

      if (!artifactPath) {
        for (const ext of EXTENSIONS) {
          const p = path.join(artifactsDir, `${args.name}${ext}`)
          if (fs.existsSync(p)) { artifactPath = p; break }
        }
      }

      if (!artifactPath || !fs.existsSync(artifactPath)) {
        return JSON.stringify({ error: `Artifact '${args.name}' not found for skill '${args.skill}'` })
      }

      return JSON.stringify({
        name: args.name,
        skill: args.skill,
        content: fs.readFileSync(artifactPath, 'utf-8'),
        path: artifactPath,
        type: artifactPath.endsWith('.json') ? 'json' : 'markdown'
      })
    }

    case 'list': {
      if (!args.skill) return JSON.stringify({ error: 'skill required for list' })

      const artifactsDir = getArtifactsDir(projectRoot, args.skill)
      if (!fs.existsSync(artifactsDir)) return JSON.stringify({ skill: args.skill, artifacts: [] })

      const files = artifactFiles(artifactsDir)
        .map(f => ({
          name: f.replace(/\.(md|json)$/, ''),
          path: path.join(artifactsDir, f),
          modified: fs.statSync(path.join(artifactsDir, f)).mtime
        }))
        .sort((a, b) => b.modified.getTime() - a.modified.getTime())
        .slice(0, args.limit || 50)

      return JSON.stringify({ skill: args.skill, count: files.length, artifacts: files })
    }

    case 'list-all': {
      const baseDir = getArtifactsDir(projectRoot)
      if (!fs.existsSync(baseDir)) return JSON.stringify({ skills: [] })

      const skills = fs.readdirSync(baseDir)
        .filter(d => fs.statSync(path.join(baseDir, d)).isDirectory())
        .map(skill => {
          const skillDir = path.join(baseDir, skill)
          const count = artifactFiles(skillDir).length
          return { skill, artifactCount: count }
        })

      return JSON.stringify({ skills })
    }

    case 'delete': {
      if (!args.skill || !args.name) return JSON.stringify({ error: 'skill and name required for delete' })

      const artifactsDir = getArtifactsDir(projectRoot, args.skill)
      const manifestPath = getManifestPath(projectRoot, args.skill)
      const manifest = readManifest(manifestPath)
      let artifactPath = manifest?.artifacts?.[args.name]

      // Only ever unlink a path inside the artifact directory: the manifest is
      // a file on disk that anything could have written.
      if (artifactPath && !isInside(artifactsDir, artifactPath)) artifactPath = undefined

      if (!artifactPath) {
        for (const ext of EXTENSIONS) {
          const p = path.join(artifactsDir, `${args.name}${ext}`)
          if (fs.existsSync(p)) { artifactPath = p; break }
        }
      }

      if (!artifactPath || !fs.existsSync(artifactPath)) {
        return JSON.stringify({ error: `Artifact '${args.name}' not found` })
      }

      fs.unlinkSync(artifactPath)
      if (manifest) {
        delete manifest.artifacts[args.name]
        fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2))
      }
      return JSON.stringify({ deleted: args.name, skill: args.skill })
    }

    case 'get-latest': {
      if (!args.skill) return JSON.stringify({ error: 'skill required for get-latest' })

      const artifactsDir = getArtifactsDir(projectRoot, args.skill)
      if (!fs.existsSync(artifactsDir)) return JSON.stringify({ error: 'No artifacts for this skill' })

      const files = artifactFiles(artifactsDir)
        .map(f => ({
          name: f.replace(/\.(md|json)$/, ''),
          path: path.join(artifactsDir, f),
          modified: fs.statSync(path.join(artifactsDir, f)).mtime
        }))
        .sort((a, b) => b.modified.getTime() - a.modified.getTime())

      if (files.length === 0) return JSON.stringify({ error: 'No artifacts found' })

      const latest = files[0]
      return JSON.stringify({
        name: latest.name,
        skill: args.skill,
        content: fs.readFileSync(latest.path, 'utf-8'),
        path: latest.path,
        modified: latest.modified.toISOString()
      })
    }

    default:
      return JSON.stringify({ error: `Unknown action: ${args.action}` })
  }
}

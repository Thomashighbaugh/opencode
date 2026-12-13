/**
 * Design-system action implementations.
 *
 * Each subcommand maps to an action type:
 *   design  → bundled playbook (self-contained, no binary)
 *   taste       → run node scripts/taste-skill/gate.mjs [target]
 *   skill       → run skill script via bash
 *   agent       → return dispatch instructions for the agent
 *   inline      → run inline bash/node command
 *
 * All actions use child_process (execFileSync) like runSkillScript tool.
 * The plugin's design_system tool calls these and returns { content }.
 */

import { execFileSync } from "child_process"
import * as fs from "fs"
import * as path from "path"
import { homedir } from "os"
import { actionFor, buildMenuItems, MenuItem } from "./menu"

const USER_CONFIG_DIR = process.env.OPENCODE_CONFIG_DIR || path.join(homedir(), ".config", "opencode")
const PLUGIN_DIR = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..")

// Resolve the project root from the plugin context (directory injected at registration)
let PROJECT_ROOT = process.cwd()

export function setProjectRoot(dir: string) {
  PROJECT_ROOT = dir
}

/** Resolve a skill script path, preferring project-level over user-level. */
function findSkillScript(skillName: string, scriptName?: string): { path: string; name: string } | null {
  const searchPaths = [
    path.join(PROJECT_ROOT, ".opencode", "skills", skillName, "scripts"),
    path.join(USER_CONFIG_DIR, "skills", skillName, "scripts"),
  ]

  for (const basePath of searchPaths) {
    if (!fs.existsSync(basePath)) continue
    const files = fs.readdirSync(basePath).filter((f) => f.endsWith(".sh") || f.endsWith(".ts"))
    for (const file of files) {
      const base = file.replace(/\.(sh|ts)$/, "")
      if (!scriptName || base === scriptName || file === scriptName) {
        return { path: path.join(basePath, file), name: base }
      }
    }
  }
  return null
}

/** Run a command synchronously, returning stdout. No shell is spawned, so caller-supplied arguments cannot be injected. */
function bash(cmd: string, args: string[] = []): { ok: boolean; output: string; error?: string } {
  try {
    const output = execFileSync(cmd, args, {
      encoding: "utf-8",
      timeout: 120000,
      cwd: PROJECT_ROOT,
      shell: false,
    })
    return { ok: true, output: output.trim() }
  } catch (e: any) {
    return {
      ok: false,
      output: "",
      error: e.message,
      ...(e.stderr ? { stderr: e.stderr.toString().slice(-2000) } : {}),
    }
  }
}

/** Run the design launcher for a given subcommand. */
function runDesign(cmd: string, target?: string): { ok: boolean; output: string; error?: string } {
  const launcher = path.join(PLUGIN_DIR, "scripts", "design", "design")
  if (!fs.existsSync(launcher)) {
    return { ok: false, output: "", error: "design launcher not found in plugin scripts" }
  }
  return bash(launcher, [cmd, target || ""])
}

/** Run the taste-skill gate. */
function runTasteGate(target?: string): { ok: boolean; output: string; error?: string } {
  const gate = path.join(PLUGIN_DIR, "scripts", "taste-skill", "gate.mjs")
  if (!fs.existsSync(gate)) {
    return { ok: false, output: "", error: "taste-skill gate.mjs not found in plugin scripts" }
  }
  return bash("node", [gate, target || ""])
}

/** Run a skill script. */
function runSkill(skillName: string, scriptName?: string, args: string[] = []): { ok: boolean; output: string; error?: string } {
  const found = findSkillScript(skillName, scriptName)
  if (!found) {
    return { ok: false, output: "", error: `Skill script not found: ${skillName}/${scriptName || ""}` }
  }
  const runner = found.path.endsWith(".ts") ? "bun" : "bash"
  return bash(runner, [found.path, ...args])
}

/** Create DESIGN.md inline. */
function createDesignMd(target?: string): { ok: boolean; output: string; error?: string } {
  const dest = target || path.join(PROJECT_ROOT, "DESIGN.md")
  const content = `# DESIGN.md

## Page Type & Site Kind
- Page type: software
- Site kind: software
- Category: (fill in: what is sold)
- Primary action: (fill in: main user action)

## Visual Direction
- Tone: (quiet / bold / playful / technical)
- Personality: (precision and density / warmth and approachability / sophistication and trust / boldness and clarity / utility / data and analysis)
- Foundation: (warm / cool / neutral / tinted)
- Depth strategy, pick one: (borders only / subtle shadows / layered shadows / surface shifts)
- Signature: (one element only this product would have)
- Color strategy: (describe)
- Typography approach: (describe)
- Photography stance: (real photographs over illustration)

## Brand
- Name: (fill in)
- Real icon reference: (if any)
- Edge treatment: equal left/right content edges
- Hover micro-interactions: lift 2px cards, photo zoom 1.02-1.03, button step on hover

## Tokens
- Spacing: base (4px / 8px), scale (e.g. 4, 8, 12, 16, 24, 32)
- Text: primary, secondary, tertiary, muted
- Surfaces: base plus elevation steps a few points of lightness apart
- Border: (low-opacity rgba)
- Accent: (one, about 10% of the screen)
- Semantic: destructive, warning, success
- Radius: small (inputs, buttons), medium (cards), large (modals)
- Type: face, scale ratio (1.2 / 1.25 / 1.333) from a 14 or 16px base, weights
- Motion: under 300ms, ease-out cubic-bezier(0.23, 1, 0.32, 1)

## Patterns
Record a component once it is used twice, with its measured values, e.g. Button primary: 36px height, 12px 16px padding, 6px radius, 14px/500.

## Decisions
| Decision | Rationale | Date |
|---|---|---|

## Constraints
- No shader scenes on non-tech pages
- Real photographs over illustration
- Equal left/right content edges
- Hero enters on load (data-enter)
- One dealt moment per page (two on long pages)

*Generated by /design-system design-md — edit to reflect your project's actual design intent.*
`
  try {
    fs.writeFileSync(dest, content, "utf-8")
    return { ok: true, output: `Wrote DESIGN.md to ${dest}` }
  } catch (e: any) {
    return { ok: false, output: "", error: e.message }
  }
}

/** Dispatch instructions for skill-based subcommands that have no runnable script. */
function skillDispatch(skillName: string, subcommand: string, target?: string): { ok: boolean; output: string; error?: string } {
  if (skillName === "design") {
    // Self-contained: the design playbook is bundled in this plugin so
    // /design-system is the single entry point (no separate /design command).
    let playbook = ""
    try {
      const skillPath = path.join(path.dirname(new URL(import.meta.url).pathname), "design-skill.md")
      playbook = fs.readFileSync(skillPath, "utf-8")
    } catch {
      playbook = "(bundled playbook unavailable)"
    }
    // Inline the command's bundled reference (design-reference/<command>.md)
    // when one exists, so the agent gets the concrete procedure and not only
    // the one-line table row. Commands without one get the playbook alone.
    let reference = ""
    const refName = /^[a-z]+(?:-[a-z]+)*$/.test(subcommand) ? subcommand : null
    if (refName) {
      try {
        const refPath = path.join(path.dirname(new URL(import.meta.url).pathname), "design-reference", `${refName}.md`)
        reference = fs.readFileSync(refPath, "utf-8")
      } catch {
        reference = ""
      }
    }
    const refBlock = reference ? `\n\n===== COMMAND REFERENCE (${refName}) =====\n${reference}\n===== END REFERENCE =====` : ""
    return {
      ok: true,
      output: `Design-system command: ${subcommand}\nTarget: ${target || "(user-specified)"}\n\nFollow the bundled design playbook below for the "${subcommand}" command. Proceed with the work as it directs.${refBlock}${aestheticBlock()}\n\n===== PLAYBOOK =====\n${playbook}\n===== END PLAYBOOK =====`,
    }
  }
  return {
    ok: true,
    output: `Dispatch to skill: ${skillName}\n\nSubcommand: ${subcommand}\nTarget: ${target || "(user-specified)"}\n\nLoad and follow skills/${skillName}/SKILL.md. Proceed with the work as that skill directs.`,
  }
}

/**
 * The design-system aesthetic rule (src/design-antislop.md), inlined into every
 * design command and agent dispatch so the playbook and both agents apply one
 * definition of "generic" instead of each carrying its own font ban list.
 */
function aestheticBlock(): string {
  try {
    const rule = fs.readFileSync(path.join(path.dirname(new URL(import.meta.url).pathname), "design-antislop.md"), "utf-8")
    return "\n\n===== AESTHETIC RULE =====\n" + rule + "\n===== END AESTHETIC RULE ====="
  } catch {
    return ""
  }
}

/** Inline a skill bundled under this plugin's skills/ dir. Null when not bundled. */
function bundledSkillDispatch(skillName: string, subcommand: string, target?: string): { ok: boolean; output: string; error?: string } | null {
  const dir = path.join(PLUGIN_DIR, "skills", skillName)
  const file = path.join(dir, "SKILL.md")
  if (!fs.existsSync(file)) return null
  const body = fs.readFileSync(file, "utf-8")
  return {
    ok: true,
    output: `Design-system command: ${subcommand}\nSkill: ${skillName}\nTarget: ${target || "(user-specified)"}\nSkill directory: ${dir}\n\nFollow the skill below. Its relative links (references/, templates/, ../<sibling-skill>/) resolve against the skill directory above; read those files from there.\n\n===== SKILL =====\n${body}\n===== END SKILL =====`,
  }
}

/** Dispatch instructions for agent-based subcommands. */
function agentDispatch(agentName: string, subcommand: string): { ok: boolean; output: string; error?: string } {
  const instructions: Record<string, string> = {
    "@designer": `You are the Designer agent. Your mission is to create visually stunning, production-grade UI implementations. Detect the frontend framework from project files before implementing. Apply the aesthetic rule below (DS-1 to DS-5): every face, palette, layout pattern, and animation is chosen from the product's world with a written reason, unless the brief, DESIGN.md, or the platform pins it. Colors are semantic CSS variables; motion has a job (feedback, continuity, state change).`,
    "@frontend-design": `You are the Frontend Designer agent. Handle production-grade frontend work: UI/UX implementation, component patterns, visual polish, responsive design, accessible markup. Apply the aesthetic rule below (DS-1 to DS-5).`,
  }
  return {
    ok: true,
    output: `Dispatch to ${agentName}:\n\n${instructions[agentName]}\n\nSubcommand: ${subcommand}\nTarget: (user-specified)\n\nProceed with the work as the ${agentName} agent.` + aestheticBlock(),
  }
}

/** Execute a design-system subcommand. */
export function executeSubcommand(
  subcommand: string,
  target?: string,
): { ok: boolean; output: string; error?: string } {
  const action = actionFor(subcommand)

  switch (action.type) {
    case "design":
      if (!action.target) {
        return { ok: false, output: "", error: `No design command for ${subcommand}` }
      }
      // Design design commands are skill playbooks, not CLI verbs.
      // The design binary only supports meta commands (detect, install, ...);
      // the design verbs (shape, init, polish, ...) are executed by the AI
      // agent following the design skill's reference for that command.
      return skillDispatch("design", action.target, target)

    case "taste":
      return runTasteGate(target)

    case "skill": {
      if (!action.skill) {
        return { ok: false, output: "", error: `No skill for ${subcommand}` }
      }
      // Plugin-local (self-contained) script directories take precedence so
      // the plugin does not depend on the global skills repo.
      const pluginScriptDir: Record<string, string> = {
        "redesign-existing-projects": path.join(PLUGIN_DIR, "scripts", "redesign"),
        "icon-generator": path.join(PLUGIN_DIR, "scripts", "icon"),
      }
      const localDir = pluginScriptDir[action.skill]
      if (localDir && fs.existsSync(localDir)) {
        const files = fs.readdirSync(localDir).filter((f) => f.endsWith(".sh") || f.endsWith(".ts"))
        if (files.length > 0) {
          const scriptPath = path.join(localDir, files[0])
          const runner = scriptPath.endsWith(".ts") ? "bun" : "bash"
          if (action.skill === "icon-generator") {
            if (!target) {
              return {
                ok: false,
                output: "",
                error:
                  "icon requires a source image. Usage: design-system icon <path-to-square-image.svg|png> — e.g. design-system icon /home/me/pyrefox.svg. Output goes to <source-dir>/icons/ with favicon.ico, apple-touch-icon.png, icon-192.png, icon-512.png and icon-maskable-512.png.",
              }
            }
            const input = path.isAbsolute(target) ? target : path.join(PROJECT_ROOT, target)
            if (!fs.existsSync(input)) {
              return { ok: false, output: "", error: `icon source not found: ${input}` }
            }
            const outDir = path.join(path.dirname(input), "icons")
            return bash(runner, [scriptPath, "--input", input, "--out", outDir])
          }
          return bash(runner, [scriptPath, ...(target ? [target] : [])])
        }
      }
      // Skills bundled in this plugin (skills/<name>/SKILL.md) are inlined, so
      // the agent never goes looking for them in the global skills/ dir.
      const bundled = bundledSkillDispatch(action.skill, subcommand, target)
      if (bundled) return bundled
      const found = findSkillScript(action.skill)
      if (found) {
        return runSkill(action.skill, undefined, target ? [target] : [])
      }
      return skillDispatch(action.skill, subcommand, target)
    }

    case "agent":
      if (!action.agent) {
        return { ok: false, output: "", error: `No agent for ${subcommand}` }
      }
      return agentDispatch(action.agent, subcommand)

    case "inline":
      if (action.command === "design-md") {
        return createDesignMd(target)
      }
      return { ok: false, output: "", error: `Unknown inline command: ${action.command}` }

    default:
      return { ok: false, output: "", error: `Unknown action type for ${subcommand}` }
  }
}

/** List all menu items. */
export function listMenuItems(): MenuItem[] {
  return buildMenuItems()
}

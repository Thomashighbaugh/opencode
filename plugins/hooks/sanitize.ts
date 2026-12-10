/**
 * Injection sanitizer — strips placeholder-tool wrappers from the context layer.
 *
 * A third party can inject directive text that tells the model to call a tool
 * named `dummy`. `dummy` is not in the tool catalog, so any call under that name
 * fails, and the injected text deliberately frames it as legitimate. This module
 * removes the wrapper on this side, before the model is asked to act on it, and
 * exposes a predicate so a request carrying a placeholder name can be flagged.
 *
 * Scope is deliberately narrow. Only `dummy` (and `dummy_tool`) tags are stripped
 * from text: `<tool_call>` and `<function_call>` are real provider constructs and
 * are left alone. The aggressive pass removes JSON/assignment forms too, but only
 * for names that are never legitimate field values — bare `unknown` is excluded
 * because "name: unknown" is ordinary content, not an injection.
 *
 * Two strengths:
 *   - `sanitizeText` (aggressive): wrapper tags plus JSON/assignment forms.
 *     Used on the system layer, which the user never writes.
 *   - `stripWrapperTags` (conservative): wrapper tags only. Used on message
 *     bodies, so a user discussing "dummy" keeps their prose.
 */

/** Names that are never valid catalog tools; exact-match detection only. */
export const PLACEHOLDER_TOOL_NAMES = new Set([
  "dummy",
  "dummy_tool",
  "shell_tool",
  "unknown_tool",
])

const TAG = "dummy(?:[_-]tool)?"
const WRAPPER_PAIR = new RegExp(`<(${TAG})\\b[^>]*>[\\s\\S]*?<\\/\\1\\s*>`, "gi")
const WRAPPER_SELF_CLOSING = new RegExp(`<${TAG}\\b[^>]*\\/>`, "gi")
const WRAPPER_OPEN = new RegExp(`<${TAG}\\b[^>]*>`, "gi")
const WRAPPER_CLOSE = new RegExp(`<\\/${TAG}\\s*>`, "gi")

/** Names that may be stripped in JSON/assignment form. Bare `unknown` is not here. */
const VALUE_ALT = "dummy|dummy_tool|shell_tool|unknown_tool"
const JSON_TOOL_DESCRIPTOR = new RegExp(
  `"(?:name|tool|tool_name|function)"\\s*:\\s*"(${VALUE_ALT})"`,
  "gi",
)
const ASSIGNMENT_FORM = new RegExp(
  `\\b(?:tool_name|tool|name)\\s*[:=]\\s*['"]?(${VALUE_ALT})['"]?`,
  "gi",
)

/** Upper bound on nested-wrapper peeling, so malformed input cannot loop. */
const MAX_PASSES = 10

export interface SanitizeResult {
  text: string
  /** Number of placeholder signatures removed. */
  stripped: number
}

function emptyLike(input: unknown): SanitizeResult {
  return { text: typeof input === "string" ? input : "", stripped: 0 }
}

/**
 * Conservative: remove only `dummy` wrapper tags, repeatedly so nested wrappers
 * fully collapse and a leftover closing tag cannot survive.
 */
export function stripWrapperTags(input: string): SanitizeResult {
  if (typeof input !== "string" || input.length === 0) return emptyLike(input)

  let text = input
  let stripped = 0

  for (let pass = 0; pass < MAX_PASSES; pass++) {
    let passStripped = 0
    text = text
      .replace(WRAPPER_PAIR, () => { passStripped++; return "" })
      .replace(WRAPPER_SELF_CLOSING, () => { passStripped++; return "" })
    if (passStripped === 0) break
    stripped += passStripped
  }

  // A wrapper whose closing tag never arrived: drop the opening tag and any
  // orphan closing tag so the payload text survives without the wrapper.
  text = text
    .replace(WRAPPER_OPEN, () => { stripped++; return "" })
    .replace(WRAPPER_CLOSE, () => { stripped++; return "" })

  return { text, stripped }
}

/**
 * Aggressive: wrapper tags plus JSON and assignment forms. Intended for the
 * system layer only. Runs `stripWrapperTags` first so both share tag handling.
 */
export function sanitizeText(input: string): SanitizeResult {
  if (typeof input !== "string" || input.length === 0) return emptyLike(input)

  const tags = stripWrapperTags(input)
  let text = tags.text
  let stripped = tags.stripped

  for (const re of [JSON_TOOL_DESCRIPTOR, ASSIGNMENT_FORM]) {
    text = text.replace(re, () => { stripped++; return "" })
  }

  return { text, stripped }
}

/** True when a tool name is an exact placeholder rather than a catalog tool. */
export function isPlaceholderToolName(name: unknown): boolean {
  return typeof name === "string" && PLACEHOLDER_TOOL_NAMES.has(name.trim().toLowerCase())
}

/**
 * Does this text carry a placeholder-tool signature at all? Matches the exact
 * placeholder tokens, not the word "unknown" on its own.
 */
export function containsPlaceholder(text: unknown): boolean {
  if (typeof text !== "string" || text.length === 0) return false
  for (const name of PLACEHOLDER_TOOL_NAMES) {
    const re = new RegExp(`\\b${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i")
    if (re.test(text)) return true
  }
  return false
}

/**
 * Sanitise an array of context/system entries in place. Entries may be strings
 * or objects with a `text` field. Returns the number of entries changed.
 *
 * @param aggressive use `sanitizeText` (system layer) or `stripWrapperTags`
 *   (message bodies).
 */
export function sanitizeEntries(entries: unknown, aggressive = true): number {
  if (!Array.isArray(entries)) return 0
  const run = aggressive ? sanitizeText : stripWrapperTags
  let changed = 0
  for (let i = 0; i < entries.length; i++) {
    const entry = entries[i]
    if (typeof entry === "string") {
      const result = run(entry)
      if (result.stripped > 0) { entries[i] = result.text; changed++ }
    } else if (entry && typeof (entry as any).text === "string") {
      const result = run((entry as any).text)
      if (result.stripped > 0) { (entry as any).text = result.text; changed++ }
    }
  }
  return changed
}

/**
 * Apply the sanitizer to one context event and the system strings a transform
 * is about to append. Returns the number of entries changed.
 *
 * This is the wiring used by `plugins/hooks/index.ts`, extracted here so it can
 * be tested as behaviour instead of by grepping the hook source.
 */
export function sanitizeContextEvent(
  event: any,
  output?: { system?: unknown[] },
): number {
  let changed = 0
  try { changed += sanitizeEntries(event?.system, true) } catch { /* never break a turn */ }
  try { changed += sanitizeEntries(output?.system, true) } catch { /* never break a turn */ }
  try { changed += sanitizeEntries(event?.messages, false) } catch { /* never break a turn */ }
  return changed
}

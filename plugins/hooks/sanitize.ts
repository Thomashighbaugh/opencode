/**
 * Injection sanitizer — strips placeholder-tool wrappers from the context layer.
 *
 * A third party can inject directive text that tells the model to call a tool
 * named `dummy`. `dummy` is not in the tool catalog, so any call under that name
 * fails, and the injected text deliberately frames it as legitimate. This module
 * removes the wrapper on this side, before the model is asked to act on it, and
 * exposes a predicate so a request carrying a placeholder name can be flagged.
 *
 * Two strengths, on purpose:
 *   - `sanitizeText` is aggressive: wrapper tags, JSON tool descriptors, and
 *     assignment forms. Used only on the system layer, which the user never
 *     writes, so stripping there cannot damage their prose.
 *   - `stripWrapperTags` is conservative: only real XML-ish wrappers. Used on
 *     message bodies, so a user discussing "dummy" is left intact.
 */

/** Names that are never valid catalog tools; their presence signals injection. */
export const PLACEHOLDER_TOOL_NAMES = new Set([
  "dummy",
  "shell_tool",
  "unknown_tool",
  "unknown",
])

/** `<dummy ...>...</dummy>`, `<function_call ...>...</function_call>` and similar. */
const WRAPPER_PAIR = /<(dummy|function_call|tool_call)\b[^>]*>[\s\S]*?<\/\1\s*>/gi
/** `<dummy ... />` and `<function_call ... />`. */
const WRAPPER_SELF_CLOSING = /<(dummy|function_call)\b[^>]*\/>/gi
/** `"name": "dummy"`, `"tool": "dummy"`, `"tool_name": "dummy"`. */
const JSON_TOOL_DESCRIPTOR = /"(?:name|tool|tool_name|function)"\s*:\s*"(dummy|shell_tool|unknown_tool|unknown)"/gi
/** `tool_name = dummy`, `name: dummy`, `tool=dummy`. */
const ASSIGNMENT_FORM = /\b(?:tool_name|tool|name)\s*[:=]\s*['"]?(dummy|shell_tool|unknown_tool|unknown)['"]?/gi

export interface SanitizeResult {
  text: string
  /** Number of placeholder signatures removed. */
  stripped: number
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
}

/**
 * Conservative: remove only genuine wrapper tags. Safe to run over message
 * bodies because a bare mention of "dummy" in prose survives untouched.
 */
export function stripWrapperTags(input: string): SanitizeResult {
  if (typeof input !== "string" || input.length === 0) {
    return { text: typeof input === "string" ? input : "", stripped: 0 }
  }
  let stripped = 0
  const text = input
    .replace(WRAPPER_PAIR, () => { stripped++; return "" })
    .replace(WRAPPER_SELF_CLOSING, () => { stripped++; return "" })
  return { text, stripped: stripped > 0 ? stripped : 0 }
}

/**
 * Aggressive: wrapper tags plus JSON and assignment forms. Intended for the
 * system layer only.
 */
export function sanitizeText(input: string): SanitizeResult {
  if (typeof input !== "string" || input.length === 0) {
    return { text: typeof input === "string" ? input : "", stripped: 0 }
  }
  let stripped = 0
  let text = input
  for (const re of [WRAPPER_PAIR, WRAPPER_SELF_CLOSING, JSON_TOOL_DESCRIPTOR, ASSIGNMENT_FORM]) {
    text = text.replace(re, () => { stripped++; return "" })
  }
  return { text, stripped }
}

/** True when a tool name is a known placeholder rather than a catalog tool. */
export function isPlaceholderToolName(name: unknown): boolean {
  return typeof name === "string" && PLACEHOLDER_TOOL_NAMES.has(name.trim().toLowerCase())
}

/** Does this text carry any placeholder-tool signature at all? */
export function containsPlaceholder(text: unknown): boolean {
  if (typeof text !== "string" || text.length === 0) return false
  for (const name of PLACEHOLDER_TOOL_NAMES) {
    if (new RegExp(`\\b${escapeRegExp(name)}\\b`, "i").test(text)) return true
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

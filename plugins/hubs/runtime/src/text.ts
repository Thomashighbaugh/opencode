/** Small text helpers shared across the plugin. */

export function words(text: string): number {
  return text.split(/\s+/).filter((w) => w.length > 0).length
}

export function oneLine(text: string): string {
  return String(text ?? "").replace(/\s+/g, " ").trim()
}

export function redact(text: string): string {
  return String(text ?? "").replace(/(sk-[A-Za-z0-9]{20,}|sk-proj-[A-Za-z0-9_-]{20,}|ghp_[A-Za-z0-9]{20,}|[A-Za-z0-9+/]{40,})/g, "[redacted]")
}

export function safePath(p: string): string {
  return String(p ?? "").replace(/\/\.\.\//g, "/_")
}

export function round1(n: number): number { return Math.round(n * 10) / 10 }

/**
 * Text of a tool result.
 *
 * `Tool.Result.content` is `string | ReadonlyArray<{type, text}>`, and V2 builtin
 * tools return the array form. Reading only the string form produced "" for every
 * real tool call, so nothing was ever compressed and nothing was ever logged as
 * saved. `result.output` is a tool's structured output, not its text.
 */
export function resultText(result: unknown): string {
  const content = (result as any)?.content
  if (typeof content === "string") return content
  if (Array.isArray(content)) {
    return content.map((part: any) => (typeof part?.text === "string" ? part.text : "")).join("")
  }
  const output = (result as any)?.output
  return typeof output === "string" ? output : ""
}

/**
 * Replace a tool result's text and say whether it happened. A result carrying
 * non-text parts (files, images) is left alone: logging a saving that was never
 * applied is worse than logging none.
 */
export function replaceResultText(result: unknown, text: string): boolean {
  const target = result as any
  const content = target?.content
  if (typeof content === "string") {
    target.content = text
    return true
  }
  if (!Array.isArray(content)) {
    if (typeof target?.output === "string") {
      target.output = text
      return true
    }
    return false
  }
  if (content.some((part: any) => part?.type !== "text")) return false
  target.content = [{ type: "text", text }]
  return true
}

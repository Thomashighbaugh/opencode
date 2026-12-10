/**
 * Path safety for tool inputs.
 *
 * Several tools take a *name* from the model and turn it into a path segment:
 * a skill name, a script name, an artifact name. The model's output is not a
 * trusted source — a prompt injection can produce "../../../.ssh/authorized_keys"
 * just as easily as "plan" — so a name that is not a single safe segment, or a
 * path that resolves outside its root, is refused rather than joined.
 *
 * Shared library, not a tool: `plugins/tools/index.ts` does not register it.
 */

import * as path from "path"

/** A single path segment: no separators, no traversal, no leading dot. */
const SAFE_SEGMENT = /^[A-Za-z0-9][A-Za-z0-9._-]*$/

export function isSafeSegment(value: unknown, maxLength = 128): value is string {
  return (
    typeof value === "string" &&
    value.length > 0 &&
    value.length <= maxLength &&
    SAFE_SEGMENT.test(value)
  )
}

/**
 * True when `candidate` resolves inside `root`. `root` itself is not "inside":
 * callers use this to decide whether a file may be written or unlinked.
 */
export function isInsideRoot(root: string, candidate: string): boolean {
  const rel = path.relative(path.resolve(root), path.resolve(candidate))
  return rel.length > 0 && !rel.startsWith("..") && !path.isAbsolute(rel)
}

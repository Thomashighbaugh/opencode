/**
 * Skills deliberately shipped without SKILL.md frontmatter.
 *
 * The skill loader derives name and description from frontmatter, so a skill
 * without it is invisible: it never appears in the system prompt and cannot be
 * loaded by name. That is only acceptable for a legacy directory that no hub
 * menu routes to. Adding frontmatter to these would advertise ~60 tokens each
 * on every session for a skill nothing can reach.
 *
 * Shared so the allowlist is declared once: both the inventory test and the
 * file-integrity test need the same answer to "is this skill allowed to be
 * invisible?".
 */
export const FRONTMATTER_LESS_ALLOWLIST = ["harvest-context", "ideation", "orchestrate", "project"] as const

export function isLegacySkill(name: string): boolean {
  return (FRONTMATTER_LESS_ALLOWLIST as readonly string[]).includes(name)
}

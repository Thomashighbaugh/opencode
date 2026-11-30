import { HubSubcommandSpec } from "../../hub-data"

const spec: HubSubcommandSpec = {
  "label": "refactor",
  "description": "Restructure code: refactor, simplify, modernize, remove slop, or fix naming",
  "reminder": "Pick a refactor mode.",
  "inline": true,
  "detailedDescription": "Restructure code: refactor, simplify, modernize, remove slop, or fix naming\n\nThis subcommand has modes. The user picks one with --mode <id>. When the payload has needsMode: true, ask the user which mode to run with the question tool, one option per entry in modes (label and description), then continue. Follow only the procedure in modeDetail. If modifiers are listed, offer them the same way and follow modifierDetails.\n\nModes:\n- restructure: Restructure without changing behavior — extract, split, decouple\n- simplify: Reduce complexity — flatten nesting, simplify conditionals\n- modernize: Modernize patterns in place, preserving behavior\n- deslop: Remove AI slop — dead code, redundant comments, unused exports\n- naming: Apply A/HC/LC naming conventions to variables, functions, files",
  "modes": [
    {
      "id": "restructure",
      "label": "Restructure",
      "description": "Restructure without changing behavior — extract, split, decouple",
      "detail": "Code refactoring via the code-simplification skill. Restructures code to improve maintainability WITHOUT changing behavior. Techniques:\n\n- Extract function: move a code block into a named function.\n- Extract module: split a large file into cohesive modules.\n- Reduce coupling: introduce interfaces, invert dependencies.\n- Consolidate conditionals: simplify complex if/else chains.\n- Rename for clarity: improve names to reveal intent.\n\nVerify behavior is preserved (tests pass before and after). Changes are surgical — only the refactor, no feature additions or \"improvements\" to adjacent code.\n\nUse when code is hard to maintain but works correctly. For code that's broken, fix first, then refactor.",
      "skill": "code-simplification"
    },
    {
      "id": "simplify",
      "label": "Simplify",
      "description": "Reduce complexity — flatten nesting, simplify conditionals",
      "detail": "Code simplification via the code-simplification skill. Reduces complexity while preserving behavior:\n\n- Flatten deep nesting (early returns, guard clauses).\n- Simplify complex conditionals (extract predicates, use lookup tables).\n- Clarify naming (rename variables/functions to reveal intent).\n- Reduce parameter count (parameter objects, currying).\n- Remove dead branches (unreachable code).\n\nDistinct from /build-hub refactor (which restructures modules). Simplify works within a function/file; refactor works across files. Use when code is correct but hard to read.",
      "skill": "code-simplification"
    },
    {
      "id": "modernize",
      "label": "Modernize",
      "description": "Modernize patterns in place, preserving behavior",
      "detail": "Modernizes code patterns to current language/framework conventions via the code-simplification skill. Behavior-preserving — the code does the same thing, just in the modern way.\n\nExamples:\n- var → let/const (JavaScript).\n- callback chains → async/await.\n- class components → function components (React).\n- options API → composition API (Vue).\n- manual memoization → useMemo/useCallback.\n- prop spreading → explicit props.\n- defaultProps → default parameters.\n\nEach modernization is verified (tests pass before and after). Use when the codebase uses outdated patterns that make it harder to read or maintain — NOT just for fashion.",
      "skill": "code-simplification"
    },
    {
      "id": "deslop",
      "label": "Remove slop",
      "description": "Remove AI slop — dead code, redundant comments, unused exports",
      "detail": "Regression-safe cleanup of AI-generated code slop. The ai-slop-cleaner skill removes:\n\n- Dead code (unreachable, unused).\n- Redundant comments (comments that restate the code).\n- Unused exports (exported but never imported elsewhere).\n- AI signature patterns: over-defensive error handling for impossible cases, speculative abstractions, unnecessary config flags.\n\nThe \"regression-safe\" part: the skill uses a deletion-first workflow with verification. Each deletion is verified to not break tests before committing. Optional reviewer-only mode flags issues without applying changes.\n\nUse when an AI session has left the codebase messier than it found it. Especially useful after /orchestrate-hub autopilot or /build-hub vibe-code runs.",
      "skill": "ai-slop-cleaner"
    },
    {
      "id": "naming",
      "label": "Naming",
      "description": "Apply A/HC/LC naming conventions to variables, functions, files",
      "detail": "Applies the A/HC/LC naming pattern (Action, High Context, Low Context) to identifiers, using the naming-cheatsheet skill. Language-agnostic and applied per-language idiom, not imposed across languages.\n\nThe pattern: `prefix? + action + highContext + lowContext`, e.g. `getUserMessages`, `hasUnreadNotifications`, `isPaymentEnabled`. It covers:\n\n- **Actions** — get/set, create/add, remove/delete, increment, update, refactor.\n- **Predicates** — is/has/should, stated so the name reads true when the value is true.\n- **Boolean traps** — names that read true for a false value.\n- **Abbreviations** — kept only when the team already uses them.\n- **Files and directories** — matched to the repo's existing convention, not renamed to the skill's preference.\n\nUse when naming new symbols, or when reviewing a diff for consistency. It reviews and proposes; it renames only on request, because a rename is a cross-file change with its own risk.",
      "skill": "naming-cheatsheet"
    }
  ],
  "tools": [
    "listAgents",
    "bash",
    "loadSkill"
  ],
  "rules": [
    "karpathy-guidelines"
  ],
  "relatedSkills": [
    "code-reviewer",
    "code-simplification"
  ],
  "warnings": [
    "Renames are cross-file edits. Propose first, apply on request, and run tests after."
  ]
}

export default spec

import { HubSubcommandSpec } from "../../hub-data"

const spec: HubSubcommandSpec = {
  "label": "codebase",
  "description": "Understand a codebase: search, patterns, conventions, or a style guide",
  "reminder": "Pick a codebase mode.",
  "inline": true,
  "detailedDescription": "Understand a codebase: search, patterns, conventions, or a style guide\n\nThis subcommand has modes. The user picks one with --mode <id>. When the payload has needsMode: true, ask the user which mode to run with the question tool, one option per entry in modes (label and description), then continue. Follow only the procedure in modeDetail. If modifiers are listed, offer them the same way and follow modifierDetails.\n\nModes:\n- search: Codebase search specialist — pass instructions directly to @explore\n- patterns: Analyze code patterns and anti-patterns — consistencies, convention violations\n- conventions: Extract coding conventions — pass instructions directly to @convention-extractor\n- style-guide: Infer a style guide from the code that already exists",
  "modes": [
    {
      "id": "search",
      "label": "Search",
      "description": "Codebase search specialist — pass instructions directly to @explore",
      "detail": "Delegates directly to the @explore agent. The remainder of your prompt will be passed as specific instructions to the agent.",
      "agent": "@explore"
    },
    {
      "id": "patterns",
      "label": "Patterns",
      "description": "Analyze code patterns and anti-patterns — consistencies, convention violations",
      "detail": "Analyzes code patterns and anti-patterns across the codebase. Parameterized for scoped, repeatable analysis.\n\n## Predefined Pattern Families\n\n- **error-handling** — try-catch vs promise rejection vs result types; error wrapping; swallowed errors\n- **naming** — casing conventions, abbreviations, single-letter names, prefix/suffix consistency\n- **structure** — module boundaries, file organization, dependency direction, god objects\n- **state** — global mutable state, prop drilling, state management patterns, caching\n- **concurrency** — race conditions, async/await vs callbacks, thread-safety patterns\n- **io** — sync vs async I/O, retry patterns, timeout handling, resource cleanup\n- **api** — endpoint conventions, validation, error response shape, pagination\n- **ui** — component patterns, styling conventions, accessibility, responsive patterns\n\n## Scan Behavior\n\n- **Repeated patterns** (good — candidates for extraction).\n- **Anti-patterns** (bad — should be refactored).\n- **Inconsistent patterns** (same problem solved different ways).\n- **Convention violations** (naming, structure, error handling).\n\n## Output\n\n- **Markdown** (default): grouped report with locations (file:line), detected pattern instances, and recommendations per group.\n- **JSON**: structured output for programmatic use — `{ \"families\": [{ \"name\", \"instances\": [{ \"file\", \"line\", \"match\" }], \"recommendation\" }] }`.\n\nThe report is saved to .opencode/state/ideation/work-products/ with ISO date prefix. Read-only analysis — no code is modified.\n\n## Registry\n\nThe analysis results can be persisted to the durable context registry (.opencode/context/patterns/) for cross-session reuse via /knowledge-hub.\n\n## Gatekeeping Question\n\nBefore scanning, ask (passing the flags skips the question — non-interactive path):\n\n> **Question 1 — pattern family?**\n> 1. all (default)\n> 2. error-handling\n> 3. naming\n> 4. structure\n> 5. state\n> 6. concurrency\n> 7. io\n> 8. api\n> 9. ui\n> (or type your own)\n>\n> **Question 2 — language?**\n> 1. all (default)\n> 2. typescript\n> 3. python\n> 4. go\n> 5. rust\n> 6. java\n>\n> **Question 3 — scan depth?**\n> 1. shallow — single pass\n> 2. medium (default) — pattern extraction\n> 3. deep — full convention audit\n>\n> **Question 4 — report format?**\n> 1. markdown (default)\n> 2. json\n\nResolved answers map to `--pattern`, `--language`, `--depth`, and `--output`."
    },
    {
      "id": "conventions",
      "label": "Conventions",
      "description": "Extract coding conventions — pass instructions directly to @convention-extractor",
      "detail": "Delegates directly to the @convention-extractor agent. The remainder of your prompt will be passed as specific instructions to the agent.",
      "agent": "@convention-extractor"
    },
    {
      "id": "style-guide",
      "label": "Style guide",
      "description": "Infer a style guide from the code that already exists",
      "detail": "Extracts coding standards from existing source files via the code-standards-extractor skill. Uses the existing syntax of the given file(s) to establish the project's style guidelines.\n\nParameters:\n- fileName (required): the file to analyze — indentation, variable naming, commenting, conditional/functional procedures, and other syntax-related data for the file's language.\n- folderName (optional): aggregate data from all files in the folder into one dataset, then analyze as a single instance. Loops through each file, appending data to temporary memory, then treats the aggregate as one input.\n- instructions (optional): additional rules/procedures for unique cases.\n- Config flags as parameters (optional): addStandardsTest, addToREADME, addToREADMEInsertions, createNewFile, fetchStyleURL, findInconsistencies, fixInconsistencies, newFileName, outputSpecToPrompt, useTemplate. Passing any of these overrides its default.\n\nOutput modes (default: create a new standards file):\n- New file: picks the first unused name from [CONTRIBUTING.md, STYLE.md, CODE_OF_CONDUCT.md, CODING_STANDARDS.md, DEVELOPING.md, CONTRIBUTION_GUIDE.md, GUIDELINES.md, PROJECT_STANDARDS.md, BEST_PRACTICES.md, HACKING.md].\n- addToREADME=true: inserts standards into README.md (atBegin | middle | beforeEnd | bestFitUsingContext).\n- outputSpecToPrompt=true: prints standards to the prompt instead.\n- .opencode/context/: writes the guide as durable knowledge (e.g. .opencode/context/patterns/style.md) so agents load it as project context.\n- .opencode/rules/: writes the guide as an enforced rule (e.g. .opencode/rules/style.md) so it is registered and applied during code work.\n\nAlso detects syntax inconsistencies (indentation, line-breaks, comments, nesting, quote wrappers): categorizes, counts, flags low-count items; optionally fixes them to match the majority (fixInconsistencies, default true — auto-disabled when analyzing multiple files/folders). Optionally fetches the language's official style guide as extra context (fetchStyleURL, default true). Optionally writes a standards-adherence test (addStandardsTest, default false).\n\nUse when the user wants a style guide derived from an existing codebase, or wants consistency fixes applied per the majority convention.\n\n## Gatekeeping Question\n\nBefore extracting, ask (passing the flags skips the question — non-interactive path):\n\n> **Question 1 — output target?**\n> 1. New standards file — CONTRIBUTING.md / STYLE.md / …\n> 2. README.md — insert into the existing README\n> 3. .opencode/context/ — durable knowledge (context/patterns/style.md)\n> 4. .opencode/rules/ — enforced rule (rules/<name>.md)\n> 5. Prompt only — print, write no file\n> (or type your own path)\n>\n> **Question 2 — template?**\n> 1. standard\n> 2. minimal\n> (or type your own)\n>\n> **Question 3 — README placement?** (only when README is chosen)\n> 1. beforeEnd\n> 2. afterFrontmatter / middle / atBegin / bestFitUsingContext\n\nResolved answers map to `outputSpecToPrompt`, `addToREADME`, `createNewFile`/`newFileName`, and `useTemplate`.",
      "skill": "code-standards-extractor"
    }
  ],
  "tools": [
    "bash",
    "loadSkill"
  ],
  "relatedSkills": [
    "convention-extractor",
    "rule-generator"
  ],
  "warnings": [
    "Deep scans traverse the whole codebase — use --language and --pattern to scope on large repos.",
    "Read-only: this subcommand never modifies code. Use /build-hub with a refactoring skill to act on findings."
  ]
}

export default spec

import { HubSubcommandSpec } from "../../hub-data"

const spec: HubSubcommandSpec = {
  "label": "review",
  "description": "Review recent changes, code, a plan, security, bugs, or slop",
  "reminder": "Pick a review mode.",
  "inline": true,
  "detailedDescription": "Review work: recent changes, code, a plan or piece of work (critic), security, bug hunt, or slop\n\nThis subcommand has modes. The user picks one with --mode <id>. When the payload has needsMode: true, ask the user which mode to run with the question tool, one option per entry in modes (label and description), then continue. Follow only the procedure in modeDetail. If modifiers are listed, offer them the same way and follow modifierDetails.\n\nModes:\n- changes: Full review round — changes, security scan, complexity\n- code: Delegated code review — pass instructions directly to @code-reviewer\n- critic: Work plan and code review expert — pass instructions directly to @critic\n- security: Hand a security audit to the security reviewer\n- bugs: Critical bug hunt on recent changes — regressions, data loss, security holes\n- slop: Slop audit — numbered findings list, then approved fixes",
  "modes": [
    {
      "id": "changes",
      "label": "Recent changes",
      "description": "Full review round — changes, security scan, complexity",
      "detail": "Full code review round. Analyzes recent changes (since last commit/branch) across multiple dimensions:\n\n1. Change analysis: what changed, why, is the change appropriate?\n2. Security scan: are there new vulnerabilities? (runs /verify-hub scan logic).\n3. Complexity check: did the changes introduce complexity hotspots?\n4. Convention adherence: do the changes follow existing conventions?\n5. Test coverage: are the changes tested?\n6. Edge cases: are edge cases handled?\n\nOutput: a structured review report with pass/warn/fail per dimension and specific recommendations. Use before merging a PR or when you want a thorough review of recent work."
    },
    {
      "id": "code",
      "label": "Code",
      "description": "Delegated code review — pass instructions directly to @code-reviewer",
      "detail": "Delegates code review to the @code-reviewer agent. The remainder of your prompt will be passed as specific instructions to the agent.",
      "agent": "code-reviewer"
    },
    {
      "id": "critic",
      "label": "Plan or work (critic)",
      "description": "Work plan and code review expert — pass instructions directly to @critic",
      "detail": "Delegates directly to the @critic agent. The remainder of your prompt will be passed as specific instructions to the agent.",
      "agent": "@critic"
    },
    {
      "id": "security",
      "label": "Security",
      "description": "Hand a security audit to the security reviewer",
      "detail": "Delegates directly to the @security-reviewer agent. The remainder of your prompt will be passed as specific instructions to the agent.",
      "agent": "@security-reviewer"
    },
    {
      "id": "bugs",
      "label": "Bug hunt",
      "description": "Critical bug hunt on recent changes — regressions, data loss, security holes",
      "detail": "Deep bug hunt — inspect recent changes and find critical correctness bugs that escaped review. Synthesizes three methodologies: post-merge blast-radius triage (deep-bug-hunt), engagement-mode confirmation + false-positive discipline (bb-methodology), and the 4-phase Root Cause → Pattern → Hypothesis → Fix investigation (bug-hunt).\n\n## Modes\n\n| Invocation | Mode | Use when |\n|------------|------|----------|\n| `deep-bug-hunt` (no args) | Recent-commit sweep | Auditing what merged recently |\n| `deep-bug-hunt <symptom>` | Investigation | A known bug or failure needs root cause |\n| `deep-bug-hunt --audit <scope>` | Proactive audit | Sweeping a package/dir for unreported bugs |\n\n## Gatekeeping Question\n\nBefore starting, ask (passing the flag/arg skips the question — non-interactive path):\n\n> **Question — hunt mode?**\n> 1. Recent-commit sweep (default) — commits merged in the last 24h on the default branch\n> 2. Investigate a symptom — type what broke\n> 3. Proactive audit — type a scope (package/dir) to read line-by-line\n\nResolved answer selects the mode; options 2 and 3 also collect the target (symptom / scope).\n\n## Step 0: Mode confirmation (before anything else)\n\nState what counts as a finding. Default is **internal audit** discipline: only issues with a concrete trigger scenario and meaningful blast radius (data loss, security hole, crash on critical path, silent truncation, race that loses writes, auth/permission bypass, resource leak). Reject: style, minor edge cases, theoretical concerns without a concrete trigger, low-severity UX degradation.\n\n**Confidence bar:** you must be able to write a concrete trigger scenario (precondition → action → expected → actual). If you cannot construct a plausible trigger, do NOT fix or open a PR — report uncertainty instead.\n\n## Workflow\n\n### 1. Scope recent changes\nDefault: commits merged in the last 24 hours on the default branch.\n```bash\ngit log --oneline --since=\"24 hours ago\" origin/main\ngit diff origin/main~N..origin/main   # N = commits in scope\n```\nFor a branch/PR: diff against the merge base:\n```bash\ngit merge-base HEAD origin/main\ngit diff <merge-base>..HEAD\ngit log --oneline <merge-base>..HEAD\n```\nFor --audit <scope>: list files in scope; if broad (>50 files), narrow to recently changed ones:\n```bash\ngit log --since=\"2 weeks ago\" --name-only --pretty=format: -- <scope> | sort -u\n```\n\n### 2. Triage by blast radius\nPrioritize changes touching: persistence/migrations/sync/serialization; auth/permissions/multi-tenant boundaries; concurrency and shared mutable state; error handling on critical paths (startup, save, payment, delete); public API contracts and IPC boundaries.\nRead surrounding code — not just the diff hunk — until you can state who calls the changed code and what happens on failure.\n\n### 3. Investigation mode: 4-phase structure\n- **Phase 1 Root Cause**: reproduce first (expected vs actual, consistently?). Then locate the symptom (grep error text / names), git archaeology (git log <file>, git blame, git log --grep), trace the execution path from entry point backward to the bad data/state origin. Identify what/where (file:line)/when (commit)/why.\n- **Phase 2 Pattern**: find similar functionality that WORKS; document ALL differences between broken code and working reference.\n- **Phase 3 Hypothesis**: ONE hypothesis at a time (\"I think X is wrong because Y\"). Test with the SMALLEST possible change. After 3 countable failures, escalate to architecture review — do not keep guessing.\n- **Phase 4 Fix**: design the fix first (edge cases, breakage, tests to update); write a failing test BEFORE fixing; implement at the ROOT CAUSE, not symptoms; verify the test passes.\n\n### 4. Audit mode: systematic read\nRead every file in scope line by line — do not skim (proven methodology: careful reading finds bugs, heuristic scanning does not). Check per file: resource leaks (unclosed handles, missing cleanup), string safety (UTF-8 truncation, unsanitized input), dead code, hardcoded values (paths/URLs/repo assumptions), edge cases (empty/nil/boundary), concurrency (unprotected shared state, leaked goroutines), error handling (swallowed errors, wrong types).\nClassify severity: **HIGH** = data loss, security, resource leak, process orphaning. **MEDIUM** = wrong output, incorrect defaults, silent corruption. **LOW** = dead code, cosmetic.\nAlso check missing failure-injection test coverage (BF4): for every file making external calls, verify timeout/connection-failure/permission-denied/corrupt-input tests exist — flag gaps as findings.\n\n### 5. False-positive discipline (hard rules)\n- **Statistical-sample rule**: timing-based claims (user-enum, blind injection) need n≥10 interleaved trials per group; signal = suspect group mean ≥2σ above control. Single outliers are jitter.\n- **Body-diff rule**: a bypass/reflection claim requires response BODY differential, not just status code. Diff baseline vs claim side-by-side.\n- **Shell-loop ban**: >5 iterations → use Python with try/except per iteration, never zsh for-loops (zsh array expansion fails silently). Always count results.\n- **Marker discipline**: any injected marker must be unique, 8+ random alphanumeric chars — never \"test\"/\"marker\"/domain words; verify it does not appear in the baseline.\n\n### 6. Act on findings\n| Outcome | Action |\n|---------|--------|\n| No critical bug | Post short \"no critical bugs found\" summary (expected most days) — scope, areas checked, notes |\n| Possible bug, low confidence | Report with scenario + open questions — NO fix, NO PR |\n| Confirmed critical bug | Minimal fix + test, then report. Keep changes scoped to the bug only. |\n\nPresent findings as a summary table (`# | Bug | Severity | File | Fix`). If a durable report is wanted, save to `.opencode/state/project/` or the repo's `.agents/research/YYYY-MM-DD-bug-<scope>.md`. Report includes: root cause (or \"not yet\"), file:line, proposed fix, and failure count (hypothesis tests that didn't confirm).\n\nSTOP after reporting — do not continue into unrelated refactors. Per karpathy-guidelines: surgical changes only, fix verified before claiming done."
    },
    {
      "id": "slop",
      "label": "Slop",
      "description": "Slop audit — numbered findings list, then approved fixes",
      "detail": "Anti-slop After-mode audit. Audits work that already exists and produces a numbered findings list in anti-slop/audit-001-YYYY-MM-DD.md (numbers keep rising across audits).\n\n## Process (anti-slop After mode, exact)\n\n1. Scan the existing UI/copy/accessibility against the 40 antislop rules (rules/antislop.md) and the Liveliness Toolkit (rules/antislop-liveliness.md).\n2. Write findings to anti-slop/audit-001-YYYY-MM-DD.md. Each finding:\n   - A number (rising across audits: 001, 002, ...)\n   - The violated rule (R-XX) with tier (Hard Gate = HIGH, Purpose-Gate = MEDIUM, Quality Locks = LOW)\n   - A one-line reason\n3. Do NOT modify anything until the user approves specific numbers. Numbers not mentioned are not touched.\n4. After approval, fix the approved items and write a follow-up report.\n\n## Output\n\nanti-slop/audit-001-YYYY-MM-DD.md — numbered findings list with priorities.\n\n## When to use\n\n\"After\" mode: you already have work and want to know what slop is in it before deciding what to fix. Equivalent to antislop's audit mode.\n\n## Examples\n\n| Input | Approach |\n|-------|----------|\n| /verify-hub antislop-audit | Scans current work, writes numbered findings with R-XX citations and HIGH/MEDIUM/LOW priorities, asks user to approve numbers before fixing. |\n| /verify-hub antislop-audit --approve 003,007 | Fixes only findings 003 and 007, then writes a follow-up report. |\n"
    }
  ],
  "tools": [
    "bash",
    "listAgents",
    "read",
    "grep",
    "glob",
    "taskTodos"
  ],
  "rules": [
    "karpathy-guidelines",
    "antislop",
    "anti-sycophancy"
  ],
  "relatedSkills": [
    "systematic-debugging",
    "verify",
    "trace",
    "antislop-ui",
    "antislop-copywriting",
    "antislop-human",
    "antislop-layoutmobile",
    "antislop-code"
  ],
  "warnings": [
    "⚠️ --audit on large scopes (>50 files) is expensive — narrow to recently changed files first.",
    "No edits happen before user approval of specific finding numbers. This is anti-slop's After-mode contract.",
    "Findings cite rules by number — no sycophantic softening. A slop pattern is named plainly."
  ]
}

export default spec

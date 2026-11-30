import { HubSubcommandSpec } from "../../hub-data"

const spec: HubSubcommandSpec = {
  "label": "audit",
  "description": "Audit health, security, improvements, overhaul, or convergence",
  "reminder": "Pick an audit mode.",
  "inline": true,
  "detailedDescription": "Audit a project: health, security scan, improvements, 8-dimension overhaul, or convergence\n\nThis subcommand has modes. The user picks one with --mode <id>. When the payload has needsMode: true, ask the user which mode to run with the question tool, one option per entry in modes (label and description), then continue. Follow only the procedure in modeDetail. If modifiers are listed, offer them the same way and follow modifierDetails.\n\nModes:\n- health: One-command health check — deps, security, quality, tests, size\n- security-scan: Security scan — SAST, secrets, dependencies, compliance\n- improvements: Audit the project for major and minor improvements, ranked\n- overhaul: 8-dimension project audit — produce prioritized improvement plan\n- convergence: Five-gate quality convergence with escalating targets",
  "modes": [
    {
      "id": "health",
      "label": "Health",
      "description": "One-command health check — deps, security, quality, tests, size",
      "detail": "Comprehensive project health audit. Runs all checks in one command:\n\n- Dependencies: outdated, vulnerable, unused, duplicate-purpose.\n- Security: SAST, secrets, compliance.\n- Code quality: complexity, duplication, naming, dead code.\n- Test coverage: coverage %, untested critical paths.\n- Bundle size: production build size, size budget adherence.\n- Performance: basic profiling (build time, test suite duration).\n- Meta-audit surfaces:\n    - --skills: audit local skill registry for compatibility, drift, and tag coverage.\n    - --rules: audit local rule set for consistency and activation coverage.\n    - --commands: audit project-specific command library for validity.\n\nOutput: a single audit report with scores per dimension and an overall health grade. Use for periodic health checks or before major releases.\n\n## Gatekeeping Question\n\nBefore auditing, ask (passing the flags skips the question — non-interactive path):\n\n> **Question — which surfaces to audit?** (multi-select)\n> 1. Project health — deps, security, quality, tests, size, performance (default)\n> 2. Skills — local skill registry compatibility, drift, tag coverage\n> 3. Rules — local rule set consistency and activation coverage\n> 4. Commands — project-specific command library validity\n\nResolved answers map to `--skills`, `--rules`, and `--commands` (project health = no meta-audit flag)."
    },
    {
      "id": "security-scan",
      "label": "Security scan",
      "description": "Security scan — SAST, secrets, dependencies, compliance",
      "detail": "Security vulnerability scan with four dimensions:\n\n1. SAST (static analysis): scans source code for vulnerability patterns (injection, XSS, CSRF, auth bypass, path traversal, unsafe deserialization).\n2. Secrets detection: scans for hardcoded API keys, tokens, passwords, credentials in the codebase.\n3. Dependency audit: checks dependencies against known vulnerability databases (npm audit, pip audit, etc.).\n4. Compliance checks: verifies security-relevant configurations (HTTPS, CORS, headers, rate limiting).\n\nOutput: a security report with findings classified by severity (critical, high, medium, low) and specific remediation instructions. Follows the security.md rule's response protocol.\n\nUse before commits, releases, or periodically as a security baseline. Also runs as gate 4 of /verify-hub converge."
    },
    {
      "id": "improvements",
      "label": "Improvements",
      "description": "Audit the project for major and minor improvements, ranked",
      "detail": "Audits the project you are running in and produces a list of improvement items — each with a proposed solution — ending with an ordered proposal list for the user to approve or deny.\n\n**Phase 1 — Initial audit (breadth-first scan):**\n\n1. Map the project: language, framework, entry points, module layout, build/test commands.\n2. Scan each dimension quickly (evidence over vibes — cite files/lines):\n   - Architecture — coupling, layering, circular deps, dead modules\n   - Code quality — complexity hotspots, duplication, naming, error handling gaps\n   - Testing — coverage gaps, brittle tests, missing integration/e2e\n   - Dependencies — outdated, vulnerable, unused\n   - Developer experience — build speed, tooling friction, onboarding docs\n   - Config — project .opencode/ assets (rules, skills, agents) that are stale, missing, or mis-wired\n3. Keep the audit proportionate: 5–15 minutes of scanning, not an exhaustive review.\n\n**Phase 2 — Itemize findings (major vs minor):**\n\n- **Major**: structural impact — security vulnerabilities, architectural problems, systemic test gaps, broken workflows, stale config assets.\n- **Minor**: contained impact — naming, small refactors, doc gaps, single-file issues, one-line config fixes.\n\nEvery item has the shape:\n\n```\n- [MAJOR|MINOR] <short title>\n  - Evidence: <file:line or observed behavior>\n  - Proposed solution: <concrete, file-specific fix — what would be changed>\n  - Impact: <what improves>\n  - Effort: <S / M / L>\n```\n\n**Phase 3 — Ordered proposal list:**\n\nAt the end of the audit, present the **ordered list** — sorted by impact/effort ratio (highest first), majors before minors within the same ratio tier. Number the items 1..N.\n\n**Phase 4 — User approve/deny:**\n\n1. Present the ordered list to the user.\n2. Ask for approval item-by-item (or as a batch) via the `question` tool: Approve / Deny per item.\n3. Record decisions: approved items are the actionable backlog; denied items are dropped or deferred with the reason noted.\n4. **Stop after the approval pass** — implementation starts only when the user explicitly says so (e.g., \"/orchestrate\" or \"implement item 1-3\").\n\n**Output & state:**\n\n- Write the audit + proposal list to `.opencode/state/ideation/work-products/YYYYMMDD_HHMMSS_improvements_{topic-slug}_{stage}.md` using the ideation naming convention.\n- Terminal summary table: item # | severity | title | effort | status (approved/denied).\n\n**Pairs with:** /build-hub overhaul (8-dimension phased plan), /think-hub quality (code quality deep-dive), /build-hub optimize, /build-hub refactor. Use this when the user wants a quick \"what should I improve?\" sweep with a decision gate; use overhaul when they want the full phased plan."
    },
    {
      "id": "overhaul",
      "label": "8-dimension overhaul",
      "description": "8-dimension project audit — produce prioritized improvement plan",
      "detail": "Comprehensive project analysis across 8 dimensions, producing a prioritized phased improvement plan:\n\n1. Architecture — module boundaries, coupling, layering violations\n2. Performance — bottlenecks, unnecessary work, scaling risks\n3. Security — vulnerabilities, auth/authz gaps, secret handling\n4. Code quality — complexity, duplication, naming, error handling\n5. Testing — coverage gaps, brittle tests, missing integration/e2e\n6. Dependencies — outdated, vulnerable, unused, duplicate-purpose\n7. Developer experience (DX) — build speed, tooling, onboarding friction\n8. Documentation — missing/outdated docs, missing ADRs\n\nEach dimension is scored. The output is a phased plan: Phase 1 addresses the highest-impact/lowest-effort findings; later phases address deeper structural issues. Each phase has verifiable outcomes.\n\nUse for brownfield projects that need systematic improvement. NOT for greenfield (nothing to analyze) or single-issue fixes (use /build-hub refactor or /build-hub optimize).",
      "skill": "overhaul"
    },
    {
      "id": "convergence",
      "label": "Convergence",
      "description": "Five-gate quality convergence with escalating targets",
      "detail": "Five-gate quality convergence pipeline. Each gate must pass before the next, and targets escalate progressively:\n\nGate 1 — Functional tests: all tests pass. Target: 100% pass rate.\nGate 2 — Lint/complexity: lint clean, complexity under threshold. Target: 0 lint errors, complexity < 10.\nGate 3 — Type safety: type check passes (tsc, mypy, etc.). Target: 0 type errors.\nGate 4 — Security scanning: SAST scan clean, no known vulnerabilities. Target: 0 critical/high findings.\nGate 5 — Performance thresholds: meets perf budget (response time, bundle size, memory). Target: within budget.\n\nProgressive target escalation: if a gate barely passes, the target is tightened on the next run. This drives quality up over time without a single big push.\n\nUse for release readiness — confirms the project meets all quality bars before shipping."
    }
  ],
  "tools": [
    "bash",
    "loadSkill"
  ],
  "rules": [
    "security"
  ],
  "relatedSkills": [
    "vitest",
    "test-coverage-improver",
    "opencode-config",
    "ci-cd-and-automation",
    "github-actions",
    "find-skills",
    "find-rules",
    "privacy-scan"
  ],
  "warnings": [
    "Audit is evidence-based — every item must cite files/lines, no vague 'the codebase feels' claims",
    "STOP after the approve/deny pass — implementation requires a separate explicit command",
    "Proportionate depth: this is a sweep, not an exhaustive review (use /build-hub overhaul for that)"
  ]
}

export default spec

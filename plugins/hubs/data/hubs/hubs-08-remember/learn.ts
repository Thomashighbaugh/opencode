import { HubSubcommandSpec } from "../../hub-data"

const spec: HubSubcommandSpec = {
  "label": "learn",
  "description": "Learn from work: retrospective, session insights, or promote lessons into config",
  "reminder": "Pick a learning mode.",
  "inline": true,
  "detailedDescription": "Learn from work: retrospective, session insights, or promote lessons into config\n\nThis subcommand has modes. The user picks one with --mode <id>. When the payload has needsMode: true, ask the user which mode to run with the question tool, one option per entry in modes (label and description), then continue. Follow only the procedure in modeDetail. If modifiers are listed, offer them the same way and follow modifierDetails.\n\nModes:\n- retrospect: Post-run retrospective — lessons, error taxonomy, metrics\n- insights: Analyze session history — patterns, friction, recommendations\n- promote: Capture learnings and promote recurring fixes into config",
  "modes": [
    {
      "id": "retrospect",
      "label": "Retrospective",
      "description": "Post-run retrospective — lessons, error taxonomy, metrics",
      "detail": "Post-run retrospective analysis after an orchestration or work session. Extracts:\n\n- Lessons learned: what worked, what didn't, what to do differently.\n- Error taxonomy: classifies errors by type (logic, integration, config, flaky, environmental) to find patterns.\n- Metrics: phase durations, success rates, API request counts, token usage.\n\nOutput: a retrospective report saved to .opencode/state/. Use after significant work to learn from the session and improve future runs."
    },
    {
      "id": "insights",
      "label": "Session insights",
      "description": "Analyze session history — patterns, friction, recommendations",
      "detail": "Analyzes local OpenCode session history (SQLite DB, read-only) and produces a structured insights report: what was worked on, how tools were used, where friction happened, and what to do next.\n\nThe analysis covers:\n1. **Stats** — messages, files touched, active days, sessions per project.\n2. **Project Areas** — clusters sessions into 3-5 main topics.\n3. **Big Wins** — evidence-backed achievements (multi-file edits, long autonomous runs, completed orchestrations).\n4. **Friction** — categorized failures: tool failures, API/network errors, ambiguous requests, retry loops, user rejections.\n5. **Strategic Horizons** — data-grounded recommendations (skills to create, workflows to automate, rules to update).\n\nData is gathered via the session-memory skill's read-only SQLite queries. The report is written to .opencode/state/insights/insights-{YYYYMMDD}.md.\n\nDistinct from /verify-hub retrospect (post-run lessons-learned for a single orchestration): this analyzes cross-session usage history. Use insights when the question is \"what have I been working on / where am I losing time\" — use retrospect when finishing a specific run.\n\nRules: read-only DB access (mode=ro), evidence over vibes (every claim traces to transcript text), synthesize don't dump.\n\n## Gatekeeping Question\n\nBefore analyzing, ask (passing the flag skips the question — non-interactive path):\n\n> **Question — analysis range?**\n> 1. Last 20 sessions (default)\n> 2. Last 1 week\n> 3. Last 2 weeks\n> 4. Last 1 month\n> (or type your own range, or a session ID)\n\nResolved answer maps to `--range <range>`.",
      "skill": "insights"
    },
    {
      "id": "promote",
      "label": "Promote to config",
      "description": "Capture learnings and promote recurring fixes into config",
      "detail": "Runs the per-project self-optimization loop: the project's own .opencode/ config (rules, skills, AGENTS.md) adapts as it is used, so that recurring failures and corrections compound into durable, evidence-gated improvements.\n\nLoad the `self-improvement` skill and follow its workflow:\n\n**1. Capture** — append typed entries to .opencode/context/learnings/ (LEARNINGS.md / ERRORS.md / FEATURE_REQUESTS.md) for anything that failed, was corrected, went stale, or lacks a capability. Dedupe by Pattern-Key; increment Recurrence-Count on repeats. Entry ID format: LRN-/ERR-/FEAT-YYYYMMDD-NNNNNN.\n\n**2. Triage** — classify each failure into one of two root buckets BEFORE proposing changes:\n   - **Config problem**: the project .opencode/ asset (skill/rule/command/spec) is wrong, stale, or missing → fix the asset.\n   - **Agent problem**: the asset is fine; the agent misused it → no config change.\n   Pre-triage: verify the asset exists, is registered, and loads before blaming the agent.\n\n**3. Promote (bounded, human-approved)** — only when Recurrence-Count >= 3 across 2+ tasks within 30 days, with verified before/after evidence:\n   - Promotion targets, in order: project AGENTS.md / rules/*.md (prevention rule), project skills/ (reusable workflow), FEATURE_REQUESTS.md → provision.\n   - Guardrail format: BEFORE <op>: <checks> / TRIGGERED BY / ADDED BECAUSE: <entry ID> / EFFECTIVENESS: <tracked>.\n   - Promotions are bounded edits (one surface, minimal delta) and are NEVER auto-applied — present to the user for approval.\n\n**4. Validate** — mark entries promoted, track EFFECTIVENESS. Every 10 sessions run /verify-hub retrospect + /verify-hub consolidate-telemetry to fold telemetry into the loop.\n\n**Signals to act on (rolling 10 sessions):** first-attempt success < 80%, avg revisions >= 1.5, error recurrence >= 10%, user corrections >= 5%, time-to-completion accuracy outside 0.8–1.2.\n\n**Anti-patterns:** no measurement without thresholds, no config change on a single error, no >5-item checklists, no promotion without 2+ examples, no monolithic rule rewrites, no same-agent self-evaluation.\n\n**Validation commands:**\n- `ls .opencode/context/learnings/` — capture files exist\n- `grep -c \"Recurrence-Count: 3\" .opencode/context/learnings/LEARNINGS.md` — promotion candidates\n\nSee the `self-improvement` skill for the full capture format, triage table, and promotion rules. Related: `remember` (memory surfaces), `learner` (skill extraction), `self-improve` (evolutionary code engine), /verify-hub retrospect, /verify-hub consolidate-telemetry.",
      "skill": "self-improvement"
    }
  ],
  "tools": [
    "bash",
    "loadSkill"
  ],
  "rules": [
    "karpathy-guidelines"
  ],
  "relatedSkills": [
    "session-memory",
    "remember",
    "learner",
    "self-improve"
  ],
  "warnings": [
    "Read-only on the OpenCode DB — never modify it",
    "Avoid auth/provider tables (account, credential, control_account, account_state)",
    "Claims in the report must trace to transcript evidence, not vibes",
    "Never auto-apply config changes — promotions require user approval",
    "Do not log one-off errors or generic knowledge — high-signal entries only",
    "Triage to config-vs-agent bucket before editing any asset"
  ]
}

export default spec

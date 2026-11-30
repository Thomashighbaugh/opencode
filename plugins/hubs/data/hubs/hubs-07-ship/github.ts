import { HubSubcommandSpec } from "../../hub-data"

const spec: HubSubcommandSpec = {
  "label": "github",
  "description": "GitHub work: PR, CI fix loop, or raw gh commands",
  "reminder": "Pick a GitHub mode.",
  "inline": true,
  "detailedDescription": "GitHub work: PR, CI fix loop, or raw gh commands\n\nThis subcommand has modes. The user picks one with --mode <id>. When the payload has needsMode: true, ask the user which mode to run with the question tool, one option per entry in modes (label and description), then continue. Follow only the procedure in modeDetail. If modifiers are listed, offer them the same way and follow modifierDetails.\n\nModes:\n- pr: Create, view, merge, or manage pull requests\n- ci-fix: Watch CI, diagnose the cause, fix, re-run until green\n- raw: Full GitHub CLI operations via gh",
  "modes": [
    {
      "id": "pr",
      "label": "Pull request",
      "description": "Create, view, merge, or manage pull requests",
      "detail": "Manages pull requests via the GitHub CLI (gh). Operations:\n\n- Create: open a PR from the current branch to the base branch, with title, body, labels, reviewers.\n- View: show PR details, diff, checks, reviews.\n- List: list open PRs.\n- Merge: merge a PR (merge, squash, or rebase strategy).\n- Checks: view CI check status for a PR.\n- Review: submit a review (approve, request changes, comment).\n\nAlways uses gh CLI (never raw git push + GitHub API). Use for any PR operation without leaving the session.",
      "skill": "github-ops"
    },
    {
      "id": "ci-fix",
      "label": "CI fix loop",
      "description": "Watch CI, diagnose the cause, fix, re-run until green",
      "detail": "Automated CI/build failure remediation loop:\n\n1. Monitor: fetch the latest CI/build failure log (via gh CLI, Jenkins API, or a local command output).\n2. Analyze: parse the failure, classify it (compile error, test failure, lint, dependency issue, flaky test), and identify the root cause.\n3. Fix: apply the minimal fix that addresses the root cause. Avoid shotgun fixes — one root cause, one targeted fix.\n4. Re-run: trigger the CI/build again. If green, done. If still failing, loop back to step 1 with the new failure.\n\nBounded by a max-iterations cap to prevent infinite loops on unfixable failures (e.g. infrastructure issues, missing credentials). When the cap is hit, escalate to the user with the failure taxonomy and attempted fixes.\n\nUse when a CI pipeline is failing and you want the agent to grind through fixes autonomously. NOT for failures that require human judgment (product decisions, ambiguous requirements).\n\n## Gatekeeping Question\n\nBefore starting, ask (passing the flags skips the question — non-interactive path):\n\n> **Question 1 — CI failure command?** — the command whose output shows the failing log\n> 1. gh run view --log-failed\n> 2. Type your own (e.g. \"make ci\", \"npm run ci\")\n>\n> **Question 2 — max iterations?**\n> 1. 3\n> 2. 5 (default)\n> 3. 10\n> (or type your own number)\n\nResolved answers map to `--ci=\"...\"` and `--max-iter=N`."
    },
    {
      "id": "raw",
      "label": "Raw gh",
      "description": "Full GitHub CLI operations via gh",
      "detail": "Full GitHub CLI operations via the github-ops skill. Covers any gh CLI command: issues, releases, actions, secrets, repos, teams, gists, codespaces, etc.\n\nThe skill knows the correct gh command syntax for common operations and can draft exact commands for complex queries. Use instead of webfetch for any github.com URL — gh has authenticated access and structured output.\n\nCommon operations: issue management, release creation, workflow monitoring, secret management, repo settings, team management.",
      "skill": "github-ops"
    }
  ],
  "tools": [
    "bash",
    "modeState",
    "taskTodos",
    "loadSkill"
  ],
  "relatedSkills": [
    "github-ops",
    "systematic-debugging"
  ]
}

export default spec

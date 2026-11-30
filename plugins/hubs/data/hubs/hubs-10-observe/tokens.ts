import { HubSubcommandSpec } from "../../hub-data"

const spec: HubSubcommandSpec = {
  "label": "tokens",
  "description": "Token use: audit, 30-day coaching, savings, or model and effort routing",
  "reminder": "Pick a token report.",
  "inline": true,
  "detailedDescription": "Token use: audit, 30-day coaching, savings, or model and effort routing\n\nThis subcommand has modes. The user picks one with --mode <id>. When the payload has needsMode: true, ask the user which mode to run with the question tool, one option per entry in modes (label and description), then continue. Follow only the procedure in modeDetail. If modifiers are listed, offer them the same way and follow modifierDetails.\n\nModes:\n- audit: Context efficiency audit with guided fixes\n- coach: 30-day token and fill trends with specific fixes\n- savings: Dollar and token savings from mechanical alternatives\n- route: Model and effort recommendation before spending tokens",
  "modes": [
    {
      "id": "audit",
      "label": "Audit",
      "description": "Context efficiency audit with guided fixes",
      "detail": "Audit how the current session is spending context. Call the `runtime` tool with action `audit` and relay the findings: quality score, fill percent, request efficiency, and the specific fixes it proposes.\n\nThis is session efficiency, not code health (verify-hub audit) or context structure (knowledge-hub context-audit). Apply the low-risk fixes directly; report the rest for approval."
    },
    {
      "id": "coach",
      "label": "Coach",
      "description": "30-day token and fill trends with specific fixes",
      "detail": "Analyze 30-day trends. Call the `runtime` tool with action `coach` and relay the trend report: fill trajectory, request efficiency, resource health, and the specific fixes it recommends.\n\nPresent the top three fixes in priority order; skip anything the data does not support."
    },
    {
      "id": "savings",
      "label": "Savings",
      "description": "Dollar and token savings from mechanical alternatives",
      "detail": "Report measured savings. Call the `runtime` tool with action `savings` and relay: sessions counted, dollars spent, and the savings ledger (compression, decision extraction, mechanical alternatives) with token and cost totals.\n\nOnly report measured numbers. Do not estimate savings that were not logged."
    },
    {
      "id": "route",
      "label": "Route",
      "description": "Model and effort recommendation before spending tokens",
      "detail": "Recommend how to route the next request. Call the `runtime` tool with action `route` and relay the recommendation: model tier and effort (standard, reasoning, high) based on session health and fill.\n\nApply the recommendation to the next request. Note the reasoning in one line so the choice is auditable."
    }
  ],
  "tools": [
    "bash",
    "runtime"
  ]
}

export default spec

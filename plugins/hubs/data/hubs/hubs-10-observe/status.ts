import { HubSubcommandSpec } from "../../hub-data"

const spec: HubSubcommandSpec = {
  "label": "status",
  "description": "Runtime status: live health, feature flags, or per-component token breakdown",
  "reminder": "Pick a status view.",
  "inline": true,
  "detailedDescription": "Runtime status: live health, feature flags, or per-component token breakdown\n\nThis subcommand has modes. The user picks one with --mode <id>. When the payload has needsMode: true, ask the user which mode to run with the question tool, one option per entry in modes (label and description), then continue. Follow only the procedure in modeDetail. If modifiers are listed, offer them the same way and follow modifierDetails.\n\nModes:\n- live: Live context health, fill %, tool count, quality grade\n- flags: List runtime feature flags and their current values\n- breakdown: Per-component token breakdown for the session",
  "modes": [
    {
      "id": "live",
      "label": "Live health",
      "description": "Live context health, fill %, tool count, quality grade",
      "detail": "Report the current session's runtime status. Call the `runtime` tool with action `status` and relay its output: quality score and grade, resource health, fill percent, tool calls, requests, tokens per request, efficiency, and any fill, tool-count, or regime warnings.\n\nThis is a status read, not a fix. Use token-use-audit for a guided audit and token-use-report for a per-component breakdown."
    },
    {
      "id": "flags",
      "label": "Feature flags",
      "description": "List runtime feature flags and their current values",
      "detail": "List the runtime feature flags and whether each is on. Call the `runtime` tool with action `config` and relay the table. Flags cover prompt precision, anti-duplication, single-concern, quick routing, pre-computation, mechanical alternatives, project-tool promotion, memory, and keep-warm.\n\nFlag changes are environment variables, not repo edits: report the variable name so the user sets it in their shell or project env."
    },
    {
      "id": "breakdown",
      "label": "Token breakdown",
      "description": "Per-component token breakdown for the session",
      "detail": "Break token use down by component. Call the `runtime` tool with action `report` and relay: stale reads, bloated results, decision density, agent efficiency, and absolute waste. Name the largest contributor first and give one concrete reduction."
    }
  ],
  "tools": [
    "bash",
    "runtime"
  ],
  "relatedSkills": [
    "vectorize-context"
  ]
}

export default spec

import { HubDefinition } from "./hub-data"
import { subcommands } from "./hubs/hubs-06-run"

const hub: HubDefinition = {
  name: "hubs-06-run",
  description: "Phase 6. Run agent loops, swarms, pipelines and panels",
  stateDir: "orchestration",
  subcommands,
}

export default hub

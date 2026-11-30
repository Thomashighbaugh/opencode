import { HubDefinition } from "./hub-data"
import { subcommands } from "./hubs/hubs-03-think"

const hub: HubDefinition = {
  name: "hubs-03-think",
  description: "Phase 3. Ideate, specify, model, plan and challenge before building",
  stateDir: "ideation",
  subcommands,
}

export default hub

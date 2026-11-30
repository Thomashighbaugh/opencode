import { HubDefinition } from "./hub-data"
import { subcommands } from "./hubs/hubs-10-observe"

const hub: HubDefinition = {
  name: "hubs-10-observe",
  description: "Phase 10. Observe runtime health, token use and sandbox policy",
  stateDir: "",
  subcommands,
}

export default hub

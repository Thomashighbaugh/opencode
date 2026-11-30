import { HubDefinition } from "./hub-data"
import { subcommands } from "./hubs/hubs-09-write"

const hub: HubDefinition = {
  name: "hubs-09-write",
  description: "Phase 9. Write documentation and copy",
  stateDir: "",
  subcommands,
}

export default hub

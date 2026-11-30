import { HubDefinition } from "./hub-data"
import { subcommands } from "./hubs/hubs-04-build"

const hub: HubDefinition = {
  name: "hubs-04-build",
  description: "Phase 4. Implement, refactor, architect and optimize code",
  stateDir: "",
  subcommands,
}

export default hub

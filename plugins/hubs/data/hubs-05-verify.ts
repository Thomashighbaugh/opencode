import { HubDefinition } from "./hub-data"
import { subcommands } from "./hubs/hubs-05-verify"

const hub: HubDefinition = {
  name: "hubs-05-verify",
  description: "Phase 5. Review, audit, test, debug and clean up",
  stateDir: "",
  subcommands,
}

export default hub

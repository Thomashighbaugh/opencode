import { HubDefinition } from "./hub-data"
import { subcommands } from "./hubs/hubs-00-bootstrap"

const hub: HubDefinition = {
  name: "hubs-00-bootstrap",
  description: "Phase 0. Set up, map, refresh, migrate and diagnose a project's configuration",
  stateDir: "init",
  subcommands,
}

export default hub

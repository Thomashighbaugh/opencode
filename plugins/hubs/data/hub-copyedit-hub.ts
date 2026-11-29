import { HubDefinition } from "./hub-data"
import { subcommands } from "./hubs/copyedit-hub"

// `/copyedit-hub` — writing, documentation, and copy editing.
//
// Split out of knowledge-hub and git-hub because "writing" is a different job
// from "retrieve durable context" and from "operate git". Knowledge-hub keeps
// capture/recall/vectorize; git-hub keeps commit/pr/release. Everything that
// produces or repairs prose lives here, including the copy filters that were
// previously reachable only as skills.
const hub: HubDefinition = {
  name: "copyedit-hub",
  description: "Writing and editing — docs, READMEs, changelogs, copy, naming",
  stateDir: "",
  subcommands,
}

export default hub

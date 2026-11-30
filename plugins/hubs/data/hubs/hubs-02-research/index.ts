import { HubSubcommand } from "../../hub-data"
import s0 from "./codebase"
import s1 from "./data"
import s2 from "./evaluate"
import s3 from "./lookup"
import s4 from "./web"

export const specs = [s0, s1, s2, s3, s4]

export const subcommands: HubSubcommand[] = specs.map(s => ({
  label: s.label, description: s.description, reminder: s.reminder,
  skill: s.skill, agent: s.agent, command: s.command, inline: s.inline, phases: s.phases
}))

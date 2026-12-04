import { HubSubcommand } from "../../hub-data"
import s0 from "./constitution"
import s1 from "./doctor"
import s2 from "./map"
import s3 from "./migrate"
import s4 from "./refresh"
import s5 from "./reset"
import s6 from "./setup"
import s7 from "./graph"

export const specs = [s0, s1, s2, s3, s4, s5, s6, s7]

export const subcommands: HubSubcommand[] = specs.map(s => ({
  label: s.label, description: s.description, reminder: s.reminder,
  skill: s.skill, agent: s.agent, command: s.command, inline: s.inline, phases: s.phases
}))

import { HubSubcommand } from "../../hub-data"
import s0 from "./copy"
import s1 from "./docs"

export const specs = [s0, s1]

export const subcommands: HubSubcommand[] = specs.map(s => ({
  label: s.label, description: s.description, reminder: s.reminder,
  skill: s.skill, agent: s.agent, command: s.command, inline: s.inline, phases: s.phases
}))

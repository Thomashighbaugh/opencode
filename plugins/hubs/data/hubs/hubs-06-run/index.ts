import { HubSubcommand } from "../../hub-data"
import s0 from "./delegate"
import s1 from "./loop"
import s2 from "./panel"
import s3 from "./pipeline"
import s4 from "./swarm"

export const specs = [s0, s1, s2, s3, s4]

export const subcommands: HubSubcommand[] = specs.map(s => ({
  label: s.label, description: s.description, reminder: s.reminder,
  skill: s.skill, agent: s.agent, command: s.command, inline: s.inline, phases: s.phases
}))

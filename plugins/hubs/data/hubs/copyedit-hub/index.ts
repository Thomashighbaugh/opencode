import { HubSubcommand } from "../../hub-data"
import s0 from "./agents-md"
import s1 from "./changelog"
import s2 from "./comms"
import s3 from "./copywrite"
import s4 from "./docs"
import s5 from "./humanize"
import s6 from "./naming"
import s7 from "./readme"
import s8 from "./readme-craft"
import s9 from "./voice"
import s10 from "./writer"

export const specs = [s0, s1, s2, s3, s4, s5, s6, s7, s8, s9, s10]

export const subcommands: HubSubcommand[] = specs.map(s => ({
  label: s.label, description: s.description, reminder: s.reminder,
  skill: s.skill, agent: s.agent, command: s.command, inline: s.inline, phases: s.phases
}))

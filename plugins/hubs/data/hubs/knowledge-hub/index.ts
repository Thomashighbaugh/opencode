import { HubSubcommand } from "../../hub-data"
import s0 from "./capture"
import s1 from "./compact"
import s2 from "./compress"
import s3 from "./consolidate-telemetry"
import s4 from "./consume"
import s5 from "./context"
import s6 from "./context-audit"
import s7 from "./diff"
import s8 from "./expand"
import s9 from "./export"
import s10 from "./graph"
import s11 from "./memory"
import s12 from "./prune"
import s13 from "./recall"
import s14 from "./resume-memory"
import s15 from "./resume-memory-lean"
import s16 from "./secondbrain"
import s17 from "./session"
import s18 from "./vectorize"
import s19 from "./yt-transcript"

export const specs = [s0, s1, s2, s3, s4, s5, s6, s7, s8, s9, s10, s11, s12, s13, s14, s15, s16, s17, s18, s19]

export const subcommands: HubSubcommand[] = specs.map(s => ({
  label: s.label, description: s.description, reminder: s.reminder,
  skill: s.skill, agent: s.agent, command: s.command, inline: s.inline, phases: s.phases
}))

import { HubSubcommandSpec } from "../../hub-data"

import { TOOLS_LOADSKILL_BASH } from "../shared-spec-fragments"
const spec: HubSubcommandSpec = {
  label: "humanize",
  description: "Strip AI tells from existing text so it reads human-written",
  reminder: "Remove AI writing signals from text.",
  skill: "humanizer",

  detailedDescription: `Rewrites text that reads machine-made so it reads human-written, using the humanizer skill. Built on Wikipedia's "Signs of AI writing" catalogue, it finds and removes:

- Throat-clearing openers and meta-commentary ("Here's the thing", "Let me walk you through").
- Binary contrasts and negative listings ("Not X, but Y", "It isn't A. It's B.").
- Dramatic fragmentation and one-line punch paragraphs.
- Inflated vocabulary (delve, tapestry, robust, seamless, pivotal) and clustered intensifiers.
- Narrator-from-a-distance voice, false agency, and passive constructions that hide the actor.
- Uniform sentence rhythm that survives every rule above.

It removes; it does not restructure your argument or invent specifics. If a claim needs a number the source does not supply, it flags the gap rather than filling it.

Use on a draft that has already been generated, or on any prose that reads generic. For copy and UI text specifically, use \`copywrite\`.`,

  tools: TOOLS_LOADSKILL_BASH,
  rules: ["writing-style"],
  relatedSkills: ["antislop-copywriting"],
  examples: [
    { input: "/copyedit-hub humanize the draft in docs/intro.md", approach: "Rewrites in place: cuts the opener and closer, unpacks the participle stack, replaces 'leverage' with 'use', varies sentence length, keeps every factual claim." },
  ],
  warnings: ["Rewrites prose, not code or config. Review the diff on anything published."],
}

export default spec

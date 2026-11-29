export type Config = {
  precisePrompts: boolean
  antiDuplication: boolean
  singleConcern: boolean
  quickRouting: boolean
  preComputation: boolean
  cutExploreAgent: boolean
  nudgeDelivery: "inject"
  preferFewerLargerRequests: boolean
  mechanicalAlternatives: boolean
  promoteToProjectTooling: boolean
  preferTypeScriptOverPython: boolean
}

export function config(env = process.env): Config {
  const flag = (key: string, fallback: boolean) => {
    const raw = env[key]
    if (!raw) return fallback
    return raw.toLowerCase() !== "false"
  }
  return {
    precisePrompts: flag("HUBS_PRECISE_PROMPTS", true),
    antiDuplication: flag("HUBS_ANTI_DUPLICATION", true),
    singleConcern: flag("HUBS_SINGLE_CONCERN", true),
    quickRouting: flag("HUBS_QUICK_ROUTING", true),
    preComputation: flag("HUBS_PRE_COMPUTATION", true),
    cutExploreAgent: flag("HUBS_CUT_EXPLORE_AGENT", true),
    nudgeDelivery: "inject",
    preferFewerLargerRequests: flag("HUBS_PREFER_FEWER_LARGER_REQUESTS", true),
    mechanicalAlternatives: flag("HUBS_MECHANICAL_ALTERNATIVES", true),
    promoteToProjectTooling: flag("HUBS_PROMOTE_TO_PROJECT_TOOLING", true),
    preferTypeScriptOverPython: flag("HUBS_PREFER_TYPESCRIPT_OVER_PYTHON", true),
  }
}

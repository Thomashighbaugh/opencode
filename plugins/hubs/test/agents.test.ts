import { describe, expect, test } from "bun:test"

import { agentsRoot, loadVendoredAgents, parseAgent, registerAgents } from "../src/agents"

const ALL = "\u002a"

describe("agent parsing", () => {
  test("body becomes the system prompt and frontmatter is excluded", () => {
    const spec = parseAgent("demo", "---\ndescription: Demo agent\nmode: primary\nhidden: true\n---\n<Agent_Prompt>\nbody\n</Agent_Prompt>\n")
    expect(spec.description).toBe("Demo agent")
    expect(spec.hidden).toBe(true)
    expect(spec.system).toBe("<Agent_Prompt>\nbody\n</Agent_Prompt>")
    expect(spec.system).not.toContain("description:")
  })

  test("hubs is the only primary agent; the source mode is ignored", () => {
    const source = "---\ndescription: x\nmode: primary\n---\nbody\n"
    expect(parseAgent("hubs", source).mode).toBe("primary")
    expect(parseAgent("executor", source).mode).toBe("subagent")
  })

  test("disallowedTools becomes an edit deny", () => {
    const spec = parseAgent("a", "---\ndescription: x\ndisallowedTools: Write, Edit\n---\nbody\n")
    expect(spec.permissions).toEqual([{ action: "edit", resource: ALL, effect: "deny" }])
  })

  test("permission map: bash to shell, write and edit to one edit rule, task to subagent", () => {
    const spec = parseAgent(
      "a",
      "---\ndescription: x\npermission:\n  bash: ask\n  write: deny\n  edit: deny\n  task: ask\n  runSkillScript: allow\n---\nbody\n",
    )
    expect(spec.permissions).toEqual([
      { action: "shell", resource: ALL, effect: "ask" },
      { action: "edit", resource: ALL, effect: "deny" },
      { action: "subagent", resource: ALL, effect: "ask" },
      { action: "runSkillScript", resource: ALL, effect: "allow" },
    ])
  })

  test("tools map: only false entries become denies, web names are mapped", () => {
    const spec = parseAgent(
      "a",
      "---\ndescription: x\ntemperature: 0.4\ntools:\n  read: true\n  write: false\n  web_search: false\n  bash: true\n---\nbody\n",
    )
    expect(spec.permissions).toEqual([
      { action: "edit", resource: ALL, effect: "deny" },
      { action: "websearch", resource: ALL, effect: "deny" },
    ])
  })

  test("native permissions array: flow maps keep their resources and order", () => {
    const spec = parseAgent(
      "a",
      '---\ndescription: x\npermissions:\n  - { action: shell, resource: "rm -rf *", effect: ask }\n  - { action: edit, resource: "*", effect: deny }\n---\nbody\n',
    )
    expect(spec.permissions).toEqual([
      { action: "shell", resource: "rm -rf *", effect: "ask" },
      { action: "edit", resource: ALL, effect: "deny" },
    ])
  })

  test("native permissions array: block entries parse action/resource/effect", () => {
    const spec = parseAgent(
      "a",
      '---\ndescription: x\npermissions:\n  - action: shell\n    resource: "*"\n    effect: deny\n---\nbody\n',
    )
    expect(spec.permissions).toEqual([{ action: "shell", resource: ALL, effect: "deny" }])
  })

  test("a file with no frontmatter keeps its whole text as the system prompt", () => {
    const spec = parseAgent("a", "plain body")
    expect(spec.system).toBe("plain body")
    expect(spec.permissions).toEqual([])
  })
})

describe("registration", () => {
  test("registerAgents creates each agent through editor.update", () => {
    const store: Record<string, any> = {}
    const editor = {
      update(id: string, fn: (agent: any) => void) {
        const agent = store[id] ?? {}
        fn(agent)
        store[id] = agent
      },
    }
    const ids = registerAgents(editor, [
      { id: "one", path: "one.md", content: "---\ndescription: First\nhidden: true\ndisallowedTools: Edit\n---\nPrompt one\n" },
    ])
    expect(ids).toEqual(["one"])
    expect(store.one.description).toBe("First")
    expect(store.one.mode).toBe("subagent")
    expect(store.one.hidden).toBe(true)
    expect(store.one.system).toBe("Prompt one")
    expect(store.one.permissions).toEqual([{ action: "edit", resource: ALL, effect: "deny" }])
  })

  test("every bundled agent parses with a description and a prompt", () => {
    const agents = loadVendoredAgents()
    expect(agents.length).toBeGreaterThan(0)
    expect(agentsRoot()).toContain("data/agents")
    for (const agent of agents) {
      const spec = parseAgent(agent.id, agent.content)
      expect(spec.description.length, agent.id).toBeGreaterThan(0)
      expect(spec.system, agent.id).toContain("<Agent_Prompt>")
      expect(spec.mode, agent.id).toBe(agent.id === "hubs" ? "primary" : "subagent")
    }
  })
})

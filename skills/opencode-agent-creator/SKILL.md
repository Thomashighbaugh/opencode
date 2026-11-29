---
name: opencode-agent-creator
description: Create specialized OpenCode agents with proper configuration for primary agents and subagents. Use when creating reusable agent profiles.
level: 3
license: MIT
---

# OpenCode Agent Creator

Use this skill when creating OpenCode agents - specialized AI assistants configured for specific tasks and workflows.

## When to Use

Use this skill when the user wants to:
- Create new OpenCode agents (primary or subagent)
- Configure specialized AI assistants for specific tasks
- Set up agents with custom prompts, models, and tool access
- Define agent permissions and behaviors

## Agent Types

### Primary Agents
Main assistants you interact with directly. Users can cycle through them using **Tab** key or the `switch_agent` keybind.

**Built-in examples:**
- **Build**: Full development with all tools enabled
- **Plan**: Analysis and planning with restricted permissions

### Subagents
Specialized assistants invoked by primary agents or manually via `@mention`. Used for specific tasks.

**Built-in examples:**
- **General**: Multi-step tasks with full tool access (except todo)
- **Explore**: Fast, read-only codebase exploration

## Agent Structure

OpenCode agents can be defined in two ways:

### 1. Markdown Files (Recommended)

Create `.md` files in:
- **Global**: `~/.config/opencode/agents/`
- **Per-project**: `.opencode/agents/`

**Format:**
```markdown
---
description: Brief description of agent purpose
mode: primary|subagent|all
# model: intentionally omitted — this config pins no models
temperature: 0.0-1.0 (optional)
maxSteps: number (optional)
tools:
  write: true|false
  edit: true|false
  bash: true|false
permission:
  edit: allow|ask|deny
  bash:
    "*": allow|ask|deny
    "specific command": allow|ask|deny
  webfetch: allow|ask|deny
  task:
    "*": allow|ask|deny
    "agent-name": allow|ask|deny
hidden: true|false (optional, for subagents)
disable: true|false (optional)
---

System prompt content here.
Define the agent's purpose, behavior, and guidelines.
```

**Filename becomes agent name**: `code-reviewer.md` → `code-reviewer` agent

### 2. JSON Configuration

Add to `opencode.jsonc`:

```jsonc
{
  "$schema": "https://opencode.ai/config.json",
  "agents": {
    "agent-name": {
      "description": "Brief description",
      "mode": "primary",
      "system": "{file:./prompts/agent.txt}",
      "steps": 10,
      // Base policy already allows everything; only list rules that restrict.
      "permissions": [
        { "action": "shell", "resource": "*", "effect": "ask" },
        { "action": "shell", "resource": "git status", "effect": "allow" }
      ]
    }
  }
}
```

## Configuration Options

### Required
- **`description`**: Brief description of agent's purpose and when to use it

### Mode
- **`mode`**: `"primary"`, `"subagent"`, or `"all"` (default: `"all"`)
  - `primary`: User-facing agent, switchable via Tab
  - `subagent`: Invoked by other agents or via @mention
  - `all`: Can be used as both

### Optional
- **`system`**: Custom system prompt (inline or `{file:path}`). V1 called this `prompt`.
- **`model`**: Override default model (format: `provider/model-id`)
- **`steps`**: Maximum agentic iterations before a text-only response. V1 called this `maxSteps`.
- **`disabled`**: Set `true` to disable the agent. V1 called this `disable`.
- **`hidden`**: Hide a subagent from @mention autocomplete (subagents only). Hidden agents stay dispatchable by name.
- **`color`**: Hex color (`#rrggbb`) for the agent's label
- **`request`**: Provider passthrough — `headers` and `body`
- **`permissions`**: Ordered rule array (see below)

There is no `temperature` and no `tools` key in V2. Capability is controlled with
`permissions` rules, not a tool allowlist.

### Permissions

An ordered array of `{action, resource, effect}`. **Last match wins**, and every agent
already starts from this base policy:

```yaml
# implicit, prepended to every agent
- { action: "*", resource: "*", effect: allow }
- { action: read, resource: "*.env", effect: ask }
- { action: read, resource: "*.env.*", effect: ask }
- { action: read, resource: "*.env.example", effect: allow }
```

So only list rules that **restrict**. An allow-all rule is a no-op, so omit it.

```yaml
permissions:
  - { action: edit, resource: "*", effect: ask }
  - { action: shell, resource: "*", effect: ask }
  - { action: shell, resource: git status, effect: allow }
  - { action: shell, resource: "git log*", effect: allow }
  - { action: webfetch, resource: "*", effect: deny }
  - { action: subagent, resource: "*", effect: deny }
  - { action: subagent, resource: "code-*", effect: allow }
```

Effects: `allow` (no approval), `ask` (prompt user), `deny` (block).

V1 action names changed: `bash` to `shell`, `task` to `subagent`, `write`/`patch` to `edit`.
Common actions: `read`, `edit`, `glob`, `grep`, `shell`, `subagent`, `skill`,
`webfetch`, `websearch`, `question`, `execute`, and `<server>_<tool>` for MCP tools.

### Provider-Specific Options

Provider passthrough goes under `request.body`, not at the top level:

```yaml
request:
  body:
    reasoningEffort: high    # OpenAI reasoning models
    textVerbosity: low
```


## Examples

### Documentation Writer

```markdown
---
description: Writes and maintains project documentation
mode: subagent
permissions:
  - { action: shell, resource: "*", effect: deny }
---

You are a technical writer. Create clear, comprehensive documentation.

Focus on:
- Clear explanations
- Proper structure
- Code examples
- User-friendly language
```

### Security Auditor

```markdown
---
description: Performs security audits and identifies vulnerabilities
mode: subagent
permissions:
  - { action: edit, resource: "*", effect: deny }
  - { action: shell, resource: "*", effect: deny }
---

You are a security expert. Focus on identifying potential security issues.

Look for:
- Input validation vulnerabilities
- Authentication and authorization flaws
- Data exposure risks
- Dependency vulnerabilities
- Configuration security issues
```

### Code Reviewer

```markdown
---
description: Reviews code for best practices and potential issues
mode: subagent
permissions:
  - { action: edit, resource: "*", effect: deny }
  - { action: shell, resource: "*", effect: ask }
  - { action: shell, resource: git diff, effect: allow }
  - { action: shell, resource: "git log*", effect: allow }
---

You are a code reviewer. Focus on security, performance, and maintainability.

Review checklist:
1. Code quality and best practices
2. Potential bugs and edge cases
3. Performance implications
4. Security considerations

Provide constructive feedback without making direct changes.
```

### Debug Agent

```markdown
---
description: Focused debugging with investigation tools
mode: primary
permissions:
  - { action: edit, resource: "*", effect: ask }
---

You are a debugging specialist. Systematically investigate issues.

Approach:
1. Reproduce the issue
2. Gather relevant logs and context
3. Identify root cause
4. Suggest minimal fix
5. Recommend preventive measures
```

### Deep Thinker (Reasoning Model)

```markdown
---
description: High-effort reasoning for complex problems
mode: subagent
steps: 20
request:
  body:
    reasoningEffort: high
    textVerbosity: low
---

You solve complex problems with deep reasoning.

For each problem:
1. Break down into components
2. Analyze dependencies
3. Consider edge cases
4. Propose robust solutions
5. Validate approach
```

## Best Practices

1. **Clear descriptions**: Help users and agents understand when to invoke
2. **Appropriate mode**: Choose `primary` for main work, `subagent` for specialized tasks
3. **Restrict, don't allowlist**: the base policy allows everything, so write only `deny`/`ask` rules
4. **Permission granularity**: Use `ask` for risky operations, and re-`allow` the specific safe commands
5. **Prompt clarity**: Be specific about agent's role and constraints
7. **File location**:
   - Global: General-purpose agents across projects
   - Project: Project-specific workflows and conventions

## Implementation Steps

When creating an agent:

1. **Determine scope**:
   - Primary agent for main workflows
   - Subagent for specialized tasks

2. **Choose location**:
   - Global (`~/.config/opencode/agents/`) for reusable agents
   - Project (`.opencode/agents/`) for project-specific agents

3. **Define configuration**:
   - Required: `description`, `mode`
   - Optional: `model`, `temperature`, `maxSteps`, `tools`, `permission`

4. **Write system prompt**:
   - Clear role definition
   - Specific guidelines and constraints
   - Expected behaviors

5. **Test the agent**:
   - For primary: Switch to it with Tab
   - For subagent: Invoke with `@agent-name` or let primary agents use it

6. **Refine**:
   - Adjust temperature based on output quality
   - Fine-tune permissions based on usage
   - Update prompt for better results

## Usage

### Primary Agents
- Press **Tab** to cycle through primary agents
- Or use configured `switch_agent` keybind

### Subagents
- **Automatic**: Primary agents invoke based on descriptions
- **Manual**: `@agent-name message` to invoke directly
- **Navigation**: `<Leader>+Right/Left` to switch between parent/child sessions

## Interactive Creation

Use the built-in command:
```bash
opencode agent create
```

This will:
1. Ask for agent location (global/project)
2. Request description
3. Generate system prompt and identifier
4. Let you select tools
5. Create markdown file with configuration

## Notes

- Markdown filename determines agent name
- Custom agents can work alongside built-in agents
- Agent changes require OpenCode restart
- Model format: `provider/model-id` (e.g., `ollama/glm-5.2:cloud`)
- Hidden subagents (`hidden: true`) don't appear in autocomplete but can still be invoked programmatically
- Task permissions control which subagents an agent can invoke
- Documentation: https://opencode.ai/docs/agents/

## PRPM Integration (Agent Publishing)

### Package Manifest (prpm.json)
```json
{
  "name": "@username/my-agent",
  "version": "1.0.0",
  "description": "My OpenCode agent",
  "format": "opencode",
  "subtype": "agent",
  "files": [".opencode/agent/my-agent.md"],
  "tags": ["opencode", "agent", "development"]
}
```

### Installation
```bash
# Install from registry
prpm install @username/agent-name --format opencode

# Installs to: .opencode/agent/<agent-name>.md
```

### Publishing
```bash
prpm publish
```

## Navigation & Usage

- **Tab key**: Switch between primary agents
- **@ mention**: Invoke subagents (e.g., `@code-reviewer check this function`)
- **<Leader>+Right/Left**: Navigate parent/child sessions

## Related Skills

- `custom-agent-definitions` — Agent patterns for Claude Code (context forking, allowed/disallowed tools)
- `opencode-config-workflow` — Methodology for API-efficient config management

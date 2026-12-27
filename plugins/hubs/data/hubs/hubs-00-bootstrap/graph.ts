import { HubSubcommandSpec } from "../../hub-data"

const spec: HubSubcommandSpec = {
  label: "graph",
  description: "Build, query, or inspect the project knowledge graph",
  reminder: "Build after setup/refresh; query it for structure, impact, and paths.",
  inline: true,

  detailedDescription: `The project knowledge graph lives at \`.opencode/state/vector/graph.db\` and is derived from
\`.opencode/context/\`, \`AGENTS.md\`, the rule files, and the hub spec registry. It is rebuildable, so
building it never risks data.

Use the graph skill's own script. In this config that is
\`plugins/hubs/data/skills/graph-context/scripts/graph.ts\`; in a provisioned project it is
\`.opencode/skills/graph-context/scripts/graph.ts\`.

## Actions

| Action | Command | Use |
|---|---|---|
| Build | \`node <graph-skill>/scripts/graph.ts build --dir .\` | Create or refresh the graph (incremental) |
| Stats | \`node <graph-skill>/scripts/graph.ts stats --dir .\` | Node/edge counts by type |
| Query | \`node <graph-skill>/scripts/graph.ts query "<text>" --dir .\` | Hybrid semantic search |
| Node | \`node <graph-skill>/scripts/graph.ts node <id> --dir .\` | Inspect one node |
| Neighbors | \`node <graph-skill>/scripts/graph.ts neighbors <id> --dir .\` | What touches this node |
| Impact | \`node <graph-skill>/scripts/graph.ts impact <id> --dir .\` | What depends on this node |
| Path | \`node <graph-skill>/scripts/graph.ts path <from> <to> --dir .\` | Shortest connection |

The same operations are available through the \`graphQuery\` tool when the session has it registered.

## Build rules

- Run \`build\` after setup, refresh, a large file move, or a context rewrite. The build is
  incremental by mtime, so an unchanged tree is cheap.
- The build also ensures the code store: it runs the vectorize-context code indexing
  (bundled, non-interactive) so \`code.db\` is populated before the code backfill reads it.
  No separate vectorize step is needed.
- Then run \`stats\` and report nodes and edges. A graph with zero nodes after a non-empty context
  means the build did not run, not that the project is empty.
- Never run the build inside a test that asserts on graph contents; rebuild first, assert second.

## Relationship to setup and refresh

\`setup\` runs this build at the end of every mode, so a new project starts with a graph.
\`refresh\` runs it after the phase set, so a changed codebase or context is reflected. This
subcommand is the explicit entry point for both, and for manual rebuilds.`,

  tools: ["bash", "graphQuery"],
  relatedSkills: ["graph-context", "graph-thinking"],

  examples: [
    {
      input: "/hubs-00-bootstrap graph",
      approach:
        "Builds the graph, then reports stats: node and edge counts by type, and any node with no edge.",
    },
    {
      input: "/hubs-00-bootstrap graph --mode impact (node skill:graph-context)",
      approach:
        "Runs impact on the node, listing the subcommands and files that depend on it, then suggests which rebuild or test would catch a break.",
    },
  ],

  warnings: [
    "The build command path differs by install: plugins/hubs/data/skills/graph-context here, .opencode/skills/graph-context in a provisioned project.",
    "A zero-node graph after a non-empty context means the build was skipped or the context directory is wrong. Check the path before reporting an empty project.",
  ],
}

export default spec

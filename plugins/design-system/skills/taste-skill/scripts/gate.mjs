#!/usr/bin/env node
// Shim: the single implementation lives at plugins/design-system/scripts/taste-skill/gate.mjs
//
// Two callers resolve different paths and both must keep working:
//   plugins/design-system/src/actions.ts  -> <PLUGIN_DIR>/scripts/taste-skill/gate.mjs
//   plugins/design-system/skills/taste-skill/SKILL.md -> <skill>/scripts/gate.mjs
// Keeping a byte-identical second copy drifted once already; import the real one.
import "../../../scripts/taste-skill/gate.mjs";

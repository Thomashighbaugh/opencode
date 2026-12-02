---
name: 00-typescript-conventions
description: TypeScript and module conventions for the OpenCode configuration repo.
---

# TypeScript Conventions

Everything here is TypeScript executed directly by Bun or by the OpenCode host. There is no `tsc` build step and no emitted output.

## Modules

- ES modules throughout. `export` / `import`, never `require` outside of Bun's interop.
- Plugin entry files (`plugins/*/index.ts`) export a default object of shape `{ id, setup(ctx) }`.
- Everything else uses named exports. A module with one job exports one function.
- Relative imports may omit the extension (`"./src/core"`) or carry it (`"./runtime/index.ts"`). Match the surrounding file.

## Formatting

- 2-space indentation, which is what the majority of `plugins/`, `tools/` and `tests/` use.
- No semicolons at line ends.
- Double quotes in imports; either quote style inside expressions. Match the file you are editing rather than reformatting it.
- Keep lines under ~120 characters.

## Types

- Prefer `interface` for object shapes passed across module boundaries, `type` for unions and aliases.
- Shared shapes live in `types/` or next to their producer, not in a central barrel file.
- `any` is acceptable at host boundaries (`ctx: any`, OpenTUI render props) where the host types are unstable. Do not widen internal types to `any` to silence an error.

## Errors

- Throw `Error` with a message naming the failing operation.
- Catch only what you can act on; let unexpected errors surface.
- Never swallow an error silently in a plugin hook. Log or rethrow.

## Imports of JSON and assets

- JSON is imported with `import data from "./x.json"` or read with `fs`. Use `jsonc-parser` for any file that may contain comments (`opencode.jsonc`).

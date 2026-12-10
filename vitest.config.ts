import { defineConfig } from "vitest/config"

export default defineConfig({
  test: {
    globals: true,
    include: ["tests/**/*.test.ts"],
    // The default 5s is too tight for anything that touches the vector or graph
    // subsystem: a cold retriever pays ~6.6s of ONNX model load in a child
    // process. A test that exercises it fails on the timeout rather than on its
    // assertion, which reads as "retrieval is broken" when it is merely slow.
    testTimeout: 60_000,
    hookTimeout: 60_000,
    coverage: {
      provider: "v8",
      reporter: ["text-summary", "text"],
      include: ["plugins/**/*.ts", "tools/*.ts", "skills/*/scripts/**/*.ts"],
      exclude: ["**/node_modules/**", "**/*.test.ts", "**/test/**", "**/examples/**"],
      // Floors set just under the measured baseline on 2026-12-09 (18.86 stmts,
      // 15.49 branches, 22.52 funcs, 19.4 lines) for the scope above. Raise as
      // coverage grows; the point is to catch regression, not to flatter the number.
      // CI runs on a fresh clone with no .opencode/state graph, so 13 tests skip
      // and it measures 15.98 stmts / 16.4 lines. Floors sit under that, low
      // enough to survive environment differences and high enough to catch a
      // real regression. Raise as coverage grows.
      thresholds: {
        statements: 15,
        branches: 12,
        functions: 18,
        lines: 15
      }
    }
  }
})

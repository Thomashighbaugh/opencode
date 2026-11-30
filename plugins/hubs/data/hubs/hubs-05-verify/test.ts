import { HubSubcommandSpec } from "../../hub-data"

const spec: HubSubcommandSpec = {
  "label": "test",
  "description": "Testing: strategy, generate tests, TDD, or interactive QA",
  "reminder": "Pick a testing mode.",
  "inline": true,
  "detailedDescription": "Testing: strategy, generate tests, TDD, or interactive QA\n\nThis subcommand has modes. The user picks one with --mode <id>. When the payload has needsMode: true, ask the user which mode to run with the question tool, one option per entry in modes (label and description), then continue. Follow only the procedure in modeDetail. If modifiers are listed, offer them the same way and follow modifierDetails.\n\nModes:\n- strategy: Test strategy specialist — pass instructions directly to @test-engineer\n- generate: Generate comprehensive 8-type test suite\n- tdd: Red-green-refactor loop until every feature has a test\n- qa: Interactive CLI testing specialist — pass instructions directly to @qa-tester",
  "modes": [
    {
      "id": "strategy",
      "label": "Strategy",
      "description": "Test strategy specialist — pass instructions directly to @test-engineer",
      "detail": "Delegates directly to the @test-engineer agent. The remainder of your prompt will be passed as specific instructions to the agent.",
      "agent": "@test-engineer"
    },
    {
      "id": "generate",
      "label": "Generate tests",
      "description": "Generate comprehensive 8-type test suite",
      "detail": "Generates a comprehensive test suite covering 8 test types per unit under test:\n\n1. Happy path — expected input → expected output.\n2. Edge cases — empty, null, max, min, boundary values.\n3. Error cases — invalid input, failures, exceptions.\n4. Integration — interaction with dependencies.\n5. Concurrency — race conditions, ordering (where applicable).\n6. Performance — timing/complexity assertions (where applicable).\n7. Regression — tests for known bugs to prevent recurrence.\n8. Property-based — invariant testing (where applicable).\n\nThe generator reads the code under test, infers its contract, and writes tests for each type. Output goes to the project's test directory following existing conventions.\n\nUse when you need thorough test coverage quickly, especially for critical modules."
    },
    {
      "id": "tdd",
      "label": "TDD",
      "description": "Red-green-refactor loop until every feature has a test",
      "detail": "Strict TDD cycle repeated until the feature is complete:\n\n1. Red: write a test that captures the next requirement. Run it — it MUST fail (the code doesn't exist yet or doesn't handle this case).\n2. Green: write the minimum code to make the test pass. Run it — it MUST pass.\n3. Refactor: clean up the code (extract functions, improve naming, remove duplication) WITHOUT changing behavior. Run tests — they MUST still pass.\n4. Repeat: write the next test for the next requirement.\n\nThe loop continues until all acceptance criteria are covered by passing tests. The orchestrator tracks which requirements are tested and which remain.\n\nUse for features where correctness is critical and the requirements are testable. NOT for exploratory work, UI polish, or tasks where tests can't meaningfully express the requirement."
    },
    {
      "id": "qa",
      "label": "Interactive QA",
      "description": "Interactive CLI testing specialist — pass instructions directly to @qa-tester",
      "detail": "Delegates directly to the @qa-tester agent. The remainder of your prompt will be passed as specific instructions to the agent.",
      "agent": "@qa-tester"
    }
  ],
  "tools": [
    "bash",
    "taskTodos",
    "modeState"
  ],
  "relatedSkills": [
    "vitest",
    "test-coverage-improver",
    "verify"
  ]
}

export default spec

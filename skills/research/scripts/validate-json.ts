#!/usr/bin/env bun
/**
 * validate-json.ts — check that JSON result files cover every field defined in
 * fields.yaml.
 *
 * TypeScript port of the former validate_json.py. Same accepted schema, same
 * required-field semantics, same pass/fail contract:
 *
 *   fields:
 *     <category>:
 *       - { name: ..., description: ..., detail_level: ... }
 *   uncertain: []
 *
 * If ANY field carries an explicit `required:` key, only those marked truthy
 * are required; otherwise every defined field is required. A fields.yaml that
 * does not match the shape fails loudly instead of passing vacuously.
 *
 * Usage:
 *   bun skills/research/scripts/validate-json.ts -f fields.yaml -j results/a.json
 *   bun skills/research/scripts/validate-json.ts -f fields.yaml -d results
 */

import { existsSync, readFileSync, readdirSync, statSync } from "node:fs"
import { basename, join, resolve } from "node:path"
import { load as parseYaml } from "js-yaml"

const CATEGORY_MAPPING: Record<string, string[]> = {
  basic_info: ["basic_info", "Basic Info"],
  technical_features: ["technical_features", "technical_characteristics", "Technical Features"],
  performance_metrics: ["performance_metrics", "performance", "Performance Metrics"],
  milestone_significance: ["milestone_significance", "milestones", "Milestone Significance"],
  business_info: ["business_info", "commercial_info", "Business Info"],
  competition_ecosystem: ["competition_ecosystem", "competition", "Competition Ecosystem"],
  history: ["history", "History"],
  market_positioning: ["market_positioning", "market", "Market Positioning"],
}

const SKIP_KEYS = new Set(["_source_file", "uncertain"])
const LINE = "=".repeat(60)

type FieldDef = { name: string; category: string; required: unknown }

function fail(message: string): never {
  console.error(message)
  process.exit(1)
}

function typeName(value: unknown): string {
  if (value === null || value === undefined) return "None"
  if (Array.isArray(value)) return "list"
  return typeof value === "object" ? "dict" : typeof value
}

function loadFieldsYaml(fieldsPath: string) {
  const data = (parseYaml(readFileSync(fieldsPath, "utf-8")) ?? {}) as Record<string, unknown>
  const fields = data.fields
  if (fields === null || typeof fields !== "object" || Array.isArray(fields)) {
    fail(
      `[ERROR] fields.yaml must use the \`fields: {<category>: [{name, ...}]}\` shape; got ${typeName(fields)}.`,
    )
  }

  const defs: FieldDef[] = []
  for (const [category, list] of Object.entries(fields as Record<string, unknown>)) {
    if (SKIP_KEYS.has(category)) continue
    if (!Array.isArray(list)) {
      fail(`[ERROR] category \`${category}\` must map to a list of field dicts; got ${typeName(list)}.`)
    }
    for (const field of list) {
      if (field && typeof field === "object" && !Array.isArray(field) && "name" in field) {
        const record = field as Record<string, unknown>
        defs.push({
          name: String(record.name),
          category,
          required: "required" in record ? record.required : null,
        })
      } else {
        fail(`[ERROR] field entry under \`${category}\` must be a dict with a \`name\` key; got ${JSON.stringify(field)}.`)
      }
    }
  }

  if (defs.length === 0) {
    fail("[ERROR] fields.yaml parsed zero fields. Ensure at least one category with field dicts.")
  }

  const all = new Set(defs.map((d) => d.name))
  const anyExplicit = defs.some((d) => d.required !== null)
  const required = anyExplicit
    ? new Set(defs.filter((d) => d.required).map((d) => d.name))
    : new Set(all)
  const categories = new Map(defs.map((d) => [d.name, d.category]))
  return { all, required, categories }
}

function extractJsonFields(data: unknown): Set<string> {
  const nestedKeys = new Set(Object.values(CATEGORY_MAPPING).flat())
  const found = new Set<string>()
  const stack: Array<[unknown, boolean]> = [[data, true]]

  while (stack.length) {
    const [obj, isCategoryLevel] = stack.pop()!
    if (Array.isArray(obj)) {
      for (const item of obj) {
        if (item && typeof item === "object" && !Array.isArray(item)) stack.push([item, isCategoryLevel])
      }
      continue
    }
    if (obj && typeof obj === "object") {
      for (const [key, value] of Object.entries(obj as Record<string, unknown>)) {
        if (SKIP_KEYS.has(key)) continue
        if (isCategoryLevel && nestedKeys.has(key)) {
          if (value && typeof value === "object" && !Array.isArray(value)) stack.push([value, true])
          continue
        }
        found.add(key)
      }
    }
  }
  return found
}

type Result = {
  file: string
  total_defined: number
  covered: number
  missing: number
  extra: number
  coverage_rate: number
  missing_required: string[]
  missing_optional: string[]
  missing_by_category: Record<string, string[]>
  extra_fields: string[]
  valid: boolean
}

function validateJson(
  jsonPath: string,
  all: Set<string>,
  required: Set<string>,
  categories: Map<string, string>,
): Result {
  const data = JSON.parse(readFileSync(jsonPath, "utf-8"))
  const jsonFields = extractJsonFields(data)
  const covered = [...all].filter((f) => jsonFields.has(f))
  const missing = [...all].filter((f) => !jsonFields.has(f))
  const extra = [...jsonFields].filter((f) => !all.has(f))
  const missingRequired = missing.filter((f) => required.has(f))
  const missingByCategory: Record<string, string[]> = {}
  for (const field of missing) {
    const category = categories.get(field) ?? "Unknown"
    ;(missingByCategory[category] ??= []).push(field)
  }
  const sortInPlace = (xs: string[]) => xs.sort()
  const sortedByCategory = Object.fromEntries(
    Object.entries(missingByCategory)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([k, v]) => [k, sortInPlace(v)]),
  )

  return {
    file: basename(jsonPath),
    total_defined: all.size,
    covered: covered.length,
    missing: missing.length,
    extra: extra.length,
    coverage_rate: all.size ? (covered.length / all.size) * 100 : 100,
    missing_required: sortInPlace(missingRequired),
    missing_optional: sortInPlace(missing.filter((f) => !required.has(f))),
    missing_by_category: sortedByCategory,
    extra_fields: sortInPlace(extra),
    valid: missingRequired.length === 0,
  }
}

function printResult(result: Result, verbose: boolean) {
  const status = result.valid ? "PASS" : "FAIL"
  console.log(`\n${LINE}`)
  console.log(`[${status}] ${result.file}`)
  console.log(LINE)
  console.log(`Coverage: ${result.coverage_rate.toFixed(1)}% (${result.covered}/${result.total_defined})`)

  if (result.missing_required.length) {
    console.log(`\n[ERROR] Missing required fields (${result.missing_required.length}):`)
    console.log(result.missing_required.map((f) => `  - ${f}`).join("\n"))
  }

  if (verbose && result.missing_optional.length) {
    const required = new Set(result.missing_required)
    console.log(`\n[WARN] Missing optional fields (${result.missing_optional.length}):`)
    for (const category of Object.keys(result.missing_by_category).sort()) {
      const optional = result.missing_by_category[category].filter((f) => !required.has(f))
      if (optional.length) console.log(`  [${category}]: ${optional.join(", ")}`)
    }
  }

  if (verbose && result.extra_fields.length) {
    console.log(`\n[INFO] Extra fields (${result.extra_fields.length}):`)
    console.log(`  ${result.extra_fields.slice(0, 10).join(", ")}`)
    if (result.extra_fields.length > 10) {
      console.log(`  ... and ${result.extra_fields.length - 10} more`)
    }
  }
}

function parseArgs(argv: string[]) {
  const out = { fields: "fields.yaml", json: [] as string[], dir: "results", quiet: false }
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]
    if (arg === "--fields" || arg === "-f") out.fields = argv[++i] ?? out.fields
    else if (arg === "--dir" || arg === "-d") out.dir = argv[++i] ?? out.dir
    else if (arg === "--quiet" || arg === "-q") out.quiet = true
    else if (arg === "--json" || arg === "-j") {
      while (i + 1 < argv.length && !argv[i + 1].startsWith("-")) out.json.push(argv[++i])
    } else if (arg.startsWith("--json=")) out.json.push(...arg.slice("--json=".length).split(","))
    else if (arg.startsWith("--fields=")) out.fields = arg.slice("--fields=".length)
    else if (arg.startsWith("--dir=")) out.dir = arg.slice("--dir=".length)
    else fail(`[ERROR] Unknown argument: ${arg}`)
  }
  return out
}

function main() {
  const args = parseArgs(process.argv.slice(2))
  let fieldsPath = resolve(args.fields)

  if (!existsSync(fieldsPath)) {
    for (const candidate of [join(process.cwd(), "fields.yaml"), join(process.cwd(), "..", "fields.yaml")]) {
      if (existsSync(candidate)) {
        fieldsPath = candidate
        break
      }
    }
  }
  if (!existsSync(fieldsPath)) fail(`[ERROR] fields.yaml not found: ${fieldsPath}`)

  console.log(`Field definition file: ${fieldsPath}`)
  const { all, required, categories } = loadFieldsYaml(fieldsPath)
  console.log(
    `Total fields: ${all.size} (required: ${required.size}, optional: ${all.size - required.size})`,
  )

  const jsonFiles = args.json.length
    ? args.json.map((p) => resolve(p))
    : existsSync(args.dir)
      ? readdirSync(args.dir)
          .filter((f) => f.endsWith(".json"))
          .sort()
          .map((f) => join(resolve(args.dir), f))
      : []

  if (jsonFiles.length === 0) {
    console.log("[WARN] No JSON files found")
    process.exit(0)
  }

  const results: Result[] = []
  for (const jsonPath of jsonFiles) {
    if (!existsSync(jsonPath) || !statSync(jsonPath).isFile()) {
      console.log(`[WARN] File not found: ${jsonPath}`)
      continue
    }
    const result = validateJson(jsonPath, all, required, categories)
    results.push(result)
    printResult(result, !args.quiet)
  }

  const passed = results.filter((r) => r.valid).length
  const average = results.length
    ? results.reduce((sum, r) => sum + r.coverage_rate, 0) / results.length
    : 0

  console.log(`\n${LINE}`)
  console.log("Summary")
  console.log(LINE)
  console.log(`Validation passed: ${passed}/${results.length}`)
  console.log(`Average coverage: ${average.toFixed(1)}%`)
  if (passed < results.length) process.exit(1)
}

main()

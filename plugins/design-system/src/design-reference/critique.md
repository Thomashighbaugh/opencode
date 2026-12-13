# critique: Craft and hierarchy review with an approval bar

Adapted from interface-design by Damola Akinleye (MIT, see LICENSE-interface-design).

Judge by default: report findings and a verdict, and change code only when the user asks. Correct is not crafted. Most generated UI renders, aligns, and does not clash, yet nothing in it was decided. Look for the decisions that were never made: the defaulted typeface, the missing focal point, the monotone layout.

## Procedure, in order

1. Scope and intent. Take the scope from the Scope block design_system prints: the uncommitted UI changes if there are any, otherwise the project's UI. Narrow it only when the user named something; never ask for a target. Read PRODUCT.md and DESIGN.md if present and infer the person, the task, and the intended feel. Review against the design's own intent and mode, not a generic ideal; a deliberately dense terminal does not fail for density. If intent is unknowable, say so and state the assumption.
2. See the whole first. Start the dev command from the Scope block and screenshot the rendered surfaces with the browse tools at the sizes they ship at before reading CSS. Does one thing lead? Does it breathe, or is it a grid of identical boxes? Could it be any other product? Squint: does hierarchy survive, and does anything jump out harshly?
3. Run the lenses one at a time. For each, ask whether it was decided or defaulted.
   - A. Hierarchy (highest value): name the focal element and check that it wins on size, weight, contrast, or isolation; check that the rest is demoted; tell primary, secondary, and metadata apart without reading.
   - B. Typography and color: size, weight, and color together or size alone; a real ratio scale; tightened tracking on large headings; a four-step text ramp; tabular-nums on updating numbers; one motivated accent at about 10%; one hue across surfaces; a palette from the product's world.
   - C. Surfaces and depth: elevation steps of a few points; low-opacity borders; one committed depth strategy; sidebar on the canvas color; concentric nested radii; structure still visible with borders mentally removed.
   - D. Composition and rhythm: uneven, purposeful density; proportions that state a relationship; considered content width.
   - E. States, polish, motion: default, hover, active, focus, disabled on every control; loading, empty, error on data; 44x44px hit areas; motion under 300ms with ease-out, press feedback, origin-aware popovers, only transform and opacity, nothing on keyboard-repeated actions.
   - F. Structure, reuse, content: hand-rolled controls where native elements, a headless primitive, or the project's component exist; duplicated class strings; hardcoded literals over tokens; negative margins, escape-hatch calc(), absolute positioning to dodge flow; every visible string telling one coherent story.
4. Score and filter. Tag each finding:
   - Blocker: the design reads as generic or broken because of it.
   - Should-fix: a real craft gap a design lead would call out, but the screen works.
   - Note: minor; mention once.

   Then drop false positives: taste rather than defect, a bold choice working as intended, anything outside the scope from step 1, anything DESIGN.md ratifies, and lint or format concerns. If you cannot say why a finding costs the user or makes the UI read as generated, cut it. Three findings that matter beat forty nitpicks.
5. Report and verdict. Order: hierarchy and focal point; typography and color; surfaces and composition; states, polish, motion; structure and content. For each finding give what defaulted, why it costs, and the specific fix as a decision, not a patch. End with Score: N blockers, N should-fix, N notes and the verdict. When a render tool is available, show the current and improved versions side by side.

## Approval bar

Passing requires all of these:

- a clear focal point and hierarchy that survives the squint test
- typography with size, weight, and color tiers, not a defaulted face or size-only tiers
- restrained, meaningful color
- quiet layering, findable borders, one depth strategy
- composition with rhythm and proportions that state relationships
- complete states, adequate polish, purposeful short motion
- the project's components and accessible primitives reused, no hand-rolled control a primitive should own
- no structural hacks, coherent content
- not mistakable for generic generated output

Presumptive blockers, unless the author justifies them against intent: no focal point, size-only or defaulted typography, monotone layout, timid or competing accents, harsh or fragmented surfaces, missing states, structural hacks, an inaccessible hand-rolled control. Any one present means not approved.

## Applying fixes

Only when the user asks. Rebuild flagged parts from the decision instead of nudging values: re-derive the focal point, the type tiers, the surface system. Blockers first, then should-fix. Name structural rebuilds that exceed a focused fix as follow-ups.

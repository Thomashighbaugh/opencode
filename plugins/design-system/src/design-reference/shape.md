# shape: Plan the interface before writing code

Adapted from interface-design by Damola Akinleye (MIT, see LICENSE-interface-design).

Planning only: the deliverable is a brief and a direction, not code, unless the user asks to build.

## 1. Intent

Answer three questions in a compact brief:

- Who is the person? Not "users". Where they are when they open this, what they did five minutes ago, what they do next. A teacher at 7am with coffee is not a developer debugging at midnight.
- What must they accomplish? The verb: grade these submissions, find the broken deploy, approve the payment. It decides what leads, what follows, and what hides.
- What should it feel like? In words that constrain: warm like a notebook, cold like a terminal, dense like a trading floor, calm like a reading app. "Clean and modern" constrains nothing.

If the prompt is too vague to answer these, ask one short question. If a responsible assumption is possible, state it and continue.

Intent is systemic. "Warm" means warm surfaces, text, borders, accents, semantic colors, and type, not a warm accent on a cold structure. Every choice of layout, color temperature, typeface, spacing, and hierarchy needs a reason tied to this person and task. "It's common" is not a reason.

## 2. Domain exploration

Produce all four before proposing a direction:

- Domain: 5+ concepts, metaphors, or terms from the product's world. Territory, not features.
- Color world: 5+ colors that exist in the physical version of this space.
- Signature: one visual, structural, or interaction element only this product would have. If you cannot name one, keep exploring.
- Defaults: the 3 obvious choices for this interface type, visual and structural, so you can reject them by name.

Test: remove the product name from the proposal. If a reader cannot tell what it is for, explore further.

## 3. Propose, then ask

    Domain:      [5+ concepts]
    Color world: [5+ colors]
    Signature:   [one element]
    Rejecting:   [default 1] -> [alternative], [default 2] -> [alternative], [default 3] -> [alternative]
    Direction:   [approach that connects the above]
    Focal point: [the one element each key screen is built around]

Ask whether the direction is right when it is ambiguous or costly to change. If a tool that renders HTML or SVG inline is available, show a small specimen in the same message: palette swatches, the type scale in the real face, the elevation steps as stacked cards, the signature as a real component. Reasoning stays in the text; the specimen is visual only.

## 4. Checks before presenting

- Swap test: swap the typeface for the usual one and the layout for a standard template. Wherever nothing would change, you defaulted.
- Squint test: blurred, the hierarchy is still readable and nothing jumps out harshly.
- Signature test: point to five specific places the signature appears. "The overall feel" does not count.
- Token test: read the token names aloud. --ink and --parchment belong to a world; --gray-700 and --surface-2 belong to any project.

## 5. Record

Once the direction is confirmed, record it with design-system design-md and fill in direction, depth strategy, spacing base, type scale ratio, and density. design-system extract fills the tokens and patterns once code exists.

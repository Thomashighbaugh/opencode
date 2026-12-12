# GPT Image Style Prompts

Production prompt contracts for the default path in [default-delivery](./default-delivery.md). A site picks one style. The project supplies palette, accent, headline, and the page subject. This file owns the reusable wording. Do not copy a client's brand name, product metaphor, or hex values into a shared style.

Canvas is 1200×630. The real logo is composited after the crop. The prompt must not ask the model to draw a logo, wordmark, or watermark. Leave one quiet corner for that mark.

## Shared rules

Apply these on every style that renders type:

- Render only the supplied headline and, if provided, one subtitle. Spell them exactly.
- One language on the image. English, or Simplified Chinese. Do not mix them.
- English: the headline dominates the upper left, about 35–45% of the canvas width, bold condensed sans, readable at thumbnail size.
- Chinese: the headline stays short. Do not add ranking lists, category labels, UI field names, slogans, or extra captions. Fill collage panels with imagery, not empty cards.
- Details that are not the headline belong in the picture, not in more text.
- The picture must be about this page. Generic decoration fails the prompt.
- Thumbnail check: the result must still read at about 120×63.

Quality line for collage styles:

```
Museum-grade editorial collage: sharp focal detail, cohesive art direction,
torn-paper layering, subtle halftone grain. Thumbnail-readable. The final
crop must read at exactly 1200×630 landscape.
```

## Editorial collage

Zine cover on textured paper. Torn-paper layers and halftone grain. Off-white or warm cream ground. One project accent. Every panel illustrates this page.

```
High-end editorial paper collage, 1200×630 landscape, like a zine cover.
Textured paper with torn-paper layers and halftone grain. Every visual
illustrates this page's subject. No generic abstract decoration.
Headline, upper left, extra-large bold condensed sans:
  "{headline}"
Optional subtitle, one line, clearly readable: "{subtitle}"
No paragraphs, ranking lists, footnotes, or extra captions.
No logo. Leave {quiet_corner} clear for a real brand mark added later.
```

## Swiss grid

Flat modernist poster. Mostly empty. One accent block.

```
Swiss modernist editorial poster, 1200×630 landscape. Warm off-white paper,
subtle grain, modular grid, about 70% negative space, one high-chroma accent
block. Flat fields. No 3D mockups, stock photos, or glossy gradients.
Large bold sans headline at the upper left, exactly: "{headline}"
Optional subtitle: "{subtitle}"
No watermark. Leave the bottom-right quiet for a real logo added later.
```

## Scene illustration

An illustration of the scene, not a type poster. Readable words are only the UI labels the brief lists.

```
Warm editorial scene illustration, 1200×630 landscape. Cream paper, gentle
shadows, matte flat-3D, subtle grain. The subject is mid-task in a real
setting. A product panel may occupy part of the frame. The project accent
appears only as a small highlight.
Do not render a headline, subtitle, slogan, or caption.
The only readable text is this UI copy, small and exact:
  {ui_labels}
If no labels were supplied, use no readable text. No watermark.
```

## Glass product cover

Keynote slide. Type on the left, one product surface on the right.

```
Premium product share card, 1200×630. Very light ground. A thin accent gradient
along the top edge. Soft glass depth behind the right half: a few frosted
planes, heavily blurred. Left column: small uppercase kicker, then an
extra-bold geometric headline up to two lines, then one grey subtitle.
Right 40%: one large white glass card containing a miniature of this page's
UI, as described in the brief. Crisp spelling, generous whitespace.
No photograph, no faces, no watermark. Keep {quiet_corner} empty.
```

## Pastel flat, no text

Lifestyle illustration. The image carries the story alone.

```
Warm minimal flat illustration, 1200×630. Cream paper, soft rounded tiles,
muted cool accents and one warm highlight, thin dark line work, generous
whitespace, soft shadows. Flat vector only. No 3D, photorealism, neon, or
dark glossy gradients. No text, letters, numbers, logos, or labels.
```

## Flat editorial illustration

One idea, strong type, paper and charcoal, one restrained accent.

```
Refined flat editorial illustration, 1200×630. Warm off-white paper, deep
charcoal, one restrained accent, crisp card silhouettes, generous whitespace.
Headline exactly: "{headline}"
No plastic, neon, stock-photo collage, or invented platform logos.
No logo. The real brand mark is added later.
```

## Photoreal editorial cover

The photograph tells the page's concrete story. One headline, one supporting line.

```
Premium photorealistic editorial cover, 1200×630. Show this page's actual
subject: people, tools, materials, or frames that belong to the story.
One bold thumbnail-readable headline and one short supporting line:
  "{headline}"
  "{subtitle}"
Strong contrast, room to breathe. No generic gradients, empty dashboards,
or unrelated stock. No extra labels. No logo.
```

## Dark data editorial

Charcoal ground, one functional accent, a motif taken from the page's question.

```
Dark data-editorial share card, 1200×630. Deep charcoal ground, off-white
headline, one restrained accent and one functional second color. Express
this page's specific question through credible signals, frames, or charts.
High contrast. Not generic neon. Reserve the bottom-right for a real logo.
Headline exactly: "{headline}"
```

## Dark product editorial

Near-black product surface. One electric accent. No scenery that is not the product.

```
Dark product editorial, 1200×630. Near-black ground, a slightly lighter
surface, crisp light type, one electric accent. Confident and minimal.
No gradients, stock photography, robot clichés, neon cyberpunk, decorative
orbs, or crowded dashboards. Headline exactly: "{headline}"
No logo.
```

## Partnership announcement

Quiet paper poster. The picture is one abstract link between two parties. Type has the open field.

```
Minimal partnership announcement, 1200×630. Warm off-white paper, faint grain.
Right third: one restrained abstract motif of two interlocking arcs in two
declared colors, joined by a thin connector. Left two thirds stay open.
Bold geometric headline in the dark ink: "{headline}"
No logos, faces, UI cards, charts, or payment-instrument imagery.
Flat matte poster. No heavy gradient, drop shadow, 3D, or collage.
```

## Broadsheet ledger

A newspaper record, not a collage.

```
Financial newspaper front, 1200×630. Warm off-white paper, faint print grain.
No torn paper. Thin and thick rules, column dividers, a small uppercase
eyebrow, a large condensed headline on the left two thirds. Right column: a
small ledger with one row reversed out in the accent. Flat, print-like.
No gradients, photos, or 3D. Headline exactly: "{headline}"
```

## Exchange terminal

A dark market display. One gauge. Mono captions stay small.

```
Dark market-data terminal, 1200×630. Near-black ground, warm paper-white type,
subtle halftone. A thin ticker strip across the top. Center: one ring gauge,
the newest arc in the accent. Bold condensed headline below. Small mono
captions only. No photos, 3D, glassmorphism, or rainbow gradients.
Headline exactly: "{headline}"
```

## Archive filing

One physical record on a desk. Most of the frame is paper.

```
Analog archive still life, 1200×630, flat overhead. One off-white index card
on a warm paper desk: a file tab, a few typewriter lines of dates and amounts,
one accent ink stamp, and a small halftone photograph mounted with photo
corners. Large empty paper around the card. No gradients or glossy 3D.
```

## Round chart

One ink chart. The newest mark is the accent.

```
Minimal data-chart cover, 1200×630. Warm off-white paper, fine grain.
One chart in near-black ink: rising arcs or columns, tiny mono labels on
the marks the brief names, the newest mark thicker and in the accent.
One thick rule at the top. Bold condensed headline above the chart.
Flat and precise. No photos, gradients, or decoration.
Headline exactly: "{headline}"
```

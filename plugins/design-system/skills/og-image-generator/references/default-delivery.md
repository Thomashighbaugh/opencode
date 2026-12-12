# Default Delivery

Use this sequence when the caller has already decided to create a social image. The style catalog, Satori templates, Hybrid, Puppeteer, managed services, and the S/A/B/C page table remain in this skill as secondary options. They are not steps in the default path.

The default canvas is **1200×630 WebP**. Produce another size, including 1200×675, only when the caller asks for that size on this task.

## Steps

1. **Page facts.** For a page that already exists, extract the title, subject, and any text that must appear. For a page being written now, use the brief written with that page. Do not invent a second brief when one of these sources is already present.
2. **Style.** Recommend one style for the whole site, or use the style the caller already chose. A site keeps one default style. Use the GPT Image wording in [style-prompts.md](./style-prompts.md). The project supplies palette, accent, and page subject. A gallery of styles may be added later; until then, do not run the 20-style matrix once per page.
3. **Generate with GPT Image.** This is the default because it renders short text most reliably. The caller supplies the API key (BYOK). An agent with built-in GPT image generation, such as Codex, may produce the raw image directly. Satori, Hybrid, Puppeteer, managed services, and JSON config are secondary; use one only when the caller asks for that method.
4. **Normalize.** Take the provider's raw image and crop it with scale-to-cover to exactly 1200×630. Whether the prompt should describe the edge band that will be cropped depends on the results of the model in use; it is not a fixed rule.
5. **Brand.** After the crop, composite one real brand mark that includes the icon file. `logo` is the icon alone. `lockup` is that same icon plus a deterministic wordmark, still one mark. Do not ask the model to draw a logo, wordmark, or watermark. A text-only wordmark does not satisfy this step.
6. **Existing file.** If the destination file already exists, inspect it and ask the caller whether to replace it. Do not call the provider again until the caller confirms.
7. **Accept.** After crop and brand compositing, review the file with a vision model or by eye. Check that the image is about this page, required text is intact, and the real icon appears once.
8. **Bind.** Do not set `og:image` or `twitter:image` here. That belongs to [marketing-skills](https://github.com/kostja94/marketing-skills).

## What this skill does not store

Project paths, credentials, brand files, and per-page registries stay with the caller. The S/A/B/C table in [content-strategy](./content-strategy.md) is a reference for someone who has not yet decided whether a page needs its own image. It does not block this sequence.

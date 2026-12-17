---
description: 'Apply when writing CSS: naming, nesting, the cascade layer and the custom properties a host page styles the viewer with.'
applyTo: '**/*.css'
---

# CSS conventions

- **snake_case** for class names and custom properties: `.file_places`, `--gooder_pdf_sidebar_width`.
- **Nest** to keep styles scoped and readable ([MDN: CSS nesting](https://developer.mozilla.org/en-US/docs/Web/CSS/Guides/Nesting/Using)). Every rule sits under `.gooder_pdf_viewer`, so nothing leaks into the host page.
- Use type selectors where they are enough (`h2`, `summary`).
- **Semantic names** say what an element is or does (`.highlights`, `.tree`), not where it appears. No BEM (`block__element`, `block--modifier`).
- **Everything sits in the `gooder-pdf-viewer` cascade layer,** PDF.js's styles included, so a host page's unlayered rule always wins whatever its selector. Never write a rule outside it.
- **A value a host may want to change is a custom property,** named `--gooder_pdf_<what>` after the CSS property or the part it sets, declared with its default on `.gooder_pdf_viewer` and listed in the README's Styling table. A colour property takes any CSS colour, so a host can pass its own custom properties; where the viewer needs it translucent it mixes it, `color-mix(in srgb, var(--gooder_pdf_highlight) 18%, transparent)`. A property set on an element above the viewer does not reach it, since the viewer declares every default on itself.
- **No fallback in a `var()`:** every property has its default on the root, so a fallback would only be a second copy that drifts.
- **Never break a word mid-character** (`overflow-wrap: break-word`, `word-break: break-word`). Fix the layout instead; `overflow-wrap: anywhere` is for names that have no spaces.
- **Comments say why,** never restate the rule under them.

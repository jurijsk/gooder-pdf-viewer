---
description: Apply when writing HTML, including the viewer's template, the ready page and the backlog's pages.
applyTo: '**/*.{html,ts}'
---

# HTML conventions

- Use semantic elements (`<section>`, `<nav>`, `<header>`, `<aside>`, `<main>`, `<details>`, `<summary>`) instead of `<div>` and `<span>` where an element has a clear role ([MDN: semantic HTML](https://developer.mozilla.org/en-US/curriculum/core/semantic-html/)).
- Heading levels are sequential: never skip one.
- Prefer native interactive elements (`<button>`, `<a>`, `<details>`) over a `<div>` with a click handler.
- **UI copy is sentence case:** labels, headings, buttons, tabs, placeholders and `aria-label`s capitalise only the first word, proper nouns and acronyms.
- **No two hyphens in a row inside an HTML comment:** the sequence ends or breaks the comment. Write a custom property's name without its leading hyphens there, or rephrase.

## Icons

- **Look in [Fluent UI System Icons](https://github.com/microsoft/fluentui-system-icons) first.** The viewer already uses it for its pins, and one set keeps the icons alike. Take the 16 px regular or filled form from the [`@fluentui/svg-icons`](https://www.npmjs.com/package/@fluentui/svg-icons) package; its catalogue is the package's `icons/` folder.
- **An icon is a mask in the stylesheet, not markup.** Its SVG goes into a `--gooder_pdf_icon_<name>` custom property as a data URL, beside the others in `src/viewer.css`, and the element showing it is an empty `<span class="icon icon_<name>" aria-hidden="true">` that sets `--gooder_pdf_icon`. It takes the text colour, a host page can swap it with one property, and the package gains no dependency.
- **Credit it:** add the icon's name to the Fluent UI row in [THIRD_PARTY_NOTICES.md](../../THIRD_PARTY_NOTICES.md), and the property to the README's Styling table.
- **A button with only an icon** carries its action as `title` and `aria-label`.

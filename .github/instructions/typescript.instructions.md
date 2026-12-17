---
description: Apply when writing or editing any TypeScript file: comment style, naming, control flow and call structure.
applyTo: '**/*.ts'
---

# TypeScript conventions

The TypeScript here is the library in [`src/`](../../src), the ready page in [`page/`](../../page), the tests, and the scripts under [`scripts/`](../../scripts) and [`.meta/scripts/`](../../.meta/scripts).

Whatever `vp fmt` and `vp lint` already enforce mechanically is not restated as prose: run `npm run check` after editing and let the tools catch the rest. The library's own conventions sit on top of these: events are named without an `on` prefix (`place`, `highlights`), and the functions that handle them with it.

## Comment style

A comment that documents a **declaration** — a constant, function, type, interface, class, method, or any other named member — is a JSDoc block (`/** … */`) placed directly above it. Use line comments (`//`) only for what is *not* attached to a declaration: in-body implementation notes, and file-header banners at the top of a module.

```ts
/** Converts a rect in PDF points to fractions of the page as displayed, so a box needs no redraw when the zoom changes. */
export function pageBox(rect: Rect, viewBox: number[], rotation: number): PageBox {
	// A quarter turn swaps the page's width and height.
	const turned = rotation % 180 !== 0;
	…
}
```

This is about *form*, not *frequency* — it does not mean every declaration needs a comment. The rules below decide *whether* one earns its place.

- **The code is the *what*; a comment is the *why*.** The signature, the names and the control flow already say what happens, and they cannot go stale — they are the thing itself. A comment that restates them earns nothing while it is true and lies the moment the code moves under it. Write the reason the code is *this* and not the obvious alternative: the constraint it satisfies, the property it must preserve, the thing that breaks otherwise. A test before keeping a sentence — could a reader have derived it from the code in front of them? If yes, delete it.
- **Only the *why* of the current state.** Not how the code got here: not what it used to do, what was tried first, when it changed, or what a past run measured. A comment that argues with a version the reader cannot see makes them reconstruct a debate instead of understanding a decision. If the history matters, it belongs in a backlog item's details file or in a commit message: places a reader knows to read as a record rather than as fact.
- **No statistics.** No counts, ratios, percentages, sizes or timings from a sample run. Such a number is true of one input on one day; the input changes, the number silently becomes false, and nothing tells the next reader which it is now. Write the **property** the measurement established and why it decides the code, which stays true as long as the code is right. If the number itself must hold, assert it in a test, where a change makes it fail instead of lie.
- **Test-pinned rationale goes in the test, not the source.** If a value or flag exists because a test asserts it, explain it next to that assertion. The urge to explain it in a source comment is the signal to write the test instead.
- **`@param` for the parameter that needs explaining, not for all of them.** Most parameters are answered by their name and type in the signature. When one genuinely needs describing — a flag whose two states have consequences, a value with a contract the type cannot express — give that one a `@param` and leave the rest alone. One `@param` out of four is correct, not incomplete. A `@returns` line is worth reaching for when the return value would otherwise slip by; unlike a parameter, it is not named in the signature.

### A big comment is an extract signal

If a bit of code needs a lot of explaining, that is a sign it should be its own function. A precise name and signature carry most of the explanation on their own, and a short JSDoc adds the rest — better than a large `//` banner narrating a block mid-body. Weigh this case by case, not as an absolute rule.

## Naming

- No one- or two-letter variable names, and no abbreviations (`nb` for "non-blank", `res` for "result") — spell the word out. Two exemptions: an index or cursor (`i`, a loop counter) can stay short, since counting position is all it ever means; and a short inline callback (`.filter((line) => …)`) can too, since its scope is one line. Anything carrying actual data gets a real name.
- camelCase for variables and functions; PascalCase for types, interfaces and classes.
- Don't silence an unused-variable diagnostic by prefixing an identifier with `_`. Use the value, delete the dead code, or restructure so the variable is no longer needed.
- **Name a file after what it contains, never after how the code inside does its job.** `catalogue.ts` holds what a catalogue is and how it is checked, however that is done; a name describing the technique would publish something that is nobody else's business and would need renaming the day the technique changed. When a file grows too big, split it by **subject**, not by method.
- **A file meant to be run rather than imported carries a `-cli` suffix** — it parses `process.argv`, prints, and exits. The suffix tells a reader it is an entry point, not the implementation: the logic it runs lives in ordinary modules it imports. Nothing imports from a `-cli` file.
- **A file name makes sense without its folder.** An editor tab, a search hit and a stack trace show the file name alone, so the name carries the context the folder would: `check-backlog-stages-cli.ts`, not `backlog/check.ts`. The folder groups the files; it does not finish their names.
- **Name a variable after what it *is*, not after what happened to it.** A bare past participle (`parsed`, `formatted`, `fetched`) names an action's residue, not a thing, and leaves the reader asking "parsed *what*?". If the value's type has a name, use that noun. Reach for an adjective-qualified noun only once a scope holds more than one of the same kind and needs to tell them apart.

## Scripts are TypeScript

A script is `.ts`, run by plain `node`, which strips the types itself: no build step. It keeps to erasable syntax (no `enum`, no runtime `namespace`, no constructor parameter properties), uses `import type` for type-only imports, and spells relative imports with `.ts`. Another language is fine where the tool for the job lives there, as `scripts/make-example.py` draws the example PDFs with reportlab; the script's header says what it needs.

## Import our own code, don't spawn it

When one of our files needs what another does, it imports the function, so a change breaks at type-check rather than at run time. A `-cli` file is a thin layer over a module, for a person or an npm script; nothing imports it. Configuration that starts a program, such as Playwright's `webServer`, is a person's shorthand too.

## Prefer plain loops

Prefer plain loops (`for`, `for..of`, `while`) over `.forEach()`. Reach for `.map()` / `.reduce()` / `.filter()` only when the functional form is meaningfully more concise than the loop.

## Return early

Avoid the "arrow code" anti-pattern — wrapping the bulk of a function or loop body inside an `if`. Invert the condition and `return` / `continue` early instead, so the main path stays flat and unindented.

## Declare a constant next to what uses it

A constant or variable lives next to the function that uses it, not hoisted to the top of the file or into a shared constants module — unless it is genuinely shared across several call sites, in which case the shared location is what earns it.

## No absolute paths in committed files

A path baked into a committed file is machine-specific and breaks for everyone else. Resolve paths from the module (`import.meta.url`) or from the repo root, and print them relative. This applies to generated files too: a generator that bakes a local path emits something that must not be committed.

# Agent instructions for this repo

## Responding to the user

- Respond in plain and clear language, following the ISO 24495-1:2023 plain-language standard where it helps. Plain does not mean leaving out technical detail that matters.
- Respond concisely.
- Link everything you name that a link can open: a file, folder, section, function, line or backlog item, so the reader can open it instead of searching for it. This holds wherever you write: a reply, a Markdown file, an HTML page. A backlog item is named by its number and its title, and links to its details file: `[#2 Sidebar: filter places by typing](.meta/backlog/2_sidebar-filter-places-by-typing.html)` ([backlogs.instructions.md](./instructions/backlogs.instructions.md)).
- Don't put checkboxes (`- [ ]`) in a reply: they can't be ticked in a chat. Ask in plain text, or with the question tool. Checkboxes belong in files, such as a backlog item's **Open questions**.

These rules govern every reply, and only replies, except linking, which holds for everything you write.

## What this repo is

`gooder-pdf-viewer`, a public library published to npm: a PDF viewer opened from a catalogue of files, places and views. **It knows no client.** Nothing in it names a project that uses it, or that project's domain, data or vocabulary: not the code, the README, the examples, the fixtures, the tests or the backlog. Examples use neutral, made-up documents and ids. A need that came from one client is written as the general need.

## What is where

**Derived means never read it for a fact:** a derived file is a copy of something else, and a copy can be stale.

| Path | What it holds | Source or derived |
| --- | --- | --- |
| `src/` | The library: catalogue, links, geometry, the Markdown of a place's details, the viewer and its stylesheet | source |
| `page/` | The ready page, built on the mount function | source |
| `schema/` | The catalogue's published JSON schema | source |
| `example/` | Two made-up PDFs and their catalogue, written by `scripts/make-example.py` | derived from the script |
| `tests/` | Unit tests (`*.test.ts`) and browser tests (`e2e/`) | source |
| `scripts/` | Build helpers and the example server | source |
| `dist/` | The built package | **derived**, never committed |
| `.meta/backlog/` | The backlog and its details files | source |
| `.meta/docs/` | Design notes and findings about the library; how to use it is the README | source |
| `.meta/scripts/` | The project's own scripts, such as the backlog check | source |
| `.github/`, `.vscode/` | Agent, editor and tooling configuration | neither |

Everything about the project that is not the library itself lives under `.meta/`, so the repository's root holds only what builds, tests or ships.

## Never write outside this repo without explicit permission

The boundary is this repository's root. Everything above or beside it, sibling repos, the user's home directory, global npm or editor config, is off-limits to any change unless the editor asks for that change, in that place, in so many words.

- **"Change" means any write outside the boundary:** creating, deleting, moving, formatting, staging, committing, installing into another repo's `node_modules`, or linking a package globally.
- **Being obviously right is not permission, and permission does not carry:** it is per repo and per change.
- **Do this instead:** make the change here, then say which files elsewhere would need it and what the edit is, and let the editor decide.

## Backlog

The backlog is [.meta/backlog/backlog.html](../.meta/backlog/backlog.html). **An item is filed only when the editor asks for it.** Something the work leaves for later is said in the reply, and filed only if the editor then asks. How an item is written and settled is [backlogs.instructions.md](./instructions/backlogs.instructions.md): **read it before filing or editing an item.**

## Per-domain instructions

Rules scoped to file types live in [`.github/instructions/`](./instructions/). Copilot scopes them by each file's `applyTo`; other agents follow the links below whenever the task touches matching files.

- [backlogs.instructions.md](./instructions/backlogs.instructions.md): **read before filing or editing a backlog item.**
- [documentation.instructions.md](./instructions/documentation.instructions.md): **read before writing the README, `.meta/`, `.github/` or comments:** point at a library's own docs, document the current state, name no client.
- [typescript.instructions.md](./instructions/typescript.instructions.md): **read before editing any `.ts` file.**
- [styles.instructions.md](./instructions/styles.instructions.md): **read before editing any `.css` file.**
- [markup.instructions.md](./instructions/markup.instructions.md): **read before editing HTML**, including the viewer's template and the backlog's pages.

Keep this list in step when a file under `.github/instructions/` is added, removed or renamed.

**Prose:** write so a teammate understands on first read. Prefer the concrete operation to an abstract noun.

**Git:** don't report commit, staging or push status. The editor owns committing. When asked to commit, commit on `main`; never create a branch.

**Memory tool:** don't use agent-local memory for this repo's guidance. Put lasting guidance in versioned files: this one, or a file under `.github/instructions/`.

## Checking your work

| The question | What to use |
| --- | --- |
| Is the code formatted, linted and typed? | `npm run check` (`vp check`); `vp fmt` formats |
| Do the units hold? | `npm test`, from a shell whose folder starts with an upper-case `C:\`: from `c:\`, Vitest loads itself twice and runs no test |
| Does the viewer work in a browser? | `npm run build`, then `npm run test:e2e`, against the built package on a static server |
| Does it look right? | A screenshot, taken headless against `node scripts/serve-example.ts`: only when the look is the question |
| Are the backlog's stages and titles in step? | `npm run check:backlog`, `-- --fix` to rewrite stale copies |

## Stack

Vite+ (`vp`) for building, testing, linting and formatting; TypeScript; modern nested CSS, no CSS framework. PDF.js (`pdfjs-dist`) renders the pages, used as published and never exposed to a host: no public type or option names it. [Comark](https://github.com/comarkdown/comark)'s core parser reads a place's details; it is built into the package, loaded the first time a place with details is shown, and its tree is turned into elements by [`src/markdown.ts`](../src/markdown.ts), which keeps only safe elements and addresses.

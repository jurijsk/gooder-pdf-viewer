---
title: Backlog — how an item is kept
description: Apply when filing, writing or editing a backlog item in .meta/backlog/. The item's parts, how a title is written, the stage, the backlog's page, details files, and how a decision is settled.
applyTo: '.meta/backlog/**'
---

# Backlog

The backlog, [.meta/backlog/backlog.html](../../.meta/backlog/backlog.html), holds what is planned for the library and what is left for later. **An item is filed only when the editor asks for it**, in so many words. Something the work leaves for later is said in the reply, and filed only if the editor then asks.

The repository is public, so the backlog is too: an item names no client and nothing of a client's domain. A need that came from one client is written as the general need, with a neutral example.

## How an item is kept

An item is what an agent would otherwise ask in chat, written down where it can be pointed at and discussed. It holds only what stays open: a decision for the editor, or work that cannot be done yet. What an agent knows how to resolve, it resolves rather than files.

- **An item has a number and a title.** The number, the next in sequence, is its address and never changes. The title is what a reader sees of it ([The title](#the-title)). Named anywhere, an item is its number and its title, never the number alone: `#2 Sidebar: filter places by typing`. Their order on the page means nothing.
- **Every item has a stage,** one of five, in the order an item moves:
  - **Inbox:** written down, not yet taken up. Every new item starts here, unless work on it begins as it is filed.
  - **To design:** a direction is being worked out; questions are open, in its details file's **Open questions**.
  - **Ready:** everything is decided; waiting to be built.
  - **Building:** work has started and part of it has landed.
  - **Built:** done. It stays, with its details file, in the **Built** section at the page's end, the newest first.

  A flag follows the stage where it applies: **blocked**, when something outside the item must happen first, and **parked**, when it is deliberately left for later.
- **The stage and the title change in the backlog first.** Their copies follow: the first line repeated in the details file, that file's heading, every related-tickets entry and every link that names the item. `npm run check:backlog` reports an item with no stage and every stale copy; `npm run check:backlog -- --fix` writes the backlog's stage and title over them ([check-backlog-stages-cli.ts](../../.meta/scripts/check-backlog-stages-cli.ts)). It leaves comment threads at a page's end alone, which name an item as it was called then.
- **As is:** and **Proposal:**, each opening its own paragraph, two short paragraphs at most. Everything longer goes in the details file.
- **An item gets a details file once it needs more than its two paragraphs:** when it is taken up, or when open questions, evidence or design come in. The item in `backlog.html` stays its short form, so the list stays a list. An Inbox idea can be the two paragraphs alone.
- **Links to what it concerns,** with the context to decide without reopening anything.
- **A decision is written as what was decided,** with no date beside it.
- **Settled means applied:** the agent carries the decision into the code, docs or instructions it concerns, and the item becomes Built.
- **Re-read before every write, and change one item per edit.** Another conversation may be editing the backlog at the same time.

## The title

A reader scans the backlog by its titles, and a link to an item shows only its title ([Nielsen Norman Group: first two words](https://www.nngroup.com/articles/first-2-words-a-signal-for-scanning/)).

- **The subject first,** by the name the project uses for it, then what changes: `Sidebar: filter places by typing`. Never open with a word that carries nothing (The, How, Add, Fix, Support, Improve).
- **Understood on its own,** plain and specific, in sentence case without a full stop, under seventy characters.
- **A title may change; the number doesn't.** `npm run check:backlog -- --fix` carries a reworded title to every copy.

## The backlog is a page

[backlog.html](../../.meta/backlog/backlog.html) is an HTML page, read in a browser. It opens as a list of titles under the backlog's areas; a title opens its item. A bar at the top searches the items and filters them by stage, flag, area and tag; a script at the page's end builds it from what the items say, so there is nothing else to keep in step.

- **An item's address is its number:** `backlog.html#2`.
- **An area is a `<section class="area">`** with its name as its `<h2>`: Viewer, Catalogue and links, Loading and hosting, Styling, Tooling and docs. A new item goes in the area it belongs to.
- **An item is one block,** copied from the one above it:

  ```html
  <details class="item" id="2">
  	<summary><a class="num" href="#2">#2</a> <span class="title">Sidebar: filter places by typing</span> <span class="state"><span class="stage s-inbox">Inbox</span></span></summary>
  	<p class="first_line">2026-12-17 · <a href="2_sidebar-filter-places-by-typing.html">details</a> · <span class="tag">sidebar</span></p>
  	<p><b>As is:</b> …</p>
  	<p><b>Proposal:</b> …</p>
  </details>
  ```

  The title row holds the number, the title and the stage, a flag as a second tag beside it; the stage's class is its name in lower case with hyphens (`s-to-design`). The first line holds, in this order and only where they exist: the date the item was created, the details file, and its tags.
- **A tag says what the item touches,** one to three, a lower-case word. Reuse a tag the backlog already has before making a new one; the filter bar lists them.
- **A link** to another item is `#<number>`; to a Markdown or HTML file, a relative link; to any other file, a relative link too, since the repo is read on many machines.
- **A built item moves to the top of the Built section,** the folded `<details id="built">` at the page's end, with its stage set to Built.

## Details files

- **A details file states the problem, then the solution,** after its related tickets: **As is**, what goes wrong today and why it matters; then **To be**, opening with statements of what will be true, each one a reader can check, followed by its design.
- **Its open questions go under Open questions,** a heading of its own after **To be** (`<h2 id="open-questions">Open questions</h2>`): each question a line of its own, in bold and phrased as a question (`<p><b>…?</b></p>`), its options as checkboxes under it (`<li class="choice"><input type="checkbox"> …</li>`), one marked "(recommended)" where the agent has a view. An answered question is written into **To be** and taken out; with none left, the heading goes too.
- **Its file name is its address, and stays:** the number, an underscore and the title in kebab-case as it read when the file was made (`2_sidebar-filter-places-by-typing.html`). A title reworded later leaves the name as it is.
- **Its `<h1>` and `<title>` are the item's title, word for word,** and under the heading the item's first line is repeated, the number linking back: `<a href="backlog.html#2"><b>#2</b></a> · <span class="stage s-inbox">Inbox</span> · 2026-12-17`. The page carries the stage tags' styles in a `<style id="backlog-stages">` block, which `--fix` adds where it is missing ([backlog-stages.ts](../../.meta/scripts/backlog-stages.ts)).
- **A reference to another item links to its details file.**
- **A details file lists its related items** under its first line, beneath a small heading, "Related tickets", each with its stage first: `<li><span class="stage s-ready">Ready</span> <b>#7</b> <a href="7_item-title.html">Item title</a>: how it bears on this one</li>`. A file with no related item has no list.
- **An as-built summary tops the details file from the moment the item is Building,** and stays once it is Built: a `<section id="build-summary">` after the related tickets. It says what landed where, with links to the files; how each part was checked; the choices made while building, for the editor to confirm; and what is left.

---
applyTo: '**'
description: "Codon's instructions for agents: what the user points at, links, the Codon server's tools, pages that talk back, comments beside a page."
---

# Codon — instructions for agents

Written by the Codon extension and kept current with it: don't edit this copy. Other messages point at the copy in `.vscode/codon/instructions.md`. Each Codon tool's description says what it does and how to call it; this file holds what applies across them.

## What the user points at: the locus and its history

Every prompt carries the user's **locus**: what they last selected, clicked or have open, in Codon Pages (an HTML page, or a Markdown file shown as one), Codon Preview (the Markdown editor) or a text editor.

- A **selection** comes with its text. In an HTML page it also comes with the sentences around it (`selected: X in: "…"`), and says which occurrence it is where X repeats ("the second").
- A **click** says what was clicked, as the user sees it: a control by its label, role and state (`the button "Bold" (pressed)`), or a point in text by the words around it (`between "up" and "to"`). A click may be plain navigation.
- A **pick** (`"pick":true`, an Alt+click in Codon Pages) is not: the user pointed at it on purpose, and means it.

The locus names its event in the history: `#42 (2026-10-26 00:21:59.684) in .vscode/codon/history.jsonl`. That file holds the last 100 events (`codon.locus.historySize`), one JSON object per line, newest last:

- **An event**: a selection (`"text"`, `"anchor"`), a click (`"click"`), a caret (`"lineStart"` without `"text"`), a file being viewed (only `"file"`), or `"cleared":true`. Ids start again at `#1` once the history is full, so an id names an event together with its time. Under an id whose time differs from the prompt's is a newer event: the one meant is gone.
- **A prompt**: `{"sent":…,"with":"#42","session":…}`: when a prompt went out, and which event went with it. The events between two prompt lines are the steps the user took: use them to reproduce what they did.
- **A page message**: `{"message":"m7",…}`: what the user sent from a page (see "A page that talks back").

Look an event up when you need more than the prompt carries. For a selection or a click in an HTML page it holds the words around the place (`prefix`, `suffix`), a link back to it (`link`), the DOM path, the nearest heading and the table cell.

## The blocks at the end of a page

A page may end with two blocks: `<!-- codon:highlights … -->`, the passages the user highlighted, and `<!-- codon:comments … -->`, the comment threads beside the page. When you rewrite a page, keep both exactly as they are, and never edit them by hand.

Highlighted text is what someone marked as mattering. You may change it, but take more care there than elsewhere, and don't delete it without a good reason, which you give.

## Link what you name

Wherever you write for the user (a chat reply, a Markdown document, an HTML page), link what you name: a file, a section, a line, a function, an item in a page (by its anchor), a comment thread in a chat reply. If a link can open it, it is a link, never a bare name or code.

**Get the links from the Codon server's `link` tool.** Give it every file and place your reply names, in one call, and paste the links as they come back. Each opens where the user opens that kind of file, and each is checked against the file. `open_file`, `reply_comment`, `ask` and `comment_threads` give the links for what they name too.

**A project with a backlog page** (an HTML page whose tickets are elements with their number as id, `id="69"`): where `.vscode/codon/agent-server.json` names no `backlog`, set `codon.links.backlog` in the project's `.vscode/settings.json` to the page's path from the workspace root, and tell the user. Then a ticket a reply names (`#69`) is linked with its title, and the `link` tool takes a `ticket`.

### Without the tool: Codon links

A **Codon link** opens an HTML page or a Markdown file in Codon's view, scrolls the place into view and tints it for a moment. Nothing is selected, so the user's own selection and the locus stay as they were.

- **Which files**: `.vscode/codon/agent-server.json` says what the user opens in Codon. Where it has `"codonOpensMarkdown": true`, every link to a Markdown file is a Codon link, a whole file too. Where it has `"codonOpensHtml": true`, the same goes for HTML files. This holds over an agent host's own advice to link files with plain paths: a plain link clicked in a chat opens the text editor, whatever the user chose. For every other file, write a plain file link.
- **In a chat**, write the `http` form. It starts with `linkOrigin` from `.vscode/codon/agent-server.json`, since chat panels make only `http` and `https` links clickable. Label it as you would a file link: `[plan.md:46](http://127.0.0.2:<port>/open?file=docs/plan.md&line=46)`.
- **In a page or a document**, write the `vscode://` form. It takes the same parameters and doesn't depend on the port:

```
vscode://jurijsk.codon/open?file=docs/report.html&id=summary
vscode://jurijsk.codon/open?file=docs/report.html&text=thousands&prefix=made
vscode://jurijsk.codon/open?file=docs/plan.md&id=what-it-lacks
```

- **Back to the user's selection or click**: the event's `link` is the `http` form, ready-made, and `vscodeLink` the `vscode://` one.

The parameters:

- `file`: the path from the workspace root. In a window with several folders, it is the path from the first one, and a file in another folder starts with that folder's name (`docs-site/guide.md`). A file outside the window's folders: its absolute path. A page from another project keeps its own relative links: Codon reads them against that project, so don't rewrite them.
- `id`: an element id; in Markdown, a heading's slug. `selector`: a CSS selector. `line`: a 1-based source line, as a search gives it. `text`: the text, ignoring case.
- A text that occurs more than once needs `prefix` or `suffix`, or both: the words right before and after it, as many as it takes. Where they still match more than one place, the first is meant. `prefix` and `suffix` without `text` are a **point**, shown with the words around it tinted.
- `thread`: a comment thread beside an HTML page, by its number (`thread=7`). The panel shows it as **&7**, so name it &7 in everything the user reads, and always as this link, never bare: `[&7](http://127.0.0.2:<port>/open?file=docs/plan.html&thread=7)`. `#7` is a project's ticket or issue, never a thread. A thread beside a page in a browser is linked the same way, with the page's address as `file` (`file=http://localhost:3000/&thread=7`): Codon has the page's host show it there.
- Escape as little as possible: spaces as `+`; slashes, commas and colons plain; only `&`, `=`, `#`, `%` and a literal `+` percent-encoded. A `text`, `prefix` or `suffix` can't hold a `+` in a link clicked in a chat: end the text before the word that has one.

## Writing an HTML page

Write plain characters: apostrophes and quotes as `'` and `"`, other symbols as themselves (`—`, `×`, `→`). Escape only what HTML needs: `&lt;`, `&gt;` and `&amp;` in text, and `&quot;` for a `"` inside an attribute value. Never `&rsquo;`, `&ldquo;` or `&mdash;`: whoever edits the page next quotes its text as it reads (`doesn't`), and that edit misses a file that says `doesn&rsquo;t`. Text quoted exactly from somewhere else keeps its own characters.

## Changing a page the user has open

An HTML page or a Markdown file open in Codon Pages takes a change to its file in place. Codon makes only that change in the page shown, so the user keeps their place, their selection, what they typed in a field, and the tint on the passages they commented on.

- Change only the part you mean to change. Don't write the whole file anew with other parts reworded.
- Keep what you edit (text, structure) apart from what the page's scripts build. A change to a script, or to a place a script rebuilt (a figure it drew, text it rewrote), loads the page again, and the user loses what they were doing in it. Before changing a script in a page the user is working in, ask.
- After each change the page's window gets a `codon:patched` event, for a script that draws from data in the page to draw again. A script the change adds isn't run.

## The Codon server's tools

Codon runs a local server inside each VS Code window. Its MCP tools do what only VS Code can (server `codon` in Claude Code and Copilot, `codon-mcp` in other agents):

- `rename_symbol`, `rename_file`, `code_action`, `file_outline`, `find_references`: refactor through the language server. Move or rename a file with `rename_file`, never with `mv`, `git mv` or `Move-Item`.
- `open_file`: show the user a page or a Markdown file. To show something visual or interactive, write a self-contained `.html` file into `.vscode/codon/pages/` and open it once; then just change the file.
- `link`: the links for a reply (see "Link what you name").
- `reload_window`: ask the user first, every time.
- `sign_page` and `page_message`: pages that talk back. `reply_comment`, `comment_threads` and `ask`: comments beside a page.

If the tools aren't there, the chat was started before Codon's agent plugin was installed or updated: ask the user to start a new one. In another agent, ask them to run **"Codon: Set Up Codon MCP Everywhere"** from the Command Palette.

## A page that talks back

A page can send what the user writes in it to you. You answer as you would in the chat, often by changing the page.

**Sign a page before you work on it with the user.** When the user asks you about a page, to read it, change it, answer its threads or ask beside it, or when you send them to it, sign it for yourself first, unless it is signed for your session already. The page then sends to you, the chat the user works on it with. Signing decides only where the page's messages go: any chat may answer a thread or ask beside a page.

1. **Sign the page** with `sign_page`, and put the tag it returns in the page's `<head>`. Your session id is the one `<codon_session>` names in your prompt.
2. **Send from the page** with `window.codon.send(text, labels)` behind a button (an example is in `sign_page`'s description).
3. **After a window reload**, sign again any page whose signature no longer checks out (`open_file` and `reply_comment` say so).

**In Claude Code** there is nothing to run. Codon's plugin waits for the page's messages while your chat is idle or busy, and a message wakes you as a hook's feedback, labelled "Stop hook blocking error from command …" (or SessionStart). It is no error: it is the user speaking, from that page. Answer it, and say nothing about the hook.

**In Copilot** a message arrives in your chat as a notice that starts a turn, one short line, with the whole message beside it in a `<codon_page_message>` block; where that block is missing, read the message with `page_message`.

**A message** reads `Page message m7 from <file> …`, then the text: the user speaking, from that page.

**Nobody listening** (no page signed for your chat was open when it went idle, or Codon's plugin is missing): the message waits, and comes with the user's next prompt in a `<codon_page_messages>` block. The page tells the user to say "Let's talk via <page>" in the chat they want. Where they say it to you, Codon adds a `<codon_talk_via>` block: sign the page for yourself.

**An unsigned page:** Codon holds the text and tells you only that a message came. Ask the user whether they sent it, then pass their answer on with `page_message`, never your own.

## Comments beside a page

In Codon Pages the user can comment beside an HTML page. Each comment opens a **thread**, which the panel names &1, &2, … (`c1`, `c2` in the file). What they write waits until they press Send, which delivers it all at once as a page message: `Comments on <file>: …`, each thread with its place and their messages, and the files they pasted into it, which you read before you answer.

- **Answer each thread with `reply_comment`.** Where you change the page for it, change the page first, then move the thread to what you changed.
- **Where the user has to decide, ask with `ask`**, beside the page, instead of building a form into it. Write each decision into the page's text where it belongs, as what is, not as a list of decisions, then reply in its thread.
- **Correct what is out of date without asking.** Only a real choice goes to the user. Questions of the moment and statuses (whether to reload, what is installed) stay in the chat.
- **A thread is temporary: never cite one.** Once closed it is hidden, so "&53" in a code comment, a doc or another page leads nowhere. Write what a thread decided into the page under a short title with an anchor, and link that (`docs/design.html#one-panel`). A code comment explains in its own words.

# gooder-pdf-viewer

A PDF viewer that opens from a **catalogue**: a JSON file listing your PDF files, the places you took from them, and any number of views that arrange those places. A link names a place by its id, never a path or coordinates, and may name places to highlight. The viewer opens the place's file there, puts the place in focus, highlights the places named, and marks every other place of that file faintly. The sidebar lists the highlights with their labels, then the files, and each view gets a tab of its own with its tree of places; below them, a panel shows what the catalogue says about the place in focus, in Markdown. Nothing is drawn over the text but the boxes, and clicks go through them to the text.

It comes two ways:

- **A ready page** (`dist/viewer/`) that you copy onto any static site and open with a link.
- **A mount function** that puts the viewer into any element of your own page and lets the page drive it.

It runs from any server that answers HTTP Range requests, including a static site. It needs no framework.

Rendering is done by [PDF.js](https://mozilla.github.io/pdf.js/), used as published. You depend on `gooder-pdf-viewer` alone; what renders the pages is the viewer's own business.

## Install

```sh
npm install gooder-pdf-viewer
```

## The catalogue

```json
{
	"files": [{ "id": "annual-report-2024", "path": "docs/annual-report-2024.pdf", "title": "Annual report 2024" }],
	"places": [
		{
			"id": "revenue-total",
			"file": "annual-report-2024",
			"page": 12,
			"rect": [163, 290.5, 98, 8],
			"quote": "Total revenue 4.2 million",
			"label": "Revenue, 2024",
			"details": { "Source": "Income statement, [annual report](https://example.org/reports/2024)", "Note": "Counts **every site**." }
		}
	],
	"views": [
		{
			"id": "topics",
			"title": "Topics",
			"tree": [{ "name": "Finance", "children": [{ "name": "Results", "places": ["revenue-total"] }] }]
		}
	]
}
```

`files` and `places` are required; `views` is optional.

| Field | Meaning |
| --- | --- |
| `files[].id` | Your id for the file, unique in the catalogue. The viewer only matches it. |
| `files[].path` | Path or URL of the PDF, relative to the catalogue file. |
| `files[].title` | Shown in the sidebar. Optional. |
| `places[].id` | Your id for the place, unique in the catalogue. |
| `places[].file` | Id of the file the place is in. |
| `places[].page` | 1-based page number of the place's box. Without `rect`, the place is the whole page: it is listed and opens at the page, but no box is drawn. |
| `places[].rect` | `[x, y, width, height]` in PDF points (1/72 inch), from the top-left corner of the page **as displayed**, that is after the page's own rotation. |
| `places[].boxes` | In place of `page` and `rect`: a list of `{ page, rect }`, for a quote that wraps over lines or runs onto the next page. |
| `places[].quote` | The text printed in the box or boxes, as the PDF has it. Optional. |
| `places[].label` | What you say about the place, shown in the sidebar. Optional. |
| `places[].group` | Where the place is listed under its file: group names separated by `/`, such as `results/blood`, nest one inside another. Places without a group are listed on their own. Optional. |
| `places[].details` | More about the place: an object whose keys are names, such as `"Source"` or `"Note"`, and whose values are text in Markdown. Shown at the bottom of the sidebar while the place is in focus, in the order given. Optional. |
| `views[].id` | Your id for the view, unique in the catalogue. |
| `views[].title` | The name of the view's tab. Optional; the id otherwise. |
| `views[].tree` | Branches, each with a `name`, optional `children` (more branches) and optional `places` (place ids). A place may appear in any number of branches and views, and a branch may list places from different files. |

Click a place, in the sidebar or on its box, to put it in **focus**: the viewer outlines it, and scrolls to it only when none of it is in view. Focus moves with every click. **Ctrl** (⌘ on a Mac) with the mouse wheel, or a touchpad pinch, zooms the document about the pointer, and Ctrl with **+**, **-** and **0** zooms in, out and back to 100%; the sidebar and toolbar keep their size. A file opens at 100%; the toolbar's buttons beside the zoom go back to 100% and fit the page to the width.

The document's scrollbar is a rail from [vugluscr](https://github.com/jurijsk/vugluscr) that marks where the place in focus and the highlights are, in their colours; click anywhere on it to jump there. It scrolls up and down only: when the document is zoomed wider than the view, there is no bar to scroll it sideways, though Shift with the wheel, a touchpad or the keyboard still do.

When any place of the catalogue has `details`, the sidebar has a **details** panel at the bottom showing those of the place in focus: each name, and its text rendered as Markdown ([CommonMark](https://commonmark.org/) with tables and strikethrough). Links in it open in a new tab. Raw HTML stays text, and links and images are kept only with a web or mail address, so a catalogue cannot run script in the page. Drag the line above the panel, or focus it and press the up and down arrows, to resize it. The Markdown parser, [Comark](https://github.com/comarkdown/comark), is built into the package and loaded only when a place with details is shown.

**Highlights** stay until you change them. The pin beside a place in the sidebar pins it to the highlights; the unpin icon, beside a pinned place or in the highlights, takes it out, and Clear empties them. The sidebar starts with the highlights, each with its label. A link can open with highlights already set.

The sidebar always has a **Files** tab: every file with the count of its places, the open one unfolded to list its places in reading order, folded into their groups.

Every list in the sidebar shows its first 40 entries and a **Show more** button for the rest (the `listLimit` option changes the number). The place in focus, highlighted places, and the groups and branches holding them, are listed even when they come later. Each view adds a tab showing its tree. Branches fold, and those around the place in focus open by themselves. A place from another file than the open one shows that file's title, and choosing it opens that file.

Any other field, at the top or on a file, place, view or branch, is yours. The viewer keeps it and hands it back with the file or place it belongs to (see [events](#events)). The schema is published as `gooder-pdf-viewer/catalogue.schema.json`; `checkCatalogue()` and `catalogueProblems()` check a catalogue in code.

## The ready page

Copy `node_modules/gooder-pdf-viewer/dist/viewer/` to your site; the folder is self-contained. It reads `catalogue.json` beside it, or the file `catalogue` names:

```
viewer/?place=revenue-total
viewer/?place=revenue-total&label=Revenue%20in%20the%20year
viewer/?place=revenue-total&highlight=net-result,staff-north
viewer/?highlight=net-result,staff-north
viewer/?place=revenue-total&view=topics
viewer/?file=annual-report-2024&page=4&zoom=150&find=dividend
viewer/?catalogue=../refs/catalogue.json&place=revenue-total
```

| Parameter | Meaning |
| --- | --- |
| `place` | Id of the place to put in focus; its file opens at it. |
| `highlight` | Ids of places to highlight, separated by commas, from any files. Without `place` or `file`, the file of the first opens at it. |
| `file` | Id of the file to open, when no place is named. With a place, it must be the place's file. |
| `label` | Replaces the focused place's label while it stays in focus. |
| `page` | Page to open at, when no place is named. |
| `zoom` | Zoom in percent; without it a file opens at 100%. |
| `find` | Text to search for. |
| `view` | Id of the view whose tab the sidebar starts on. |
| `catalogue` | URL of the catalogue, relative to the page. Default `catalogue.json`. |
| `base` | Where the files' paths are resolved, relative to the page. Default: the catalogue's own address. |

`writeTarget({ place })` writes such a query string, and `readTarget()` reads one.

## The mount function

```ts
import { mount } from 'gooder-pdf-viewer';
import 'gooder-pdf-viewer/style.css';

const viewer = mount(document.querySelector('#panel'), {
	catalogue: '/refs/catalogue.json',
	assetsUrl: '/pdfjs/',
	place: 'revenue-total',
});

viewer.open({ place: 'staff-north' });
const stop = viewer.on('place', ({ file, place }) => console.log(file.id, place.id));
viewer.destroy();
```

The viewer fills the element it is mounted into, so give that element a height.

### Options

| Option | Meaning |
| --- | --- |
| `catalogue` | The catalogue object, or the URL of its JSON file. |
| `baseUrl` | Where the files' paths are resolved. Default: the catalogue's address, or the page's for a catalogue passed as an object. |
| `catalogueRequest` | Passed to `fetch` for a catalogue given by URL: headers, credentials. |
| `resolveFile` | `(file, url) => url \| { url, headers, withCredentials }`, sync or async: how each file is fetched. See [Where the files are](#where-the-files-are). |
| `assetsUrl` | Folder serving the package's `dist/pdfjs/` files (worker, fonts, image decoders). Default: `pdfjs/` beside the package's script, which is right when `dist/` is served as it is. |
| `sidebar` | Whether the sidebar starts open. Default `true`. |
| `view` | Id of the view whose tab the sidebar starts on. Default: the Files tab. |
| `listLimit` | How many entries a list in the sidebar shows before **Show more**. Default 40; 0 shows everything. |
| `place`, `highlight`, `file`, `label`, `page`, `zoom`, `find` | What to open at once, as in a link; `highlight` is a list of place ids. |

### Where the files are

A file's `path` is resolved against the catalogue's own address, so a catalogue kept beside its files needs nothing more. When they live apart, say the PDFs on a file server or a CDN, or one catalogue serves two apps laid out differently, set `baseUrl` once in the host page (or `base` in the ready page's link) and leave the catalogue as it is.

When the files need a sign-in, keep the token out of the catalogue: it gets copied, committed and cached. Instead:

- **Cookies:** a file behind the same sign-in as the page needs nothing; for another origin, return `withCredentials: true` from `resolveFile`.
- **A header:** return it from `resolveFile`, for example ``{ url, headers: { Authorization: `Bearer ${token}` } }``.
- **Signed URLs:** return the signed address from `resolveFile`; it may be async, to ask the server for one.

**With a bundler** (Vite, webpack), the package's script ends up somewhere else, so serve `dist/pdfjs/` yourself and pass `assetsUrl`. With Vite, copy it into `public/pdfjs/` (for example with `vite-plugin-static-copy`) and pass `assetsUrl: '/pdfjs/'`.

**With server rendering**, importing the package is safe; call `mount` only in the browser.

### Methods

| Method | Does |
| --- | --- |
| `open(target)` | Focuses a place, sets the highlights (`highlight`, a list of ids), or opens a file at a page, zoom or search. Resolves when done; rejects with the reason if the target is wrong. |
| `highlights()` | The highlighted places, in the order they were added. |
| `setHighlights(ids)` | Replaces the highlights. |
| `setCatalogue(catalogue, baseUrl?)` | Replaces the catalogue. The open file stays open, and the focused and highlighted places stay if they are still there. |
| `on(name, listener)` | Listens to an event; returns a function that stops listening. |
| `destroy()` | Removes the viewer and frees the open file. |
| `element` | The element the viewer created. |

### Events

| Event | Payload | When |
| --- | --- | --- |
| `place` | `{ file, place }`: the catalogue entries, your own fields included | The reader put a place in focus, in the sidebar or on the page. Not fired by `open`. |
| `highlights` | `{ highlights }` | The reader added a highlight, removed one, or cleared them. |
| `file` | `{ file, pageCount, chosen }` | A file finished opening; `chosen` is true when the reader opened it from the sidebar. |
| `error` | `Error` | Something failed. The viewer also shows the message. |

## Styling

Set the custom properties below in a rule for `.gooder_pdf_viewer`. The viewer declares its own defaults, so a property set on an element above it does not reach it. Colours take any CSS colour, your own custom properties included; the viewer mixes in transparency where it needs it. The library's CSS sits in one cascade layer, `gooder-pdf-viewer`, so any rule of the host page wins over it whatever its selector: to change what no property covers, write plain CSS against the viewer's classes.

| Property | Default | What it sets |
| --- | --- | --- |
| `--gooder_pdf_font_family`, `--gooder_pdf_font_size` | `system-ui`, `13px` | The viewer's type |
| `--gooder_pdf_radius` | `6px` | Corners of tabs, buttons and controls |
| `--gooder_pdf_background` | `#525659` | Behind the pages |
| `--gooder_pdf_toolbar`, `--gooder_pdf_toolbar_text`, `--gooder_pdf_toolbar_height` | dark, light, `2.5rem` | The toolbar |
| `--gooder_pdf_control`, `--gooder_pdf_control_hover`, `--gooder_pdf_control_border` | translucent white | The toolbar's buttons and fields |
| `--gooder_pdf_sidebar`, `--gooder_pdf_sidebar_text`, `--gooder_pdf_sidebar_muted`, `--gooder_pdf_sidebar_line`, `--gooder_pdf_sidebar_hover` | light, with a dark set under `prefers-color-scheme: dark` | The sidebar |
| `--gooder_pdf_sidebar_width` | `17rem` | The sidebar's width |
| `--gooder_pdf_details_height` | `35%` | The details panel's starting height, as a share of the sidebar's; the reader can drag it |
| `--gooder_pdf_mark`, `--gooder_pdf_mark_width` | `#a8c1f7`, `2px` | The boxes around every place that is neither in focus nor highlighted: their colour, used as it is given, and the width of their border |
| `--gooder_pdf_highlight` | `#ffb020` | Highlighted boxes on the page, and the rows of the highlights in the sidebar |
| `--gooder_pdf_focus` | `#2563eb` | The box of the place in focus, and the selected tab. A highlight in focus keeps the highlight colour, with a stronger fill and a glow |
| `--gooder_pdf_current` | the focus colour at 16% | The band behind the place in focus in the sidebar, from one edge of the panel to the other. In the highlights the band is a deeper shade of the highlight colour instead |
| `--gooder_pdf_icon_pin`, `--gooder_pdf_icon_pinned`, `--gooder_pdf_icon_unpin` | Fluent UI pins: the pinned one an outline, in the highlight colour | The icons to pin a place, of a pinned place, and to unpin, each a `url()` of an image used as a mask, so it takes the text colour |
| `--gooder_pdf_icon_expand` | Fluent UI chevron | The icon that opens and closes a group or a branch, pointing right, turned down while it is open; a `url()` of an image used as a mask, as the pins are |
| `--gooder_pdf_icon_actual_size`, `--gooder_pdf_icon_fit` | Fluent UI 1:1 and fit-width arrows | The toolbar's icons to zoom to 100% and to fit the page to the width; each a `url()` of an image used as a mask, as the pins are |
| `--gooder_pdf_scrollbar_width` | `14px` | The width of the document's scrollbar; read once, when the viewer is made |
| `--gooder_pdf_scrollbar_track`, `--gooder_pdf_scrollbar_thumb`, `--gooder_pdf_scrollbar_thumb_hover`, `--gooder_pdf_scrollbar_thumb_active` | A faint dark track, a light thumb | The scrollbar's track, and its thumb at rest, under the pointer and while dragged; the markers take `--gooder_pdf_focus` and `--gooder_pdf_highlight` |
| `--gooder_pdf_message`, `--gooder_pdf_message_text` | red, white | The error message |

## Development

The project uses [Vite+](https://viteplus.dev) (`vp`).

```sh
npm install
npm run dev        # the ready page at http://localhost:5173/?catalogue=example/catalogue.json&place=revenue-total&view=topics
npm test           # unit tests
npm run build      # dist/: the library, the ready page and PDF.js's files
npm run test:e2e   # browser tests against dist/ (run the build first)
npm run check      # format, lint and types
```

The browser tests use Playwright's Chromium (`npx playwright install chromium`), or an installed Chrome with `PLAYWRIGHT_CHANNEL=chrome`. `node scripts/serve-example.ts` serves the built package as a static host would; its root, http://localhost:4173/, opens the ready page on the example catalogue. `example/` holds two fictional PDFs; `scripts/make-example.py` writes them.

## Changes

What changed in each version is in [CHANGELOG.md](CHANGELOG.md).

## Licence

MIT for this package's own code. The package ships files of PDF.js under the Apache License 2.0, and decoders bundled with PDF.js under their own licences; it also builds in vugluscr, Comark with the packages it builds on, and Fluent UI icons, all MIT. See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md). This package is not made or endorsed by Mozilla.

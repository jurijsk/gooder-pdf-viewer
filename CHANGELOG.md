# Changelog

What changed in each published version. Versions follow [semantic versioning](https://semver.org/); under 1.0, a minor version may change how the viewer behaves or is styled.

## Unreleased

### Added

- `places[].details`: names with text in Markdown, shown in a panel at the bottom of the sidebar while the place is in focus. A line above the panel resizes it, by dragging or with the arrow keys; `--gooder_pdf_details_height` sets its starting height. The panel shows only for a catalogue that gives details. The Markdown is rendered by [Comark](https://github.com/comarkdown/comark), built into the package and loaded the first time it is needed.

## 0.2.0 — 2026-12-19

### Changed

- A file opens at 100%, not fitted to the width, unless the link or the options name a `zoom`. **Ctrl+0** goes back to 100%.
- Clicking a place scrolls the document only when none of the place is in view; a place partly in view is left where it is.
- The document's scrollbar is a [vugluscr](https://github.com/jurijsk/vugluscr) rail, built into the package. It scrolls up and down only: a document zoomed wider than the view has no bar to scroll it sideways, though Shift with the wheel, a touchpad or the keyboard still do.
- Highlights carry no numbers, neither in the sidebar nor on the page. `--gooder_pdf_highlight_text` is gone.
- The boxes of places that are neither in focus nor highlighted are blue (`#a8c1f7`) with a 2px border, set by `--gooder_pdf_mark` and the new `--gooder_pdf_mark_width`. The colour is used as given, no longer made fainter.
- The sidebar is restyled:
  - the hover band and the band of the place in focus run the full width of the panel;
  - each highlight is one gold band, a deeper gold for the one in focus;
  - a tree's lines run under the chevrons, with smaller indents;
  - counts are plain numbers, aligned right;
  - labels and quotes keep to one line, cut off at the edge;
  - a pinned place shows an outlined pin in the highlight colour.

### Added

- **Ctrl** (⌘ on a Mac) with the wheel, or a touchpad pinch, zooms the document about the pointer, and Ctrl with **+** and **-** zooms in and out, while the pointer or the focus is in the viewer. The sidebar and toolbar keep their size.
- A toolbar button to go back to 100%, beside the fit-to-width button; both are icons, set by `--gooder_pdf_icon_actual_size` and `--gooder_pdf_icon_fit`.
- The scrollbar marks where the place in focus and the highlights are, in their colours. `--gooder_pdf_scrollbar_width`, `--gooder_pdf_scrollbar_track` and the `--gooder_pdf_scrollbar_thumb` properties style it.
- `--gooder_pdf_icon_expand`, the chevron that opens and closes a group or a branch.

## 0.1.0 — 2026-12-17

The first version: the catalogue and its schema, the ready page and the mount function.

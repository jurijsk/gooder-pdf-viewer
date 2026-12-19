# Third-party notices

The package's own code is under the MIT licence (see `LICENSE`). The built package also ships files and code that are not ours, unchanged. Each licence named below is in the folder it covers.

| Files | Origin | Licence |
| --- | --- | --- |
| `dist/pdfjs/`, `dist/viewer/pdfjs/`, `dist/images/`, the PDF.js part of `dist/gooder-pdf-viewer.css`, and the PDF.js code bundled into `dist/viewer/assets/` | [PDF.js](https://github.com/mozilla/pdf.js), through the `pdfjs-dist` package | Apache License 2.0, in `pdfjs/LICENSE` |
| `pdfjs/wasm/` | Decoders bundled with PDF.js: PDFium's JBIG2 decoder, OpenJPEG, QCMS and QuickJS, with PDF.js's builds of them | BSD (JBIG2, OpenJPEG), MIT (QCMS, QuickJS), and the licences of PDF.js's builds, in `pdfjs/wasm/LICENSE_*` |
| `pdfjs/cmaps/` | Adobe's CMaps, distributed with PDF.js | BSD-style, in `pdfjs/cmaps/LICENSE` |
| `pdfjs/standard_fonts/` | Foxit and Liberation fonts, distributed with PDF.js | BSD-style (Foxit, `LICENSE_FOXIT`); GNU GPL v2 with a font exception (Liberation, `LICENSE_LIBERATION`) |
| The pin, chevron and zoom icons in `src/viewer.css`, built into `dist/gooder-pdf-viewer.css` and `dist/viewer/assets/` | [Fluent UI System Icons](https://github.com/microsoft/fluentui-system-icons) by Microsoft, through the `@fluentui/svg-icons` package: `pin_16_regular`, `pin_off_16_regular`, `chevron_right_16_regular`, `ratio_one_to_one_20_regular` and `arrow_autofit_width_20_regular` | MIT, below |
| The scrollbar's code, built into `dist/index.js` and `dist/viewer/assets/` | [vugluscr](https://github.com/jurijsk/vugluscr), through the `vugluscr` package, with parts adapted from [Visual Studio Code](https://github.com/microsoft/vscode) | MIT, below |
| The Markdown parser that renders a place's details, built into `dist/core-*.js` and `dist/viewer/assets/core-*.js` | [Comark](https://github.com/comarkdown/comark), through the `comark` package, with the packages it builds on: [markdown-exit](https://github.com/serkodev/markdown-exit), [linkify-it](https://github.com/markdown-it/linkify-it), [mdurl](https://github.com/markdown-it/mdurl), [uc.micro](https://github.com/markdown-it/uc.micro), [punycode.js](https://github.com/mathiasbynens/punycode.js), [character-entities](https://github.com/wooorm/character-entities) and [character-entities-legacy](https://github.com/wooorm/character-entities-legacy) | MIT, below |

PDF.js and Firefox are trademarks of the Mozilla Foundation. This package is not made or endorsed by Mozilla.

## Fluent UI System Icons

MIT License

Copyright (c) 2020 Microsoft Corporation

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.

## vugluscr

MIT License

Copyright (c) Jurijs Kovzels

Portions adapted from Visual Studio Code (the scroll engine, the write-caching DOM wrapper and the canvas marker track): Copyright (c) Microsoft Corporation. All rights reserved. Licensed under the MIT License.

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions: The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software. THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.

## Comark and the packages it builds on

MIT License, the same for each of them, with these copyright notices:

- Comark: Copyright (c) 2026 Comark team and contributors
- markdown-exit: Copyright (c) 2014 Vitaly Puzrin, Alex Kocharin; Copyright (c) 2025 SerKo <https://github.com/serkodev>
- linkify-it: Copyright (c) 2015 Vitaly Puzrin
- mdurl: Copyright (c) 2015 Vitaly Puzrin, Alex Kocharin
- uc.micro, punycode.js: Copyright Mathias Bynens <https://mathiasbynens.be/>
- character-entities, character-entities-legacy: Copyright (c) 2015 Titus Wormer <tituswormer@gmail.com>

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions: The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software. THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.

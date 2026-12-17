import { cpSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { copyPdfjs, pdfjsRoot } from './pdfjs-assets.ts';

const root = path.resolve(import.meta.dirname, '..');
const dist = path.join(root, 'dist');

copyPdfjs(path.join(dist, 'pdfjs'));

const pdfjsImport = "@import 'pdfjs-dist/web/pdf_viewer.css' layer(gooder-pdf-viewer);";
const ownCss = readFileSync(path.join(root, 'src/viewer.css'), 'utf8');
if (!ownCss.includes(pdfjsImport)) throw new Error(`src/viewer.css no longer starts with ${pdfjsImport}`);
const pdfjsCss = readFileSync(path.join(pdfjsRoot, 'web/pdf_viewer.css'), 'utf8');
writeFileSync(path.join(dist, 'gooder-pdf-viewer.css'), ownCss.replace(pdfjsImport, `/* PDF.js viewer styles, Apache-2.0, see pdfjs/LICENSE */\n@layer gooder-pdf-viewer {\n${pdfjsCss}\n}`));
cpSync(path.join(pdfjsRoot, 'web/images'), path.join(dist, 'images'), { recursive: true });

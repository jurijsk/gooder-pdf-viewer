import { createServer } from 'node:http';
import path from 'node:path';
import { fileUnder, sendFile } from './pdfjs-assets.ts';

/**
 * Serves the built package the way a static host would, for trying it and for the browser tests:
 * `/` the example catalogue and documents, `/viewer/` the ready page, `/lib/` the built library,
 * `/node_modules/` the installed packages, `/host/` the host page used by the tests.
 * The address `/` itself sends the browser to the ready page with the example catalogue open.
 * With `--locus`, what the reader clicks in a page is reported to Codon, for working on the viewer with an agent (.meta/scripts/codon-locus.ts).
 * It listens on its own port then, so the browser tests, which reuse a server already on theirs, never report their clicks.
 */
const root = path.resolve(import.meta.dirname, '..');
const reportsClicks = process.argv.includes('--locus');
const port = Number(process.env.PORT ?? (reportsClicks ? 4174 : 4173));
const folders: [prefix: string, folder: string][] = [
	['/viewer/', path.join(root, 'dist/viewer')],
	['/lib/', path.join(root, 'dist')],
	['/node_modules/', path.join(root, 'node_modules')],
	['/host/', path.join(root, 'tests/e2e/host')],
	['/', path.join(root, 'example')],
];

const locus = reportsClicks ? (await import('../.meta/scripts/codon-locus.ts')).codonLocus(root, port) : undefined;

const exampleLink = '/viewer/?catalogue=../catalogue.json&place=revenue-total&highlight=costs-total,net-result&view=topics';

createServer((request, response) => {
	let urlPath = new URL(request.url ?? '/', 'http://localhost').pathname;
	if (urlPath === '/') {
		response.writeHead(302, { location: exampleLink });
		response.end();
		return;
	}
	if (locus?.handle(request, response, urlPath)) return;
	if (urlPath.endsWith('/')) urlPath += 'index.html';
	// A catalogue away from its files, for trying `baseUrl`: its relative paths find nothing beside it.
	if (urlPath === '/moved/catalogue.json') {
		sendFile(path.join(root, 'example/catalogue.json'), request, response);
		return;
	}
	for (const [prefix, folder] of folders) {
		const file = fileUnder(folder, prefix, urlPath);
		if (!file) continue;
		if (locus && file.endsWith('.html')) locus.sendPage(file, response);
		else sendFile(file, request, response);
		return;
	}
	response.statusCode = 404;
	response.end('Not found');
}).listen(port, () => console.log(`Example at http://localhost:${port}/${locus ? ', clicks reported to Codon' : ''}`));

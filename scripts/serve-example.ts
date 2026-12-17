import { createServer } from 'node:http';
import path from 'node:path';
import { fileUnder, sendFile } from './pdfjs-assets.ts';

/**
 * Serves the built package the way a static host would, for trying it and for the browser tests:
 * `/` the example catalogue and documents, `/viewer/` the ready page, `/lib/` the built library,
 * `/node_modules/` the installed packages, `/host/` the host page used by the tests.
 */
const root = path.resolve(import.meta.dirname, '..');
const port = Number(process.env.PORT ?? 4173);
const folders: [prefix: string, folder: string][] = [
	['/viewer/', path.join(root, 'dist/viewer')],
	['/lib/', path.join(root, 'dist')],
	['/node_modules/', path.join(root, 'node_modules')],
	['/host/', path.join(root, 'tests/e2e/host')],
	['/', path.join(root, 'example')],
];

createServer((request, response) => {
	let urlPath = new URL(request.url ?? '/', 'http://localhost').pathname;
	if (urlPath.endsWith('/')) urlPath += 'index.html';
	// A catalogue away from its files, for trying `baseUrl`: its relative paths find nothing beside it.
	if (urlPath === '/moved/catalogue.json') {
		sendFile(path.join(root, 'example/catalogue.json'), request, response);
		return;
	}
	for (const [prefix, folder] of folders) {
		const file = fileUnder(folder, prefix, urlPath);
		if (!file) continue;
		sendFile(file, request, response);
		return;
	}
	response.statusCode = 404;
	response.end('Not found');
}).listen(port, () => console.log(`Example at http://localhost:${port}/viewer/?catalogue=../catalogue.json&place=revenue-total&view=topics`));

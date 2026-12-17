import { cpSync, createReadStream, existsSync, statSync } from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { createRequire } from 'node:module';
import path from 'node:path';
import type { Plugin } from 'vite';

const require = createRequire(import.meta.url);

export const pdfjsRoot = path.dirname(require.resolve('pdfjs-dist/package.json'));

/** What the viewer loads at run time, as [path in pdfjs-dist, path in the `pdfjs` folder]. */
export const pdfjsFiles: [from: string, to: string][] = [
	['build/pdf.worker.min.mjs', 'pdf.worker.min.mjs'],
	['wasm', 'wasm'],
	['cmaps', 'cmaps'],
	['standard_fonts', 'standard_fonts'],
	['iccs', 'iccs'],
	['LICENSE', 'LICENSE'],
];

export function copyPdfjs(target: string): void {
	for (const [from, to] of pdfjsFiles) cpSync(path.join(pdfjsRoot, from), path.join(target, to), { recursive: true });
}

const types: Record<string, string> = {
	'.pdf': 'application/pdf',
	'.json': 'application/json',
	'.mjs': 'text/javascript',
	'.js': 'text/javascript',
	'.wasm': 'application/wasm',
	'.html': 'text/html',
	'.css': 'text/css',
	'.svg': 'image/svg+xml',
};

/** Sends a file, answering HTTP Range requests the way a static host does. */
export function sendFile(file: string, request: IncomingMessage, response: ServerResponse): void {
	const size = statSync(file).size;
	response.setHeader('content-type', types[path.extname(file)] ?? 'application/octet-stream');
	response.setHeader('accept-ranges', 'bytes');
	const match = /^bytes=(\d*)-(\d*)$/.exec(request.headers.range ?? '');
	if (!match) {
		response.setHeader('content-length', size);
		createReadStream(file).pipe(response);
		return;
	}
	const start = match[1] ? Number(match[1]) : size - Number(match[2]);
	const end = match[1] && match[2] ? Math.min(Number(match[2]), size - 1) : size - 1;
	if (start > end || start < 0) {
		response.statusCode = 416;
		response.setHeader('content-range', `bytes */${size}`);
		response.end();
		return;
	}
	response.statusCode = 206;
	response.setHeader('content-range', `bytes ${start}-${end}/${size}`);
	response.setHeader('content-length', end - start + 1);
	createReadStream(file, { start, end }).pipe(response);
}

/** Maps a URL path under `prefix` to a file under `folder`, refusing anything that escapes it. */
export function fileUnder(folder: string, prefix: string, urlPath: string): string | undefined {
	if (!urlPath.startsWith(prefix)) return undefined;
	const file = path.resolve(folder, decodeURIComponent(urlPath.slice(prefix.length)));
	if (!file.startsWith(folder + path.sep) || !existsSync(file) || !statSync(file).isFile()) return undefined;
	return file;
}

function pdfjsFile(urlPath: string): string | undefined {
	if (!urlPath.startsWith('/pdfjs/')) return undefined;
	const rest = decodeURIComponent(urlPath.slice('/pdfjs/'.length));
	for (const [from, to] of pdfjsFiles) {
		if (rest === to) return path.join(pdfjsRoot, from);
		if (rest.startsWith(`${to}/`)) return fileUnder(path.join(pdfjsRoot, from), `${to}/`, rest);
	}
	return undefined;
}

/** Serves PDF.js's run-time files at `pdfjs/` in development, and copies them beside the built page. */
export function pdfjsAssets(folders: Record<string, string> = {}): Plugin {
	return {
		name: 'gooder-pdf-viewer:pdfjs-assets',
		configureServer(server) {
			server.middlewares.use((request, response, next) => {
				const urlPath = new URL(request.url ?? '/', 'http://localhost').pathname;
				let file = pdfjsFile(urlPath);
				for (const [prefix, folder] of Object.entries(folders)) file ??= fileUnder(folder, prefix, urlPath);
				if (!file) {
					next();
					return;
				}
				sendFile(file, request, response);
			});
		},
		writeBundle(output) {
			if (output.dir) copyPdfjs(path.join(output.dir, 'pdfjs'));
		},
	};
}

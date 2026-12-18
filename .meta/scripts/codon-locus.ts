// Reports what the reader clicks and selects in a page of the example server to Codon, the VS Code extension the project is worked on with, so an agent sees it as it sees a
// click in Codon's own pages: in the locus that goes with each prompt, and in .vscode/codon/history.jsonl. For working on the viewer only; nothing here is part of the package.
//
// The page can't tell Codon itself: Codon's server refuses a request from a web page. So the server injects Codon's own watcher (codon-loops, from the installed extension) into each
// HTML page it sends, the watcher posts each event to the server, and the server passes it on to Codon as a page host (`POST /hosts`, then `POST /locus`).
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { request as httpRequest, type IncomingMessage, type ServerResponse } from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileUnder, sendFile } from '../../scripts/pdfjs-assets.ts';

/** What the example server asks of the relay. */
export interface CodonLocus {
	/** Answers the relay's own requests, under `/__codon/`; false for any other. */
	handle(request: IncomingMessage, response: ServerResponse, urlPath: string): boolean;
	/** Sends an HTML page with the watcher in it. */
	sendPage(file: string, response: ServerResponse): void;
}

const prefix = '/__codon/';

/** The installed Codon extension's folder, the newest version where there are several, or undefined. */
function codonExtension(): string | undefined {
	const extensions = path.join(os.homedir(), '.vscode', 'extensions');
	if (!existsSync(extensions)) return undefined;
	const versions = readdirSync(extensions)
		.filter((name) => name.startsWith('jurijsk.codon-'))
		.sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
	const newest = versions.at(-1);
	return newest ? path.join(extensions, newest) : undefined;
}

/** The full name of the extension's dependency called `name`, under whatever scope it is published. */
function dependencyNamed(extension: string, name: string): string | undefined {
	try {
		const manifest = JSON.parse(readFileSync(path.join(extension, 'package.json'), 'utf8')) as { dependencies?: Record<string, string> };
		return Object.keys(manifest.dependencies ?? {}).find((dependency) => dependency === name || dependency.endsWith(`/${name}`));
	} catch {
		return undefined;
	}
}

/** The port of the Codon server of the VS Code window that has `workspace` open. Read on each use: it changes when the window reloads. */
function codonPort(workspace: string): number | undefined {
	try {
		const server = JSON.parse(readFileSync(path.join(workspace, '.vscode/codon/agent-server.json'), 'utf8')) as { port?: unknown };
		return typeof server.port === 'number' ? server.port : undefined;
	} catch {
		return undefined;
	}
}

/** Posts JSON to the Codon server as a server does: no `Origin`, its own `Host`, which is what Codon trusts. */
function postToCodon(port: number, route: string, body: unknown): Promise<number> {
	const payload = JSON.stringify(body);
	return new Promise((resolve) => {
		const request = httpRequest(
			{ host: '127.0.0.1', port, path: route, method: 'POST', headers: { host: `127.0.0.1:${port}`, 'content-type': 'application/json', 'content-length': Buffer.byteLength(payload) } },
			(response) => {
				response.resume();
				resolve(response.statusCode ?? 0);
			},
		);
		request.on('error', () => resolve(0));
		request.end(payload);
	});
}

function readBody(request: IncomingMessage): Promise<string> {
	return new Promise((resolve) => {
		let body = '';
		request.setEncoding('utf8');
		request.on('data', (chunk: string) => (body += chunk));
		request.on('end', () => resolve(body));
	});
}

// Runs in the page. Besides what codon-loops says about a click, it names what the viewer knows there: the place, the file, the PDF page, and the address, which names what is open.
const watcherScript = `import { watch } from '${prefix}loops/index.js';
watch(window, {
	send(event) {
		fetch('${prefix}locus', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ event, link: location.href }) });
	},
	context: [
		(event, target) => {
			const element = target instanceof Element ? target : target?.parentElement;
			const facts = {
				place: element?.closest('[data-place]')?.getAttribute('data-place'),
				file: element?.closest('[data-file]')?.getAttribute('data-file'),
				pdfPage: element?.closest('.page[data-page-number]')?.getAttribute('data-page-number'),
				address: location.search,
			};
			return Object.fromEntries(Object.entries(facts).filter(([, value]) => value));
		},
	],
});
`;

/**
 * The relay, for a server on `port` whose pages Codon's window for `workspace` should hear about; undefined, with the reason printed, when Codon isn't installed.
 * Codon itself may come and go: each event finds its server again, and one that finds none is dropped.
 */
export function codonLocus(workspace: string, port: number): CodonLocus | undefined {
	const extension = codonExtension();
	const loopsPackage = extension && dependencyNamed(extension, 'codon-loops');
	const loops = extension && loopsPackage && path.join(extension, 'node_modules', loopsPackage, 'dist');
	const highlights = extension && path.join(extension, 'node_modules/gooder-highlights/dist/places');
	if (!loops || !highlights || !existsSync(loops) || !existsSync(highlights)) {
		console.log('Codon locus: no Codon extension with codon-loops found under ~/.vscode/extensions, so clicks are not reported.');
		return undefined;
	}
	const origin = `http://localhost:${port}`;
	const host = { name: 'gooder-pdf-viewer-example', prefix: `${origin}/`, endpoint: `${origin}${prefix}host` };

	async function report(body: string): Promise<void> {
		const codon = codonPort(workspace);
		if (!codon) return;
		const { event, link } = JSON.parse(body) as { event: unknown; link: string };
		const address = new URL(link);
		const locus = { page: `${address.origin}${address.pathname}`, event, link };
		if ((await postToCodon(codon, '/locus', locus)) !== 404) return;
		// Codon forgets its hosts when its window reloads: say who we are again, then send the event again.
		await postToCodon(codon, '/hosts', host);
		await postToCodon(codon, '/locus', locus);
	}

	return {
		handle(request, response, urlPath) {
			if (!urlPath.startsWith(prefix)) return false;
			const route = urlPath.slice(prefix.length);
			if (route === 'watch.js') {
				response.writeHead(200, { 'content-type': 'text/javascript' }).end(watcherScript);
				return true;
			}
			if (route === 'locus' && request.method === 'POST') {
				void readBody(request)
					.then(report)
					.catch(() => undefined);
				response.writeHead(204).end();
				return true;
			}
			if (route === 'host') {
				// Codon hands an agent's comment tools on to a host's endpoint; this one keeps no comments.
				response.writeHead(501, { 'content-type': 'application/json' }).end(JSON.stringify({ error: 'the example server keeps no comments' }));
				return true;
			}
			const file = fileUnder(loops, `${prefix}loops/`, urlPath) ?? fileUnder(highlights, `${prefix}highlights/`, urlPath);
			if (!file) return false;
			sendFile(file, request, response);
			return true;
		},
		sendPage(file, response) {
			// The import map must come before any module script, so the tags go first in the head.
			const tags = `<script type="importmap">{"imports":{"gooder-highlights/places":"${prefix}highlights/index.js"}}</script><script type="module" src="${prefix}watch.js"></script>`;
			const html = readFileSync(file, 'utf8').replace(/<head[^>]*>/i, (head) => `${head}${tags}`);
			response.writeHead(200, { 'content-type': 'text/html', 'cache-control': 'no-store' }).end(html);
		},
	};
}

import type { PDFDocumentLoadingTask, PDFDocumentProxy, PDFPageProxy } from 'pdfjs-dist';
import type { EventBus, PDFFindController, PDFLinkService, PDFViewer } from 'pdfjs-dist/web/pdf_viewer.mjs';
import { Scrollbar, type ScrollMarker } from 'vugluscr';
import { CatalogueIndex, loadCatalogue, placeBoxes, placePage, type Box, type Catalogue, type CatalogueFile, type Place, type ResolvedFile, type View, type ViewNode } from './catalogue.ts';
import { pageBox } from './geometry.ts';
import type { Target } from './link.ts';
import { renderMarkdown } from './markdown.ts';

export interface MountOptions extends Target {
	/** The catalogue itself, or the URL of its JSON file. */
	catalogue: Catalogue | string | URL;
	/** Where the files' paths are resolved: by default the catalogue's own address, or the page's for a catalogue passed as an object. */
	baseUrl?: string | URL;
	/** Passed to `fetch` for a catalogue given by URL: headers, credentials. */
	catalogueRequest?: RequestInit;
	/**
	 * Decides how each file is fetched: returns its address, or its address with headers and credentials, for a file behind a sign-in or a CDN.
	 * `url` is the address the viewer would use; return it unchanged to keep it.
	 */
	resolveFile?: (file: CatalogueFile, url: string) => string | FileRequest | Promise<string | FileRequest>;
	/** Folder holding the package's `pdfjs` files (worker, fonts, decoders); the `pdfjs` folder beside the package's script by default. */
	assetsUrl?: string | URL;
	/** Whether the sidebar starts open; it does by default. */
	sidebar?: boolean;
	/** Id of the view whose tab the sidebar starts on; the list of files by default. */
	view?: string;
	/** How many entries a list in the sidebar shows before a "Show more" button; 40 by default, 0 for no limit. */
	listLimit?: number;
}

/** How the viewer fetches a file, as `resolveFile` returns it. */
export interface FileRequest {
	url: string;
	/** Sent with every request for the file, for example `{ Authorization: 'Bearer …' }`. */
	headers?: Record<string, string>;
	/** Whether cookies and other credentials go with a request to another origin. */
	withCredentials?: boolean;
}

export interface PlaceChosen {
	file: CatalogueFile;
	place: Place;
}

export interface HighlightsChanged {
	/** The highlighted places, in the order they were added. */
	highlights: Place[];
}

export interface FileOpened {
	file: CatalogueFile;
	pageCount: number;
	/** Whether the reader opened it from the sidebar, rather than the host or a link. */
	chosen: boolean;
}

export interface ViewerEvents {
	/** The reader chose a place, in the sidebar or on the page. */
	place: PlaceChosen;
	/** The reader added a place to the highlights, removed one, or cleared them. */
	highlights: HighlightsChanged;
	/** A file finished opening. */
	file: FileOpened;
	/** Something failed; the viewer shows the message too. */
	error: Error;
}

export interface Viewer {
	/** The element the viewer created inside the one it was mounted into. */
	readonly element: HTMLElement;
	/** Focuses a place, sets the highlights, or opens a file at a page, zoom or search. */
	open(target: Target): Promise<void>;
	/** The highlighted places, in the order they were added. */
	highlights(): Place[];
	/** Replaces the highlights with the places of these ids. */
	setHighlights(placeIds: string[]): Promise<void>;
	/** Replaces the catalogue; the focused and highlighted places stay if they are still there. */
	setCatalogue(catalogue: Catalogue | string | URL, baseUrl?: string | URL): Promise<void>;
	/** Listens to an event; returns a function that stops listening. */
	on<Name extends keyof ViewerEvents>(name: Name, listener: (event: ViewerEvents[Name]) => void): () => void;
	/** Removes the viewer and frees the open file. */
	destroy(): void;
}

type Pdfjs = typeof import('pdfjs-dist');
type Components = typeof import('pdfjs-dist/web/pdf_viewer.mjs');

interface Engine {
	pdfjs: Pdfjs;
	components: Components;
	eventBus: EventBus;
	linkService: PDFLinkService;
	findController: PDFFindController;
	pdfViewer: PDFViewer;
}

interface GroupNode {
	key: string;
	name: string;
	count: number;
	groups: Map<string, GroupNode>;
	items: ({ group: GroupNode } | { place: Place })[];
}

interface Focus {
	place: Place;
	/** Replaces the place's label while it stays in focus. */
	label?: string;
}

let modules: Promise<{ pdfjs: Pdfjs; components: Components }> | undefined;

function loadModules(): Promise<{ pdfjs: Pdfjs; components: Components }> {
	modules ??= (async () => {
		const pdfjs = await import('pdfjs-dist');
		const components = await import('pdfjs-dist/web/pdf_viewer.mjs');
		return { pdfjs, components };
	})();
	return modules;
}

const moduleUrl = import.meta.url;
const keySeparator = '\u001f';

const template = `
	<header class="toolbar">
		<button type="button" class="sidebar_toggle" aria-pressed="true" title="Files and places">☰</button>
		<span class="group">
			<button type="button" data-action="previous" title="Previous page">‹</button>
			<input class="page_number" inputmode="numeric" aria-label="Page number" value="1">
			<span class="page_count">/ 0</span>
			<button type="button" data-action="next" title="Next page">›</button>
		</span>
		<span class="group">
			<button type="button" data-action="zoom_out" title="Zoom out">−</button>
			<output class="zoom_level">100%</output>
			<button type="button" data-action="zoom_in" title="Zoom in">+</button>
			<button type="button" data-action="actual_size" title="Actual size (Ctrl+0)" aria-label="Actual size"><span class="icon icon_actual_size"></span></button>
			<button type="button" data-action="fit" title="Fit the width" aria-label="Fit the width"><span class="icon icon_fit"></span></button>
		</span>
		<input type="search" class="search" placeholder="Search (Enter, Shift+Enter)" aria-label="Search the file">
	</header>
	<div class="body">
		<aside class="places" aria-label="Files and places">
			<section class="highlights" aria-label="Highlights" hidden>
				<header>
					<h2>Highlights <span class="count"></span></h2>
					<button type="button" class="clear">Clear</button>
				</header>
				<ol></ol>
			</section>
			<nav class="tabs" role="tablist" hidden></nav>
			<ol class="tree" role="tabpanel"></ol>
			<div class="divider" role="separator" tabindex="0" aria-orientation="horizontal" aria-label="Resize the details" aria-valuemin="0" aria-valuemax="100" hidden></div>
			<section class="details" aria-label="Details of the place" hidden></section>
		</aside>
		<div class="pages"><div class="pdfViewer"></div></div>
	</div>
	<p class="message" role="alert" hidden></p>
`;

/** Mounts a viewer into `host`. It opens `options.place`, `options.file` or `options.highlight` at once if given; otherwise it waits for {@link Viewer.open}. */
export function mount(host: HTMLElement, options: MountOptions): Viewer {
	const root = document.createElement('div');
	root.className = 'gooder_pdf_viewer';
	root.innerHTML = template;
	if (options.sidebar === false) root.classList.add('sidebar_closed');
	host.append(root);

	const element = <Type extends HTMLElement>(selector: string) => root.querySelector(selector) as Type;
	const sidebarToggle = element<HTMLButtonElement>('.sidebar_toggle');
	const pageInput = element<HTMLInputElement>('.page_number');
	const pageCountText = element<HTMLElement>('.page_count');
	const zoomText = element<HTMLOutputElement>('.zoom_level');
	const searchInput = element<HTMLInputElement>('.search');
	const highlightSection = element<HTMLElement>('.highlights');
	const highlightCount = element<HTMLElement>('.highlights h2 .count');
	const highlightList = element<HTMLOListElement>('.highlights ol');
	const tabList = element<HTMLElement>('.tabs');
	const tree = element<HTMLOListElement>('.tree');
	const sidebar = element<HTMLElement>('.places');
	const divider = element<HTMLElement>('.divider');
	const detailsSection = element<HTMLElement>('.details');
	const pagesElement = element<HTMLDivElement>('.pages');
	const viewerElement = element<HTMLDivElement>('.pdfViewer');
	const messageText = element<HTMLElement>('.message');
	sidebarToggle.setAttribute('aria-pressed', String(options.sidebar !== false));

	// The document's scrollbar is vugluscr's rail, which marks where the place in focus and the highlights are. Its width is the stylesheet's,
	// read once, so the pages can leave room for it.
	const railWidth = parseFloat(getComputedStyle(root).getPropertyValue('--gooder_pdf_scrollbar_width')) || 14;
	const rail = new Scrollbar({ scrollContainer: pagesElement, contentElement: viewerElement, showMinimap: false, track: { width: railWidth } });
	const railLayout = rail.onLayout(() => run(paintRail));
	// The rail paints on a canvas, which takes a colour but not a custom property, so the property is resolved through an element's colour.
	const colourProbe = document.createElement('span');
	colourProbe.hidden = true;
	root.append(colourProbe);
	const resolvedColour = (property: string) => {
		colourProbe.style.color = `var(${property})`;
		return getComputedStyle(colourProbe).color;
	};

	const assetsUrl = new URL(options.assetsUrl ?? new URL('./pdfjs/', moduleUrl), document.baseURI);
	const listeners = new Map<keyof ViewerEvents, Set<(event: never) => void>>();
	let index: CatalogueIndex | undefined;
	let current: { file: ResolvedFile; pdf: PDFDocumentProxy } | undefined;
	let focus: Focus | undefined;
	let highlights: Place[] = [];
	let loading: PDFDocumentLoadingTask | undefined;
	let openCount = 0;
	let lastQuery = '';
	let destroyed = false;
	let activeView = options.view;
	let placesHidden = false;
	const openNodes = new Set<string>();
	const shownCounts = new Map<string, number>();
	const listLimit = options.listLimit === 0 ? Infinity : (options.listLimit ?? 40);
	let nodesOfPlace = new Map<string, string[]>();

	const groupNames = (place: Place) =>
		typeof place.group === 'string'
			? place.group
					.split('/')
					.map((name) => name.trim())
					.filter(Boolean)
			: [];
	const fileKey = (fileId: string) => `files${keySeparator}${fileId}`;

	/** 1-based position of the place in the highlights; 0 when it is not highlighted. */
	const highlightNumber = (placeId: string) => highlights.findIndex((place) => place.id === placeId) + 1;
	const isFocus = (placeId: string) => focus?.place.id === placeId;
	const labelOf = (place: Place) => (isFocus(place.id) && focus?.label) || place.label || place.quote || place.id;
	const isMarked = (placeId: string) => isFocus(placeId) || highlightNumber(placeId) > 0;

	const emit = <Name extends keyof ViewerEvents>(name: Name, event: ViewerEvents[Name]) => {
		for (const listener of listeners.get(name) ?? []) {
			try {
				(listener as (event: ViewerEvents[Name]) => void)(event);
			} catch (error) {
				console.error(error);
			}
		}
	};

	const emitHighlights = () => emit('highlights', { highlights: [...highlights] });

	const showMessage = (text: string) => {
		messageText.textContent = text;
		messageText.hidden = false;
	};

	const reported = new WeakSet<Error>();
	const fail = (error: unknown): Error => {
		const failure = error instanceof Error ? error : new Error(String(error));
		if (reported.has(failure)) return failure;
		reported.add(failure);
		showMessage(failure.message);
		emit('error', failure);
		return failure;
	};

	/** Notes, for every place, the keys of the view branches that list it and of the branches above them. */
	const findNodesOfPlaces = (views: View[]) => {
		const found = new Map<string, string[]>();
		const walk = (nodes: ViewNode[], parentKey: string) => {
			for (const node of nodes) {
				const key = `${parentKey}${keySeparator}${node.name}`;
				for (const placeId of node.places ?? []) {
					let keys = found.get(placeId);
					if (!keys) {
						keys = [];
						found.set(placeId, keys);
					}
					let ancestor = key;
					while (ancestor.includes(keySeparator)) {
						keys.push(ancestor);
						ancestor = ancestor.slice(0, ancestor.lastIndexOf(keySeparator));
					}
				}
				walk(node.children ?? [], key);
			}
		};
		for (const view of views) walk(view.tree, view.id);
		return found;
	};

	const useCatalogue = (loaded: CatalogueIndex) => {
		index = loaded;
		nodesOfPlace = findNodesOfPlaces(loaded.views);
		// A catalogue that gives no place details keeps the whole sidebar for its lists.
		const hasDetails = loaded.catalogue.places.some((place) => Object.keys(place.details ?? {}).length > 0);
		divider.hidden = !hasDetails;
		detailsSection.hidden = !hasDetails;
		if (activeView !== undefined && !loaded.views.some((view) => view.id === activeView)) activeView = undefined;
	};

	const revealInTree = (place: Place) => {
		for (const key of nodesOfPlace.get(place.id) ?? []) openNodes.add(key);
		let key = fileKey(place.file);
		for (const name of groupNames(place)) {
			key += keySeparator + name;
			openNodes.add(key);
		}
	};

	const resolveCatalogue = async (catalogue: Catalogue | string | URL, baseUrl?: string | URL): Promise<CatalogueIndex> => {
		if (typeof catalogue === 'string' || catalogue instanceof URL) return loadCatalogue(new URL(catalogue, document.baseURI), { baseUrl, request: options.catalogueRequest });
		return new CatalogueIndex(catalogue, new URL(baseUrl ?? document.baseURI, document.baseURI).href);
	};

	let catalogueReady = resolveCatalogue(options.catalogue, options.baseUrl).then((loaded) => {
		useCatalogue(loaded);
		renderSidebar();
	});

	const engineReady: Promise<Engine> = loadModules().then(({ pdfjs, components }) => {
		if (!pdfjs.GlobalWorkerOptions.workerSrc) pdfjs.GlobalWorkerOptions.workerSrc = new URL('pdf.worker.min.mjs', assetsUrl).href;
		const eventBus = new components.EventBus();
		const linkService = new components.PDFLinkService({ eventBus });
		const findController = new components.PDFFindController({ eventBus, linkService });
		let pdfViewer: PDFViewer;
		try {
			pdfViewer = new components.PDFViewer({ container: pagesElement, viewer: viewerElement, eventBus, linkService, findController });
		} catch (error) {
			throw new Error(`The viewer could not start. Is the package's stylesheet loaded? (${error instanceof Error ? error.message : String(error)})`, { cause: error });
		}
		linkService.setViewer(pdfViewer);
		eventBus.on('pagechanging', ({ pageNumber }: { pageNumber: number }) => {
			pageInput.value = String(pageNumber);
		});
		eventBus.on('scalechanging', ({ scale }: { scale: number }) => {
			zoomText.value = `${Math.round(scale * 100)}%`;
		});
		eventBus.on('pagerendered', ({ pageNumber }: { pageNumber: number }) => drawMarks(engine, pageNumber));
		const engine = { pdfjs, components, eventBus, linkService, findController, pdfViewer };
		return engine;
	});

	function drawMarks(engine: Engine, pageNumber: number): void {
		if (!current) return;
		const pageView = engine.pdfViewer.getPageView(pageNumber - 1);
		const pdfPage: PDFPageProxy | undefined = pageView?.pdfPage;
		if (!pdfPage) return;
		const pageDiv: HTMLElement = pageView.div;
		for (const old of pageDiv.querySelectorAll('.place_mark')) old.remove();
		for (const place of current.file.places) {
			const highlighted = highlightNumber(place.id) > 0;
			const focused = isFocus(place.id);
			for (const box of placeBoxes(place)) {
				if (box.page !== pageNumber) continue;
				const fraction = pageBox(box.rect, pdfPage.view, pdfPage.rotate);
				const mark = document.createElement('button');
				mark.type = 'button';
				mark.className = ['place_mark', focused ? 'is_focus' : '', highlighted ? 'is_highlighted' : ''].filter(Boolean).join(' ');
				mark.dataset.place = place.id;
				mark.setAttribute('aria-label', place.label ?? place.quote ?? place.id);
				Object.assign(mark.style, {
					left: `calc(${fraction.left * 100}% - 2px)`,
					top: `calc(${fraction.top * 100}% - 2px)`,
					width: `calc(${fraction.width * 100}% + 4px)`,
					height: `calc(${fraction.height * 100}% + 4px)`,
				});
				pageDiv.append(mark);
			}
		}
	}

	/** Marks on the scrollbar where the highlights and the place in focus are, in their colours; the focus is painted last, over a highlight. */
	function paintRail(engine: Engine): void {
		const markers: ScrollMarker[] = [];
		if (current) {
			const contentTop = viewerElement.getBoundingClientRect().top;
			const colours = { highlight: resolvedColour('--gooder_pdf_highlight'), focus: resolvedColour('--gooder_pdf_focus') };
			const marked = [...highlights.filter((place) => !isFocus(place.id)).map((place) => ({ place, color: colours.highlight })), ...(focus ? [{ place: focus.place, color: colours.focus }] : [])];
			for (const { place, color } of marked) {
				if (place.file !== current.file.entry.id) continue;
				for (const box of placeBoxes(place)) {
					const pageView = engine.pdfViewer.getPageView(box.page - 1);
					if (!pageView) continue;
					// A page not yet fetched is laid out at the first page's size; its marker moves when the page arrives and the rail lays out again.
					const pdfPage: PDFPageProxy | undefined = pageView.pdfPage;
					const fraction = pageBox(box.rect, pdfPage?.view ?? pageView.viewport.viewBox, pdfPage?.rotate ?? pageView.viewport.rotation);
					const pageDiv: HTMLElement = pageView.div;
					const top = pageDiv.getBoundingClientRect().top - contentTop + pageDiv.clientTop + fraction.top * pageDiv.clientHeight;
					markers.push({ start: top, end: top + fraction.height * pageDiv.clientHeight, color });
				}
			}
		}
		rail.setMarkers(markers);
	}

	function redrawMarks(engine: Engine): void {
		paintRail(engine);
		if (!current) return;
		const pages = new Set(current.file.places.flatMap((place) => placeBoxes(place).map((box) => box.page)));
		for (const pageNumber of pages) {
			const pageView = engine.pdfViewer.getPageView(pageNumber - 1);
			if (pageView && pageView.renderingState !== engine.components.RenderingStates.INITIAL) drawMarks(engine, pageNumber);
		}
	}

	const textElement = (tag: string, className: string, text: string) => {
		const node = document.createElement(tag);
		node.className = className;
		node.textContent = text;
		return node;
	};

	const fileTitle = (fileId: string) => index?.file(fileId)?.entry.title ?? fileId;

	/** An icon: an empty element the stylesheet paints, so a host page can swap the picture with one custom property. */
	function pinIcon(kind: 'pin' | 'pinned' | 'unpin'): HTMLSpanElement {
		const icon = document.createElement('span');
		icon.className = `icon icon_${kind}`;
		icon.setAttribute('aria-hidden', 'true');
		return icon;
	}

	function highlightToggle(place: Place): HTMLButtonElement {
		const highlighted = highlightNumber(place.id) > 0;
		const toggle = document.createElement('button');
		toggle.type = 'button';
		toggle.className = highlighted ? 'highlight_toggle is_on' : 'highlight_toggle';
		toggle.dataset.toggleHighlight = place.id;
		toggle.title = highlighted ? 'Unpin from the highlights' : 'Pin to the highlights';
		toggle.setAttribute('aria-label', toggle.title);
		toggle.setAttribute('aria-pressed', String(highlighted));
		// A pinned place shows its pin; under the pointer or the keyboard the pin turns into the unpin icon, which is what a press does.
		toggle.append(pinIcon(highlighted ? 'pinned' : 'pin'));
		if (highlighted) toggle.append(pinIcon('unpin'));
		return toggle;
	}

	function placeItem(place: Place, showFile: boolean): HTMLLIElement {
		const button = document.createElement('button');
		button.type = 'button';
		button.dataset.place = place.id;
		if (isFocus(place.id)) button.setAttribute('aria-current', 'true');
		button.append(textElement('span', 'name', labelOf(place)));
		if (place.quote && labelOf(place) !== place.quote) button.append(textElement('q', '', place.quote));
		if (showFile) button.append(textElement('span', 'file', fileTitle(place.file)));
		const item = document.createElement('li');
		item.className = 'place';
		item.append(button, highlightToggle(place));
		return item;
	}

	function renderHighlights(): void {
		highlightSection.hidden = highlights.length === 0;
		highlightCount.textContent = String(highlights.length);
		const items: HTMLLIElement[] = [];
		for (const place of highlights) {
			const show = document.createElement('button');
			show.type = 'button';
			show.className = 'show';
			show.dataset.place = place.id;
			if (isFocus(place.id)) show.setAttribute('aria-current', 'true');
			show.append(textElement('span', 'name', labelOf(place)));
			if (place.quote && labelOf(place) !== place.quote) show.append(textElement('q', '', place.quote));
			if (place.file !== current?.file.entry.id) show.append(textElement('span', 'file', fileTitle(place.file)));
			const remove = document.createElement('button');
			remove.type = 'button';
			remove.className = 'remove';
			remove.dataset.toggleHighlight = place.id;
			remove.title = 'Unpin from the highlights';
			remove.setAttribute('aria-label', remove.title);
			remove.append(pinIcon('unpin'));
			const item = document.createElement('li');
			item.append(show, remove);
			items.push(item);
		}
		highlightList.replaceChildren(...items);
	}

	/** Renders the first entries of a list, those `keep` asks for, and a "Show more" button for the rest. */
	function capped<Entry>(entries: Entry[], key: string, render: (entry: Entry) => HTMLLIElement, keep: (entry: Entry) => boolean): HTMLLIElement[] {
		const shown = shownCounts.get(key) ?? listLimit;
		const items: HTMLLIElement[] = [];
		let hidden = 0;
		for (const [position, entry] of entries.entries()) {
			if (position < shown || keep(entry)) items.push(render(entry));
			else hidden++;
		}
		if (!hidden) return items;
		const more = textElement('button', 'more', `Show more (${hidden})`) as HTMLButtonElement;
		more.type = 'button';
		more.dataset.more = key;
		const item = document.createElement('li');
		item.className = 'more';
		item.append(more);
		items.push(item);
		return items;
	}

	const holdsMarked = (node: GroupNode): boolean => node.items.some((entry) => ('place' in entry ? isMarked(entry.place.id) : holdsMarked(entry.group)));

	function groupTree(places: Place[], rootKey: string): GroupNode {
		const top: GroupNode = { key: rootKey, name: '', count: 0, groups: new Map(), items: [] };
		for (const place of places) {
			let node = top;
			for (const name of groupNames(place)) {
				let child = node.groups.get(name);
				if (!child) {
					child = { key: node.key + keySeparator + name, name, count: 0, groups: new Map(), items: [] };
					node.groups.set(name, child);
					node.items.push({ group: child });
				}
				child.count++;
				node = child;
			}
			node.items.push({ place });
		}
		return top;
	}

	function foldable(key: string, name: string, count: number, isOpen: boolean, fill: (list: HTMLOListElement) => void): HTMLLIElement {
		const summary = document.createElement('summary');
		summary.dataset.node = key;
		summary.append(textElement('span', 'name', name), textElement('span', 'count', String(count)));
		const details = document.createElement('details');
		details.open = isOpen;
		details.append(summary);
		if (isOpen) {
			const list = document.createElement('ol');
			list.className = 'node_places';
			fill(list);
			details.append(list);
		}
		const item = document.createElement('li');
		item.className = 'node';
		item.append(details);
		return item;
	}

	function groupItems(node: GroupNode): HTMLLIElement[] {
		return capped(
			node.items,
			node.key,
			(entry) => {
				if ('place' in entry) return placeItem(entry.place, false);
				const group = entry.group;
				return foldable(group.key, group.name, group.count, openNodes.has(group.key), (list) => list.append(...groupItems(group)));
			},
			(entry) => ('place' in entry ? isMarked(entry.place.id) : holdsMarked(entry.group)),
		);
	}

	function fileItems(): HTMLLIElement[] {
		const files = [...(index?.files.values() ?? [])];
		return capped(
			files,
			'files',
			(resolved) => fileItem(resolved),
			(resolved) => resolved.entry.id === current?.file.entry.id,
		);
	}

	function fileItem(resolved: ResolvedFile): HTMLLIElement {
		const entry = resolved.entry;
		const isOpen = current?.file.entry.id === entry.id;
		const fileButton = document.createElement('button');
		fileButton.type = 'button';
		fileButton.className = 'file_name';
		fileButton.dataset.file = entry.id;
		fileButton.append(textElement('span', 'name', entry.title ?? entry.id), textElement('span', 'count', String(resolved.places.length)));
		const item = document.createElement('li');
		item.className = isOpen ? 'file is_open' : 'file';
		item.append(fileButton);
		if (!isOpen) return item;
		fileButton.setAttribute('aria-current', 'true');
		fileButton.setAttribute('aria-expanded', String(!placesHidden));
		if (placesHidden) return item;
		if (!resolved.places.length) {
			item.append(textElement('p', 'empty', 'No places in this file.'));
			return item;
		}
		const list = document.createElement('ol');
		list.className = 'file_places';
		list.append(...groupItems(groupTree(resolved.places, fileKey(entry.id))));
		item.append(list);
		return item;
	}

	function countPlaces(node: ViewNode): number {
		let count = node.places?.length ?? 0;
		for (const child of node.children ?? []) count += countPlaces(child);
		return count;
	}

	const viewHoldsMarked = (node: ViewNode): boolean => (node.places ?? []).some(isMarked) || (node.children ?? []).some(viewHoldsMarked);

	/** The branches and places listed under one branch of a view (or at its top), capped like every list. */
	function nodeItems(nodes: ViewNode[], placeIds: string[], key: string): HTMLLIElement[] {
		const entries: ({ node: ViewNode } | { place: Place })[] = nodes.map((node) => ({ node }));
		for (const placeId of placeIds) {
			const place = index?.place(placeId);
			if (place) entries.push({ place });
		}
		return capped(
			entries,
			key,
			(entry) => {
				if ('place' in entry) return placeItem(entry.place, entry.place.file !== current?.file.entry.id);
				const node = entry.node;
				const nodeKey = key + keySeparator + node.name;
				return foldable(nodeKey, node.name, countPlaces(node), openNodes.has(nodeKey), (list) => list.append(...nodeItems(node.children ?? [], node.places ?? [], nodeKey)));
			},
			(entry) => ('place' in entry ? isMarked(entry.place.id) : viewHoldsMarked(entry.node)),
		);
	}

	function renderTabs(): void {
		const views = index?.views ?? [];
		tabList.hidden = views.length === 0;
		if (tabList.hidden) return;
		const tab = (label: string, viewId: string | undefined) => {
			const button = textElement('button', 'tab', label) as HTMLButtonElement;
			button.type = 'button';
			button.setAttribute('role', 'tab');
			button.dataset.tab = viewId ?? '';
			button.setAttribute('aria-selected', String(activeView === viewId));
			return button;
		};
		tabList.replaceChildren(tab('Files', undefined), ...views.map((view) => tab(view.title ?? view.id, view.id)));
	}

	let detailsShown: { place?: Place; label: string } | undefined;
	const detailsPercent = () => (detailsSection.offsetHeight / sidebar.clientHeight) * 100;

	/** Shows the details of the place in focus under the lists; a value's Markdown arrives once the parser has loaded, unless the focus has moved on by then. */
	function renderDetails(): void {
		if (detailsSection.hidden) return;
		if (!divider.hasAttribute('aria-valuenow') && sidebar.clientHeight) divider.setAttribute('aria-valuenow', String(Math.round(detailsPercent())));
		const place = focus?.place;
		const label = place ? labelOf(place) : '';
		if (detailsShown && detailsShown.place === place && detailsShown.label === label) return;
		detailsShown = { place, label };
		detailsSection.scrollTop = 0;
		if (!place) {
			detailsSection.replaceChildren(textElement('p', 'empty', 'Choose a place to see its details.'));
			return;
		}
		const entries = Object.entries(place.details ?? {});
		const heading = textElement('h2', '', label);
		if (!entries.length) {
			detailsSection.replaceChildren(heading, textElement('p', 'empty', 'No details for this place.'));
			return;
		}
		const list = document.createElement('dl');
		const shown = detailsShown;
		for (const [name, markdown] of entries) {
			const value = document.createElement('dd');
			list.append(textElement('dt', '', name), value);
			renderMarkdown(markdown, 3).then(
				(fragment) => {
					if (detailsShown === shown) value.replaceChildren(fragment);
				},
				(error: unknown) => {
					value.textContent = markdown;
					fail(new Error(`The details could not be shown as Markdown: ${error instanceof Error ? error.message : String(error)}`, { cause: error }));
				},
			);
		}
		detailsSection.replaceChildren(heading, list);
	}

	/** Redraws the sidebar; with `reveal`, scrolls the tree to the place shown last, if it is listed. */
	function renderSidebar(reveal?: Place): void {
		if (!index) return;
		const scrollTop = tree.scrollTop;
		renderHighlights();
		renderTabs();
		renderDetails();
		const view = index.views.find((candidate) => candidate.id === activeView);
		tree.replaceChildren(...(view ? nodeItems(view.tree, [], view.id) : fileItems()));
		tree.scrollTop = scrollTop;
		if (!reveal) return;
		const shown = tree.querySelector<HTMLElement>(`[data-place="${CSS.escape(reveal.id)}"]`) ?? tree.querySelector<HTMLElement>('.file_name[aria-current]');
		if (!shown) return;
		const top = shown.getBoundingClientRect().top - tree.getBoundingClientRect().top + tree.scrollTop;
		if (top < tree.scrollTop || top + shown.offsetHeight > tree.scrollTop + tree.clientHeight) tree.scrollTop = top - tree.clientHeight / 3;
	}

	/** Where a box is on screen, as the browser measures it; undefined for a page beyond the open file. */
	async function screenRect(engine: Engine, box: Box): Promise<DOMRect | undefined> {
		if (!current || box.page > current.pdf.numPages) return undefined;
		const pageView = engine.pdfViewer.getPageView(box.page - 1);
		if (!pageView) return undefined;
		if (!pageView.pdfPage) pageView.setPdfPage(await current.pdf.getPage(box.page));
		const pdfPage: PDFPageProxy = pageView.pdfPage;
		const fraction = pageBox(box.rect, pdfPage.view, pdfPage.rotate);
		const pageRect = (pageView.div as HTMLElement).getBoundingClientRect();
		return new DOMRect(pageRect.left + fraction.left * pageRect.width, pageRect.top + fraction.top * pageRect.height, fraction.width * pageRect.width, fraction.height * pageRect.height);
	}

	/**
	 * Brings a place into view, centred, only when none of it shows: a place the reader can already see, even in part, stays where it is,
	 * so choosing it, on the page above all, never moves the page under them.
	 */
	async function scrollToPlace(engine: Engine, place: Place): Promise<void> {
		if (!current) return;
		const boxes = placeBoxes(place);
		if (boxes.length === 0) {
			engine.pdfViewer.scrollPageIntoView({ pageNumber: Math.min(placePage(place), current.pdf.numPages) });
			return;
		}
		const view = pagesElement.getBoundingClientRect();
		const right = view.left + pagesElement.clientWidth;
		const bottom = view.top + pagesElement.clientHeight;
		let first: DOMRect | undefined;
		for (const box of boxes) {
			const rect = await screenRect(engine, box);
			if (!rect) continue;
			first ??= rect;
			if (rect.right > view.left && rect.left < right && rect.bottom > view.top && rect.top < bottom) return;
		}
		if (!first) return;
		pagesElement.scrollTo({
			top: pagesElement.scrollTop + first.top + first.height / 2 - view.top - pagesElement.clientHeight / 2,
			left: pagesElement.scrollLeft + first.left + first.width / 2 - view.left - pagesElement.clientWidth / 2,
		});
	}

	function find(engine: Engine, query: string, findPrevious: boolean): void {
		const again = query === lastQuery && query !== '';
		lastQuery = query;
		engine.eventBus.dispatch('find', { source: null, type: again ? 'again' : '', query, caseSensitive: false, entireWord: false, highlightAll: true, findPrevious, matchDiacritics: false });
	}

	async function loadFile(engine: Engine, resolved: ResolvedFile, openNumber: number): Promise<boolean> {
		await loading?.destroy();
		const answer = options.resolveFile ? await options.resolveFile(resolved.entry, resolved.url) : resolved.url;
		const request: FileRequest = typeof answer === 'string' ? { url: answer } : answer;
		if (openNumber !== openCount || destroyed) return false;
		loading = engine.pdfjs.getDocument({
			url: new URL(request.url, document.baseURI).href,
			httpHeaders: request.headers,
			withCredentials: request.withCredentials,
			wasmUrl: new URL('wasm/', assetsUrl).href,
			cMapUrl: new URL('cmaps/', assetsUrl).href,
			cMapPacked: true,
			standardFontDataUrl: new URL('standard_fonts/', assetsUrl).href,
			iccUrl: new URL('iccs/', assetsUrl).href,
		});
		const task = loading;
		let pdf: PDFDocumentProxy;
		try {
			pdf = await task.promise;
		} catch (error) {
			if (openNumber !== openCount) return false;
			throw new Error(`The file "${resolved.entry.id}" could not be opened from ${resolved.url}: ${error instanceof Error ? error.message : String(error)}`, { cause: error });
		} finally {
			if (loading === task) loading = undefined;
		}
		if (openNumber !== openCount || destroyed) {
			await pdf.loadingTask.destroy();
			return false;
		}
		const previous = current?.pdf;
		const pagesReady = new Promise<void>((resolve) => engine.eventBus.on('pagesinit', () => resolve(), { once: true }));
		lastQuery = '';
		engine.pdfViewer.setDocument(pdf);
		engine.linkService.setDocument(pdf, null);
		current = { file: resolved, pdf };
		placesHidden = false;
		pageCountText.textContent = `/ ${pdf.numPages}`;
		await pagesReady;
		await previous?.loadingTask.destroy();
		return true;
	}

	/** Opens `fileId` unless it is open already; returns false when a later call took over. */
	async function showFile(engine: Engine, fileId: string, openNumber: number, chosen: boolean, zoom?: number): Promise<boolean> {
		const resolved = index?.file(fileId);
		if (!resolved) throw new Error(`There is no file "${fileId}" in the catalogue.`);
		if (current?.file.entry.id === resolved.entry.id && current.file.url === resolved.url) {
			current.file = resolved;
			if (zoom) engine.pdfViewer.currentScaleValue = String(zoom / 100);
			return true;
		}
		if (!(await loadFile(engine, resolved, openNumber))) return false;
		engine.pdfViewer.currentScaleValue = String((zoom ?? 100) / 100);
		emit('file', { file: resolved.entry, pageCount: current!.pdf.numPages, chosen });
		return true;
	}

	/** Shows a place: opens its file if needed, unfolds the branches listing it, redraws, and scrolls to it. */
	async function showPlace(place: Place, chosen: boolean): Promise<boolean> {
		const openNumber = ++openCount;
		const engine = await engineReady;
		if (!(await showFile(engine, place.file, openNumber, chosen))) return false;
		revealInTree(place);
		renderSidebar(place);
		redrawMarks(engine);
		await scrollToPlace(engine, place);
		return true;
	}

	const findPlaces = (placeIds: string[]): Place[] => {
		const found: Place[] = [];
		for (const placeId of placeIds) {
			const place = index?.place(placeId);
			if (!place) throw new Error(`There is no place "${placeId}" in the catalogue.`);
			if (!found.includes(place)) found.push(place);
		}
		return found;
	};

	async function open(target: Target): Promise<void> {
		const openNumber = ++openCount;
		try {
			const engine = await engineReady;
			await catalogueReady;
			if (openNumber !== openCount || destroyed || !index) return;
			const [place] = target.place ? findPlaces([target.place]) : [];
			const highlighted = target.highlight ? findPlaces(target.highlight) : undefined;
			if (place && target.file && place.file !== target.file) throw new Error(`The place "${place.id}" is in the file "${place.file}", not "${target.file}".`);
			const fileId = place?.file ?? target.file ?? highlighted?.[0]?.file;
			if (!fileId) throw new Error('Name a file, a place or highlights to open.');
			messageText.hidden = true;
			if (!(await showFile(engine, fileId, openNumber, false, target.zoom))) return;
			focus = place ? { place, label: target.label } : undefined;
			if (highlighted) highlights = highlighted;
			const shown = place ?? (target.page ? undefined : highlights.find((entry) => entry.file === fileId));
			for (const entry of [...highlights, ...(place ? [place] : [])]) revealInTree(entry);
			renderSidebar(shown);
			redrawMarks(engine);
			if (shown) {
				await scrollToPlace(engine, shown);
			} else if (target.page) {
				engine.pdfViewer.currentPageNumber = Math.min(target.page, engine.pdfViewer.pagesCount);
			}
			if (target.find) {
				searchInput.value = target.find;
				find(engine, target.find, false);
			}
		} catch (error) {
			if (openNumber !== openCount || destroyed) return;
			throw fail(error);
		}
	}

	/** The reader chose a place, in the sidebar or on the page: it is focused and shown. */
	async function choose(placeId: string): Promise<void> {
		const place = index?.place(placeId);
		if (!place) return;
		focus = { place };
		try {
			if (!(await showPlace(place, true))) return;
		} catch (error) {
			fail(error);
			return;
		}
		const file = index?.file(place.file)?.entry;
		if (file) emit('place', { file, place });
	}

	async function toggleHighlight(placeId: string): Promise<void> {
		const place = index?.place(placeId);
		if (!place) return;
		highlights = highlightNumber(placeId) ? highlights.filter((entry) => entry.id !== placeId) : [...highlights, place];
		await refresh();
		emitHighlights();
	}

	async function setHighlights(placeIds: string[]): Promise<void> {
		await catalogueReady;
		try {
			highlights = findPlaces(placeIds);
		} catch (error) {
			throw fail(error);
		}
		for (const place of highlights) revealInTree(place);
		await refresh();
	}

	async function refresh(): Promise<void> {
		renderSidebar();
		redrawMarks(await engineReady);
	}

	async function setCatalogue(catalogue: Catalogue | string | URL, baseUrl?: string | URL): Promise<void> {
		catalogueReady = resolveCatalogue(catalogue, baseUrl).then(useCatalogue);
		try {
			await catalogueReady;
		} catch (error) {
			throw fail(error);
		}
		const loaded = index!;
		highlights = highlights.flatMap((place) => loaded.place(place.id) ?? []);
		const focusedPlace = focus ? loaded.place(focus.place.id) : undefined;
		focus = focusedPlace ? { place: focusedPlace, label: focus?.label } : undefined;
		renderSidebar();
		if (!current || destroyed) return;
		const engine = await engineReady;
		const resolved = loaded.file(current.file.entry.id);
		if (!resolved) {
			showMessage(`The file "${current.file.entry.id}" is no longer in the catalogue.`);
			return;
		}
		if (resolved.url !== current.file.url) {
			const openNumber = ++openCount;
			await showFile(engine, resolved.entry.id, openNumber, false);
		}
		current.file = resolved;
		renderSidebar();
		redrawMarks(engine);
	}

	const run = (action: (engine: Engine) => void) => {
		engineReady.then(action, () => {});
	};

	root.addEventListener('click', (event) => {
		const target = event.target as HTMLElement;
		const toggleId = target.closest<HTMLElement>('[data-toggle-highlight]')?.dataset.toggleHighlight;
		if (toggleId) {
			void toggleHighlight(toggleId);
			return;
		}
		if (target.closest('.highlights .clear')) {
			highlights = [];
			void refresh().then(emitHighlights);
			return;
		}
		const moreKey = target.closest<HTMLElement>('[data-more]')?.dataset.more;
		if (moreKey) {
			shownCounts.set(moreKey, (shownCounts.get(moreKey) ?? listLimit) + listLimit);
			renderSidebar();
			return;
		}
		const placeId = target.closest<HTMLElement>('[data-place]')?.dataset.place;
		if (placeId) {
			void choose(placeId);
			return;
		}
		const tabButton = target.closest<HTMLElement>('[data-tab]');
		if (tabButton) {
			activeView = tabButton.dataset.tab || undefined;
			renderSidebar(focus?.place);
			return;
		}
		const nodeSummary = target.closest<HTMLElement>('summary[data-node]');
		if (nodeSummary?.dataset.node) {
			event.preventDefault();
			const key = nodeSummary.dataset.node;
			if (!openNodes.delete(key)) openNodes.add(key);
			renderSidebar();
			return;
		}
		const fileId = target.closest<HTMLElement>('[data-file]')?.dataset.file;
		if (fileId && fileId === current?.file.entry.id) {
			placesHidden = !placesHidden;
			renderSidebar();
			return;
		}
		if (fileId) {
			const openNumber = ++openCount;
			engineReady
				.then(async (engine) => {
					if (await showFile(engine, fileId, openNumber, true)) renderSidebar();
				})
				.catch(fail);
			return;
		}
		if (target.closest('.sidebar_toggle')) {
			const closed = root.classList.toggle('sidebar_closed');
			sidebarToggle.setAttribute('aria-pressed', String(!closed));
			return;
		}
		const action = target.closest<HTMLElement>('[data-action]')?.dataset.action;
		if (!action) return;
		run(({ pdfViewer }) => {
			if (action === 'previous' && pdfViewer.currentPageNumber > 1) pdfViewer.currentPageNumber -= 1;
			if (action === 'next' && pdfViewer.currentPageNumber < pdfViewer.pagesCount) pdfViewer.currentPageNumber += 1;
		});
		if (action === 'zoom_in' || action === 'zoom_out' || action === 'actual_size' || action === 'fit') zoom(action);
	});

	/** Sets how much of the sidebar the details take, in percent, within what leaves both parts usable. */
	function setDetailsHeight(percent: number): void {
		const sidebarHeight = sidebar.clientHeight;
		if (!sidebarHeight) return;
		const fontSize = parseFloat(getComputedStyle(sidebar).fontSize);
		const smallest = ((3 * fontSize) / sidebarHeight) * 100;
		const largest = 100 - ((6 * fontSize) / sidebarHeight) * 100;
		const height = Math.min(Math.max(percent, smallest), largest);
		detailsSection.style.height = `${height}%`;
		divider.setAttribute('aria-valuenow', String(Math.round(height)));
	}

	divider.addEventListener('pointerdown', (event) => {
		if (event.button !== 0) return;
		event.preventDefault();
		divider.setPointerCapture(event.pointerId);
		divider.classList.add('is_dragged');
	});
	divider.addEventListener('pointermove', (event) => {
		if (!divider.hasPointerCapture(event.pointerId)) return;
		const bottom = sidebar.getBoundingClientRect().bottom;
		setDetailsHeight(((bottom - event.clientY) / sidebar.clientHeight) * 100);
	});
	const endDrag = () => divider.classList.remove('is_dragged');
	divider.addEventListener('pointerup', endDrag);
	divider.addEventListener('pointercancel', endDrag);
	divider.addEventListener('keydown', (event) => {
		const step = { ArrowUp: 5, ArrowDown: -5 }[event.key];
		if (!step) return;
		event.preventDefault();
		setDetailsHeight(detailsPercent() + step);
	});

	pageInput.addEventListener('change', () => {
		const pageNumber = Number(pageInput.value);
		run(({ pdfViewer }) => {
			if (Number.isInteger(pageNumber) && pageNumber >= 1 && pageNumber <= pdfViewer.pagesCount) {
				pdfViewer.currentPageNumber = pageNumber;
				return;
			}
			pageInput.value = String(pdfViewer.currentPageNumber);
		});
	});

	pagesElement.addEventListener('click', (event) => {
		if (event.target instanceof HTMLElement && event.target.closest('.place_mark, a')) return;
		if (!(globalThis.getSelection?.()?.isCollapsed ?? true)) return;
		const pageDiv = (event.target as HTMLElement).closest('.page');
		if (!pageDiv) return;
		let smallest: HTMLElement | undefined;
		let smallestArea = Infinity;
		for (const mark of pageDiv.querySelectorAll<HTMLElement>('.place_mark')) {
			const rect = mark.getBoundingClientRect();
			if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) continue;
			const area = rect.width * rect.height;
			if (area < smallestArea) {
				smallest = mark;
				smallestArea = area;
			}
		}
		if (smallest?.dataset.place) void choose(smallest.dataset.place);
	});

	/** Zooms the document in or out by the toolbar's step, to its actual size or to the page's width; the sidebar and toolbar keep their size. */
	function zoom(how: 'zoom_in' | 'zoom_out' | 'actual_size' | 'fit'): void {
		run(({ pdfViewer }) => {
			if (how === 'zoom_in') pdfViewer.currentScale = Math.min(pdfViewer.currentScale * 1.1, 10);
			if (how === 'zoom_out') pdfViewer.currentScale = Math.max(pdfViewer.currentScale / 1.1, 0.1);
			if (how === 'actual_size') pdfViewer.currentScaleValue = '1';
			if (how === 'fit') pdfViewer.currentScaleValue = 'page-width';
		});
	}

	// Ctrl (⌘ on a Mac) with the wheel, and a touchpad's pinch, which arrives as the same, zoom the document about the point under the pointer
	// instead of the browser zooming the whole page.
	let wheelDelta = 0;
	pagesElement.addEventListener(
		'wheel',
		(event) => {
			if (!(event.ctrlKey || event.metaKey) || event.altKey) return;
			const delta = event.deltaY;
			if (!delta) return;
			event.preventDefault();
			const pixels = event.deltaMode === WheelEvent.DOM_DELTA_LINE ? 40 : event.deltaMode === WheelEvent.DOM_DELTA_PAGE ? 800 : 1;
			// A touchpad sends many small deltas that PDF.js would round away, so they add up until they make a visible step; a wheel's notch is one zoom button's step.
			wheelDelta += delta * pixels;
			const scaleFactor = 1.1 ** (-wheelDelta / 100);
			if (Math.abs(scaleFactor - 1) < 0.02) return;
			wheelDelta = 0;
			const { clientX, clientY } = event;
			run(({ pdfViewer }) => {
				// The spot of the page under the pointer is put back under it after the zoom, however the page was laid out: centred,
				// fitted to the width or narrower than the view, where PDF.js's own origin leaves it off to the side.
				const pageDiv = document.elementFromPoint(clientX, clientY)?.closest<HTMLElement>('.page');
				const before = pageDiv?.getBoundingClientRect();
				pdfViewer.updateScale({ scaleFactor });
				if (!pageDiv || !before) return;
				const after = pageDiv.getBoundingClientRect();
				pagesElement.scrollBy(after.left + ((clientX - before.left) * after.width) / before.width - clientX, after.top + ((clientY - before.top) * after.height) / before.height - clientY);
			});
		},
		{ passive: false },
	);

	// Ctrl (⌘) with +, - or 0 zooms the document instead of the whole page, while the reader is in the viewer: the pointer over it or the focus in it,
	// so a host page keeps the keys everywhere else.
	let pointerInside = false;
	root.addEventListener('pointerenter', () => (pointerInside = true));
	root.addEventListener('pointerleave', () => (pointerInside = false));
	const zoomKeys: Record<string, 'zoom_in' | 'zoom_out' | 'actual_size'> = { '+': 'zoom_in', '=': 'zoom_in', '-': 'zoom_out', '0': 'actual_size' };
	const onZoomKey = (event: KeyboardEvent) => {
		if (!(event.ctrlKey || event.metaKey) || event.altKey) return;
		const how = zoomKeys[event.key];
		if (!how || !(pointerInside || root.contains(document.activeElement))) return;
		event.preventDefault();
		zoom(how);
	};
	document.addEventListener('keydown', onZoomKey);

	searchInput.addEventListener('keydown', (event) => {
		if (event.key !== 'Enter') return;
		event.preventDefault();
		run((engine) => find(engine, searchInput.value, event.shiftKey));
	});

	searchInput.addEventListener('input', () => {
		if (searchInput.value === '') run((engine) => find(engine, '', false));
	});

	let resizeFrame = 0;
	const resizeObserver = new ResizeObserver(() => {
		cancelAnimationFrame(resizeFrame);
		resizeFrame = requestAnimationFrame(() =>
			run(({ pdfViewer }) => {
				const scaleValue = pdfViewer.currentScaleValue;
				if (current && (scaleValue === 'page-width' || scaleValue === 'page-fit' || scaleValue === 'auto')) pdfViewer.currentScaleValue = scaleValue;
			}),
		);
	});
	resizeObserver.observe(pagesElement);

	engineReady.catch(fail);
	catalogueReady.catch(fail);
	if (options.file || options.place || options.highlight?.length) {
		const { file, place, highlight, label, page, zoom, find: query } = options;
		open({ file, place, highlight, label, page, zoom, find: query }).catch(() => {});
	}

	return {
		element: root,
		open,
		highlights: () => [...highlights],
		setHighlights,
		setCatalogue,
		on(name, listener) {
			let named = listeners.get(name);
			if (!named) {
				named = new Set();
				listeners.set(name, named);
			}
			named.add(listener as (event: never) => void);
			return () => named.delete(listener as (event: never) => void);
		},
		destroy() {
			if (destroyed) return;
			destroyed = true;
			openCount++;
			resizeObserver.disconnect();
			cancelAnimationFrame(resizeFrame);
			void loading?.destroy();
			const pdf = current?.pdf;
			current = undefined;
			run(({ pdfViewer, linkService }) => {
				pdfViewer.setDocument(null);
				linkService.setDocument(null, null);
				void pdf?.loadingTask.destroy();
			});
			document.removeEventListener('keydown', onZoomKey);
			railLayout.dispose();
			rail.dispose();
			root.remove();
			listeners.clear();
		},
	};
}

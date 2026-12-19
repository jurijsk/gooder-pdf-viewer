/** A box on a page: `[x, y, width, height]` in PDF points, measured from the top-left corner of the page as it is displayed. */
export type Rect = [x: number, y: number, width: number, height: number];

/** A PDF of the catalogue. Fields beyond the ones below are the project's own; the viewer keeps them and hands them back. */
export interface CatalogueFile {
	id: string;
	/** Path or URL of the PDF, relative to the catalogue. */
	path: string;
	title?: string;
	[field: string]: unknown;
}

/** A box on one page of a file. */
export interface Box {
	/** 1-based page number. */
	page: number;
	rect: Rect;
}

/**
 * A place in one of the files: one box, given by `page` and `rect`, or several, given by `boxes`
 * (a quote that wraps over lines, or runs onto the next page). Fields beyond the ones below are the project's own.
 */
export interface Place {
	/** Unique in the catalogue. */
	id: string;
	/** Id of the file the place is in. */
	file: string;
	/** 1-based page number of the place's one box, or of the place itself when it has no box. */
	page?: number;
	/** The place's one box; without it, the place is the whole page and no box is drawn. */
	rect?: Rect;
	/** The place's boxes, in place of `page` and `rect`. */
	boxes?: Box[];
	/** The text printed in the box, as the PDF has it. */
	quote?: string;
	/** What the project says about the place, shown in the sidebar. */
	label?: string;
	/** Where the place is listed under its file: group names separated by `/`, such as `results/blood`. */
	group?: string;
	/** What else the project says about the place, shown at the bottom of the sidebar while the place is in focus: a name for each entry, and its text in Markdown. */
	details?: Record<string, string>;
	[field: string]: unknown;
}

/** A branch of a view: a name, the branches below it, and the places listed under it. */
export interface ViewNode {
	name: string;
	children?: ViewNode[];
	/** Ids of places. */
	places?: string[];
	[field: string]: unknown;
}

/** A way of arranging the places, shown as a tab of its own beside the list of files. */
export interface View {
	id: string;
	/** The tab's name; the id when there is none. */
	title?: string;
	tree: ViewNode[];
	[field: string]: unknown;
}

export interface Catalogue {
	files: CatalogueFile[];
	places: Place[];
	views?: View[];
	[field: string]: unknown;
}

export class CatalogueError extends Error {
	readonly problems: string[];

	constructor(problems: string[]) {
		super(`The catalogue is not valid:\n- ${problems.join('\n- ')}`);
		this.name = 'CatalogueError';
		this.problems = problems;
	}
}

type Fields = Record<string, unknown>;

const isRecord = (value: unknown): value is Fields => typeof value === 'object' && value !== null && !Array.isArray(value);
const isText = (value: unknown): value is string => typeof value === 'string' && value.length > 0;

/** Checks that every entry of `list` is an object with a unique, non-empty `id`; returns the ids found. */
function checkIds(list: unknown[], path: string, what: string, problems: string[]): Set<string> {
	const ids = new Set<string>();
	for (const [index, entry] of list.entries()) {
		if (!isRecord(entry)) {
			problems.push(`${path}[${index}] must be an object`);
			continue;
		}
		if (!isText(entry.id)) {
			problems.push(`${path}[${index}].id must be a non-empty string`);
		} else if (ids.has(entry.id)) {
			problems.push(`${path}[${index}].id "${entry.id}" is used by another ${what}`);
		} else {
			ids.add(entry.id);
		}
	}
	return ids;
}

function optionalText(entry: Fields, field: string, path: string, problems: string[]): void {
	if (entry[field] !== undefined && typeof entry[field] !== 'string') problems.push(`${path}.${field} must be a string`);
}

function boxProblems(box: Fields, path: string, problems: string[], rectOptional = false): void {
	if (!Number.isInteger(box.page) || (box.page as number) < 1) problems.push(`${path}.page must be a whole number from 1`);
	const rect = box.rect;
	if (rect === undefined && rectOptional) return;
	if (!Array.isArray(rect) || rect.length !== 4 || !rect.every((value) => typeof value === 'number' && Number.isFinite(value))) {
		problems.push(`${path}.rect must be [x, y, width, height], four numbers`);
	} else if (rect[2] < 0 || rect[3] < 0) {
		problems.push(`${path}.rect must not have a negative width or height`);
	}
}

function placeProblems(place: Fields, path: string, fileIds: Set<string>, problems: string[]): void {
	if (!isText(place.file)) {
		problems.push(`${path}.file must be the id of a file`);
	} else if (!fileIds.has(place.file)) {
		problems.push(`${path}.file "${place.file}" is not a file of the catalogue`);
	}
	if (place.boxes === undefined) {
		boxProblems(place, path, problems, true);
	} else if (place.page !== undefined || place.rect !== undefined) {
		problems.push(`${path} must have either page and rect, or boxes, not both`);
	} else if (!Array.isArray(place.boxes) || place.boxes.length === 0) {
		problems.push(`${path}.boxes must be a list of at least one box`);
	} else {
		for (const [index, box] of place.boxes.entries()) {
			if (isRecord(box)) boxProblems(box, `${path}.boxes[${index}]`, problems);
			else problems.push(`${path}.boxes[${index}] must be an object`);
		}
	}
	optionalText(place, 'quote', path, problems);
	optionalText(place, 'label', path, problems);
	optionalText(place, 'group', path, problems);
	if (place.details === undefined) return;
	if (!isRecord(place.details)) {
		problems.push(`${path}.details must be an object`);
		return;
	}
	for (const [name, value] of Object.entries(place.details)) {
		if (typeof value !== 'string') problems.push(`${path}.details[${JSON.stringify(name)}] must be a string`);
	}
}

function nodeProblems(nodes: unknown, path: string, placeIds: Set<string>, problems: string[]): void {
	if (!Array.isArray(nodes)) {
		problems.push(`${path} must be a list`);
		return;
	}
	for (const [index, node] of nodes.entries()) {
		const nodePath = `${path}[${index}]`;
		if (!isRecord(node)) {
			problems.push(`${nodePath} must be an object`);
			continue;
		}
		if (!isText(node.name)) problems.push(`${nodePath}.name must be a non-empty string`);
		if (node.children !== undefined) nodeProblems(node.children, `${nodePath}.children`, placeIds, problems);
		if (node.places === undefined) continue;
		if (!Array.isArray(node.places)) {
			problems.push(`${nodePath}.places must be a list of place ids`);
			continue;
		}
		for (const [placeIndex, placeId] of node.places.entries()) {
			if (typeof placeId !== 'string' || !placeIds.has(placeId)) problems.push(`${nodePath}.places[${placeIndex}] ${JSON.stringify(placeId)} is not a place of the catalogue`);
		}
	}
}

/** Returns every way `value` fails to be a catalogue; an empty list means it is one. */
export function catalogueProblems(value: unknown): string[] {
	if (!isRecord(value)) return ['the catalogue must be an object'];
	const problems: string[] = [];
	if (!Array.isArray(value.files)) problems.push('files must be a list');
	if (!Array.isArray(value.places)) problems.push('places must be a list');
	if (value.views !== undefined && !Array.isArray(value.views)) problems.push('views must be a list');
	if (problems.length) return problems;
	const files = value.files as unknown[];
	const places = value.places as unknown[];
	const views = (value.views ?? []) as unknown[];

	const fileIds = checkIds(files, 'files', 'file', problems);
	for (const [index, file] of files.entries()) {
		if (!isRecord(file)) continue;
		if (!isText(file.path)) problems.push(`files[${index}].path must be a non-empty string`);
		optionalText(file, 'title', `files[${index}]`, problems);
	}

	const placeIds = checkIds(places, 'places', 'place', problems);
	for (const [index, place] of places.entries()) {
		if (isRecord(place)) placeProblems(place, `places[${index}]`, fileIds, problems);
	}

	checkIds(views, 'views', 'view', problems);
	for (const [index, view] of views.entries()) {
		if (!isRecord(view)) continue;
		optionalText(view, 'title', `views[${index}]`, problems);
		nodeProblems(view.tree, `views[${index}].tree`, placeIds, problems);
	}
	return problems;
}

/** The boxes of a place, whichever way the catalogue gives them; none for a place that is a whole page. */
export function placeBoxes(place: Place): Box[] {
	if (place.boxes) return place.boxes;
	return place.page !== undefined && place.rect ? [{ page: place.page, rect: place.rect }] : [];
}

/** The page a place starts on. */
export function placePage(place: Place): number {
	return place.boxes?.[0]?.page ?? place.page ?? 1;
}

/** Returns `value` as a catalogue, or throws a {@link CatalogueError} listing every problem. */
export function checkCatalogue(value: unknown): Catalogue {
	const problems = catalogueProblems(value);
	if (problems.length) throw new CatalogueError(problems);
	return value as Catalogue;
}

/** A file of a checked catalogue, with its path resolved to a URL and its places in reading order. */
export interface ResolvedFile {
	entry: CatalogueFile;
	url: string;
	places: Place[];
}

/** A checked catalogue with its files and places by id. */
export class CatalogueIndex {
	readonly catalogue: Catalogue;
	readonly baseUrl: string;
	readonly files: Map<string, ResolvedFile>;
	readonly places: Map<string, Place>;
	readonly views: View[];

	constructor(catalogue: Catalogue, baseUrl: string) {
		this.catalogue = checkCatalogue(catalogue);
		this.baseUrl = baseUrl;
		this.files = new Map();
		this.places = new Map();
		this.views = this.catalogue.views ?? [];
		for (const entry of this.catalogue.files) this.files.set(entry.id, { entry, url: new URL(entry.path, baseUrl).href, places: [] });
		const start = new Map(this.catalogue.places.map((place) => [place.id, placeBoxes(place)[0] ?? { page: placePage(place), rect: [0, 0, 0, 0] }]));
		const readingOrder = [...this.catalogue.places].sort((first, second) => {
			const one = start.get(first.id)!;
			const other = start.get(second.id)!;
			return one.page - other.page || one.rect[1] - other.rect[1] || one.rect[0] - other.rect[0];
		});
		for (const place of readingOrder) {
			this.places.set(place.id, place);
			this.files.get(place.file)?.places.push(place);
		}
	}

	file(id: string): ResolvedFile | undefined {
		return this.files.get(id);
	}

	place(id: string): Place | undefined {
		return this.places.get(id);
	}
}

export interface LoadOptions {
	/** Where the files' paths are resolved; the catalogue's own address by default. */
	baseUrl?: string | URL;
	/** Passed to `fetch` for the catalogue itself: headers, credentials. */
	request?: RequestInit;
}

/** Fetches and checks the catalogue at `url`; its files' paths are resolved against `options.baseUrl`, or else against `url`. */
export async function loadCatalogue(url: string | URL, options: LoadOptions = {}): Promise<CatalogueIndex> {
	const href = new URL(url, globalThis.location?.href).href;
	const response = await fetch(href, options.request);
	if (!response.ok) throw new Error(`The catalogue ${href} could not be loaded: ${response.status} ${response.statusText}`);
	const base = options.baseUrl ? new URL(options.baseUrl, href).href : href;
	return new CatalogueIndex(checkCatalogue(await response.json()), base);
}

/** Where to open the viewer: a place, a file or highlights, and optionally a page, zoom or search. */
export interface Target {
	/** Id of a file of the catalogue; needed only when no place is named. */
	file?: string;
	/** Id of the place to focus; its file opens at it. */
	place?: string;
	/** Ids of places to list in the highlights panel, from any file. */
	highlight?: string[];
	/** Replaces the catalogue's label of the focused place, for this target only. */
	label?: string;
	/** 1-based page to open at, when no place is named. */
	page?: number;
	/** Zoom in percent; without it the page fits the width. */
	zoom?: number;
	/** Text to search for once the file is open. */
	find?: string;
}

const positive = (text: string | null): number | undefined => {
	if (text === null || text.trim() === '') return undefined;
	const value = Number(text);
	return Number.isFinite(value) && value > 0 ? value : undefined;
};

const text = (value: string | null): string | undefined => (value === null || value === '' ? undefined : value);

/** Reads a target from a query string or its parameters; `undefined` when it names no file, place or highlight. Highlights are separated by commas. */
export function readTarget(query: URLSearchParams | string): Target | undefined {
	const params = typeof query === 'string' ? new URLSearchParams(query) : query;
	const target: Target = {};
	const file = text(params.get('file'));
	const place = text(params.get('place'));
	const highlight = params
		.getAll('highlight')
		.flatMap((value) => value.split(','))
		.map((value) => value.trim())
		.filter(Boolean);
	if (!file && !place && !highlight.length) return undefined;
	const label = text(params.get('label'));
	const page = positive(params.get('page'));
	const zoom = positive(params.get('zoom'));
	const find = text(params.get('find'));
	if (file) target.file = file;
	if (place) target.place = place;
	if (highlight.length) target.highlight = highlight;
	if (label) target.label = label;
	if (page) target.page = Math.round(page);
	if (zoom) target.zoom = zoom;
	if (find) target.find = find;
	return target;
}

/** Writes a target as a query string, without the leading `?`. */
export function writeTarget(target: Target): string {
	const params = new URLSearchParams();
	if (target.file) params.set('file', target.file);
	if (target.place) params.set('place', target.place);
	if (target.highlight?.length) params.set('highlight', target.highlight.join(','));
	if (target.label) params.set('label', target.label);
	if (target.page) params.set('page', String(target.page));
	if (target.zoom) params.set('zoom', String(target.zoom));
	if (target.find) params.set('find', target.find);
	return params.toString();
}

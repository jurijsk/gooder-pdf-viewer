import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vite-plus/test';
import { CatalogueError, CatalogueIndex, catalogueProblems, checkCatalogue, loadCatalogue, placeBoxes, placePage, type Place } from '../src/catalogue.ts';

const example = JSON.parse(readFileSync(new URL('../example/catalogue.json', import.meta.url), 'utf8'));

const place = (id: string, file: string, page: number, x = 0, y = 0): Place => ({ id, file, page, rect: [x, y, 1, 1] });

describe('checkCatalogue', () => {
	test('accepts the example catalogue and keeps the project fields', () => {
		const catalogue = checkCatalogue(example);
		expect(catalogue.files[0].publisher).toBe('Example Ltd');
		expect(catalogue.places[0].reviewed).toBe(true);
		expect(catalogue.views?.[0].title).toBe('Topics');
	});

	test('needs files and places, but no views', () => {
		expect(catalogueProblems({ files: [], places: [] })).toEqual([]);
		expect(catalogueProblems({})).toEqual(['files must be a list', 'places must be a list']);
		expect(catalogueProblems({ files: [], places: [], views: {} })).toEqual(['views must be a list']);
	});

	test('lists every problem with its path', () => {
		const problems = catalogueProblems({
			files: [{ id: 'a', path: 'a.pdf' }, { id: 'a', path: '' }, 'b'],
			places: [
				{ id: 'p', file: 'a', page: 0, rect: [1, 2, 3] },
				{ id: 'p', file: 'missing', page: 1, rect: [0, 0, -1, 1], quote: 3 },
			],
			views: [
				{ id: 'v', tree: [{ name: '', places: ['p', 'nowhere'], children: [{ name: 'x', places: 'p' }] }] },
				{ id: 'v', title: 4, tree: {} },
			],
		});
		expect(problems).toEqual([
			'files[1].id "a" is used by another file',
			'files[2] must be an object',
			'files[1].path must be a non-empty string',
			'places[1].id "p" is used by another place',
			'places[0].page must be a whole number from 1',
			'places[0].rect must be [x, y, width, height], four numbers',
			'places[1].file "missing" is not a file of the catalogue',
			'places[1].rect must not have a negative width or height',
			'places[1].quote must be a string',
			'views[1].id "v" is used by another view',
			'views[0].tree[0].name must be a non-empty string',
			'views[0].tree[0].children[0].places must be a list of place ids',
			'views[0].tree[0].places[1] "nowhere" is not a place of the catalogue',
			'views[1].title must be a string',
			'views[1].tree must be a list',
		]);
	});

	test('takes one box as page and rect, or several as boxes, but not both', () => {
		const check = (place: object) => catalogueProblems({ files: [{ id: 'a', path: 'a.pdf' }], places: [{ id: 'p', file: 'a', ...place }] });
		expect(check({ page: 1, rect: [0, 0, 1, 1] })).toEqual([]);
		expect(
			check({
				boxes: [
					{ page: 1, rect: [0, 0, 1, 1] },
					{ page: 2, rect: [0, 0, 1, 1] },
				],
			}),
		).toEqual([]);
		expect(check({ page: 1, rect: [0, 0, 1, 1], boxes: [{ page: 1, rect: [0, 0, 1, 1] }] })).toEqual(['places[0] must have either page and rect, or boxes, not both']);
		expect(check({ boxes: [] })).toEqual(['places[0].boxes must be a list of at least one box']);
		expect(check({ page: 3 })).toEqual([]);
		expect(check({})).toEqual(['places[0].page must be a whole number from 1']);
		expect(check({ boxes: [{ page: 0, rect: [0, 0, 1] }, 'x'] })).toEqual([
			'places[0].boxes[0].page must be a whole number from 1',
			'places[0].boxes[0].rect must be [x, y, width, height], four numbers',
			'places[0].boxes[1] must be an object',
		]);
	});

	test('takes details as names with Markdown text', () => {
		const check = (details: unknown) => catalogueProblems({ files: [{ id: 'a', path: 'a.pdf' }], places: [{ id: 'p', file: 'a', page: 1, details }] });
		expect(check({ Note: 'See **this**', Source: '[report](https://example.org)' })).toEqual([]);
		expect(check(['x'])).toEqual(['places[0].details must be an object']);
		expect(check({ Note: 3 })).toEqual(['places[0].details["Note"] must be a string']);
	});

	test('throws a CatalogueError carrying the problems', () => {
		expect(() => checkCatalogue({ files: {} })).toThrow(CatalogueError);
		try {
			checkCatalogue({ places: [] });
		} catch (error) {
			expect((error as CatalogueError).problems).toEqual(['files must be a list']);
		}
	});
});

describe('loadCatalogue', () => {
	test('resolves paths against the base address when one is given, else against the catalogue', async () => {
		const realFetch = globalThis.fetch;
		globalThis.fetch = (async () => new Response(JSON.stringify(example))) as typeof fetch;
		try {
			const own = await loadCatalogue('https://example.org/data/catalogue.json');
			expect(own.file('field-notes')?.url).toBe('https://example.org/data/field-notes.pdf');
			const based = await loadCatalogue('https://example.org/data/catalogue.json', { baseUrl: 'https://files.example.net/pdf/' });
			expect(based.file('field-notes')?.url).toBe('https://files.example.net/pdf/field-notes.pdf');
			const relative = await loadCatalogue('https://example.org/data/catalogue.json', { baseUrl: '../records/' });
			expect(relative.file('field-notes')?.url).toBe('https://example.org/records/field-notes.pdf');
		} finally {
			globalThis.fetch = realFetch;
		}
	});
});

describe('CatalogueIndex', () => {
	test('resolves paths against the catalogue address', () => {
		const index = new CatalogueIndex(example, 'https://example.org/refs/catalogue.json');
		expect(index.file('field-notes')?.url).toBe('https://example.org/refs/field-notes.pdf');
	});

	test('gives each file its places in reading order, and every place by id', () => {
		const index = new CatalogueIndex(
			{
				files: [
					{ id: 'a', path: 'a.pdf' },
					{ id: 'b', path: 'b.pdf' },
				],
				places: [place('late', 'a', 2), place('right', 'a', 1, 50, 10), place('other', 'b', 1), place('left', 'a', 1, 5, 10), place('top', 'a', 1, 90, 2)],
			},
			'https://example.org/',
		);
		expect(index.file('a')?.places.map((entry) => entry.id)).toEqual(['top', 'left', 'right', 'late']);
		expect(index.file('b')?.places.map((entry) => entry.id)).toEqual(['other']);
		expect(index.place('other')?.file).toBe('b');
		expect(index.views).toEqual([]);
	});

	test('orders a place with several boxes by its first box', () => {
		const index = new CatalogueIndex(
			{
				files: [{ id: 'a', path: 'a.pdf' }],
				places: [
					place('second', 'a', 2),
					{
						id: 'first',
						file: 'a',
						boxes: [
							{ page: 1, rect: [0, 700, 1, 1] },
							{ page: 2, rect: [0, 0, 1, 1] },
						],
					},
				],
			},
			'https://example.org/',
		);
		expect(index.file('a')?.places.map((entry) => entry.id)).toEqual(['first', 'second']);
		expect(placeBoxes(index.place('first')!)).toHaveLength(2);
		expect(placeBoxes(index.place('second')!)).toEqual([{ page: 2, rect: [0, 0, 1, 1] }]);
		expect(placePage({ id: 'whole', file: 'a', page: 4 })).toBe(4);
		expect(placeBoxes({ id: 'whole', file: 'a', page: 4 })).toEqual([]);
	});
});

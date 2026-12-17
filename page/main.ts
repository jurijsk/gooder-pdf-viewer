import '../src/viewer.css';
import { mount, readTarget, writeTarget } from '../src/index.ts';

const params = new URLSearchParams(location.search);
const target = readTarget(params);
const main = document.querySelector('main') as HTMLElement;

if (!target) {
	const usage = document.createElement('p');
	usage.className = 'usage';
	usage.textContent =
		'Open this page with the id of a place or a file in the catalogue: ?place=<place> or ?file=<file>, and any highlights: &highlight=<place>,<place>. The catalogue is catalogue.json beside this page, or the file named by ?catalogue=<url>.';
	main.append(usage);
} else {
	const catalogue = params.get('catalogue') ?? 'catalogue.json';
	const base = params.get('base');
	const viewer = mount(main, { ...target, catalogue, baseUrl: base ? new URL(base, location.href) : undefined, view: params.get('view') ?? undefined, assetsUrl: new URL('pdfjs/', location.href) });
	let shown: { file?: string; place?: string } = { file: target.file, place: target.place };
	const showAddress = () => {
		const query = new URLSearchParams(writeTarget({ ...shown, highlight: viewer.highlights().map((place) => place.id) }));
		if (params.has('catalogue')) query.set('catalogue', catalogue);
		if (params.has('view')) query.set('view', params.get('view') ?? '');
		if (base) query.set('base', base);
		history.replaceState(null, '', `?${query}`);
	};
	viewer.on('file', ({ file, chosen }) => {
		document.title = file.title ?? file.id;
		if (!chosen) return;
		shown = { file: file.id };
		showAddress();
	});
	viewer.on('place', ({ place }) => {
		shown = { place: place.id };
		showAddress();
	});
	viewer.on('highlights', showAddress);
}

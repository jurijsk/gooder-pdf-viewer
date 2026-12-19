import { expect, test, type Page } from '@playwright/test';

const viewerUrl = (query: string) => `/viewer/?catalogue=../catalogue.json&${query}`;

/** How well the focused mark covers the text the PDF.js text layer puts under its quote: 1 is a perfect match. */
async function focusOverlap(page: Page, quote: string): Promise<number> {
	return page.evaluate((quote) => {
		const mark = document.querySelector('.place_mark.is_focus') as HTMLElement;
		const pageDiv = mark.closest('.page') as HTMLElement;
		const markRect = mark.getBoundingClientRect();
		const inner = { left: markRect.left + 2, top: markRect.top + 2, right: markRect.right - 2, bottom: markRect.bottom - 2 };
		const spans = [...pageDiv.querySelectorAll('.textLayer span')].filter((span) => {
			const text = span.textContent?.trim() ?? '';
			return text.length > 1 && quote.includes(text) && !span.querySelector('span');
		});
		const union = { left: Infinity, top: Infinity, right: -Infinity, bottom: -Infinity };
		for (const span of spans) {
			const rect = span.getBoundingClientRect();
			union.left = Math.min(union.left, rect.left);
			union.top = Math.min(union.top, rect.top);
			union.right = Math.max(union.right, rect.right);
			union.bottom = Math.max(union.bottom, rect.bottom);
		}
		const width = Math.max(0, Math.min(inner.right, union.right) - Math.max(inner.left, union.left));
		const height = Math.max(0, Math.min(inner.bottom, union.bottom) - Math.max(inner.top, union.top));
		const area = (box: typeof inner) => (box.right - box.left) * (box.bottom - box.top);
		const shared = width * height;
		return shared / (area(inner) + area(union) - shared);
	}, quote);
}

const highlightLabels = (page: Page) => page.locator('.highlights .show .name');
const focusedRow = (page: Page) => page.locator('.tree button[data-place][aria-current="true"]');

test.describe('ready page', () => {
	test('opens at a place, with every place of its file marked and listed', async ({ page }) => {
		await page.goto(viewerUrl('place=costs-total'));
		const selected = page.locator('.place_mark.is_focus');
		await expect(selected).toHaveCount(1);
		await expect(page.locator('.highlights')).toBeHidden();
		await expect(page.locator('.page[data-page-number="1"] .place_mark')).toHaveCount(3);
		await expect(page.locator('.file_places button[data-place]')).toHaveCount(4);
		await expect(page.locator('.file_places [aria-current="true"] .name')).toHaveText('Costs, 2025');
		await expect(page.locator('.file.is_open .file_name .name')).toHaveText('Example Ltd, annual report 2025');
		await expect(page).toHaveTitle('Example Ltd, annual report 2025');
		await expect(page.locator('.page[data-page-number="1"] .textLayer span').first()).toBeAttached();
		expect(await focusOverlap(page, 'Operating costs 3.6 million')).toBeGreaterThan(0.75);
		await expect(selected).toBeInViewport();
	});

	test('places the box right on a page turned a quarter', async ({ page }) => {
		await page.goto(viewerUrl('place=openings-2026'));
		await expect(page.locator('.page[data-page-number="3"] .place_mark.is_focus')).toHaveCount(1);
		await expect(page.locator('.page[data-page-number="3"] .textLayer span').first()).toBeAttached();
		expect(await focusOverlap(page, 'Planned openings in 2026: 2')).toBeGreaterThan(0.75);
		await expect(page.locator('.place_mark.is_focus')).toBeInViewport();
	});

	test('draws every box of a place that spans two lines', async ({ page }) => {
		await page.goto(viewerUrl('place=training-records'));
		const boxes = page.locator('.page[data-page-number="2"] .place_mark[data-place="training-records"]');
		await expect(boxes).toHaveCount(2);
		await expect(page.locator('.page[data-page-number="2"] .place_mark.is_focus')).toHaveCount(2);
		const [first, second] = [await boxes.nth(0).boundingBox(), await boxes.nth(1).boundingBox()];
		expect(second!.y).toBeGreaterThan(first!.y + first!.height / 2);
		await page.locator('.place_mark[data-place="staff-north"]').click({ force: true });
		await boxes.nth(1).click({ force: true });
		await expect(focusedRow(page)).toHaveAttribute('data-place', 'training-records');
	});

	test('takes the label from the link, while that place stays in focus', async ({ page }) => {
		await page.goto(viewerUrl('place=net-result&label=Result%20of%20the%20year'));
		await expect(focusedRow(page).locator('.name')).toHaveText('Result of the year');
		await expect(page.locator('.place_label')).toHaveCount(0);
		await page.locator('.place_mark[data-place="revenue-total"]').click({ force: true });
		await expect(focusedRow(page).locator('.name')).toHaveText('Revenue, 2025');
		await page.locator('.file_places button[data-place="net-result"]').click();
		await expect(focusedRow(page).locator('.name')).toHaveText('Net result');
	});

	test('shows the details of the place in focus, with their Markdown rendered, in a panel that resizes', async ({ page }) => {
		await page.goto(viewerUrl('place=revenue-total'));
		const details = page.locator('.details');
		await expect(details.locator('h2')).toHaveText('Revenue, 2025');
		await expect(details.locator('dt')).toHaveText(['Source', 'Note']);
		const link = details.locator('dd a');
		await expect(link).toHaveAttribute('href', 'https://example.org/reports/2025');
		await expect(link).toHaveAttribute('target', '_blank');
		await expect(details.locator('dd strong')).toHaveText('every site');
		await expect(details.locator('dd li')).toHaveCount(2);
		await expect(details.locator('dd').first()).toHaveCSS('cursor', 'default');
		await expect(link).toHaveCSS('cursor', 'pointer');
		await expect(page.locator('.page[data-page-number="1"] .textLayer span').first()).toHaveCSS('cursor', 'default');
		await page.locator('.place_mark[data-place="costs-total"]').click({ force: true });
		await expect(details.locator('.empty')).toHaveText('No details for this place.');
		await expect(details.locator('h2')).toHaveCount(0);

		const before = (await details.boundingBox())!.height;
		const divider = (await page.locator('.divider').boundingBox())!;
		await page.mouse.move(divider.x + divider.width / 2, divider.y + divider.height / 2);
		await page.mouse.down();
		await page.mouse.move(divider.x + divider.width / 2, divider.y - 80, { steps: 4 });
		await page.mouse.up();
		expect((await details.boundingBox())!.height).toBeCloseTo(before + 80, -1);
		await page.locator('.divider').focus();
		await page.keyboard.press('ArrowDown');
		expect((await details.boundingBox())!.height).toBeLessThan(before + 80);
	});

	test('keeps the whole sidebar for the lists when no place has details', async ({ page }) => {
		await page.goto('/host/');
		await page.evaluate(async () => {
			const catalogue = await (await fetch('/catalogue.json')).json();
			for (const place of catalogue.places) delete place.details;
			await (window as any).viewer.setCatalogue(catalogue, location.origin + '/');
			await (window as any).viewer.open({ place: 'revenue-total' });
		});
		await expect(page.locator('.details')).toBeHidden();
		await expect(page.locator('.divider')).toBeHidden();
	});

	test('choosing a place in the list or on the page selects it and updates the address', async ({ page }) => {
		await page.goto(viewerUrl('place=revenue-total'));
		await page.locator('summary[data-node="files\u001fannual-report-2025\u001fStaff"]').click();
		await page.locator('.file_places button[data-place="staff-south"]').click();
		await expect(page.locator('.page[data-page-number="2"] .place_mark.is_focus')).toHaveAttribute('data-place', 'staff-south');
		await expect(page).toHaveURL(/\?place=staff-south&catalogue=/);
		await page.locator('.page[data-page-number="2"] .place_mark[data-place="staff-north"]').click({ force: true });
		await expect(focusedRow(page)).toHaveAttribute('data-place', 'staff-north');
		await expect(page.locator('.highlights')).toBeHidden();
	});

	test('moves the page only for a place that is wholly out of view', async ({ page }) => {
		await page.goto(viewerUrl('place=revenue-total&zoom=150'));
		await expect(page.locator('.place_mark.is_focus')).toHaveAttribute('data-place', 'revenue-total');
		const pages = page.locator('.pages');
		const scrollTop = () => pages.evaluate((element) => element.scrollTop);
		const before = await scrollTop();
		await page.locator('.page[data-page-number="1"] .place_mark[data-place="costs-total"]').click({ force: true });
		await expect(page.locator('.place_mark.is_focus')).toHaveAttribute('data-place', 'costs-total');
		expect(await scrollTop()).toBe(before);
		// Half of the box above the top edge: still in view, so choosing it leaves the page alone.
		await pages.evaluate((element) => {
			const mark = element.querySelector('.place_mark[data-place="net-result"]') as HTMLElement;
			const box = mark.getBoundingClientRect();
			element.scrollTop += box.top - element.getBoundingClientRect().top + box.height / 2;
		});
		const partly = await scrollTop();
		await page.locator('.file_places button[data-place="net-result"]').click();
		await expect(page.locator('.place_mark.is_focus')).toHaveAttribute('data-place', 'net-result');
		expect(await scrollTop()).toBe(partly);
		await page.locator('.file_places button[data-place="openings-2026"]').click();
		await expect(page.locator('.place_mark.is_focus')).toHaveAttribute('data-place', 'openings-2026');
		expect(await scrollTop()).toBeGreaterThan(partly);
	});

	test('Ctrl with the wheel zooms the document about the pointer, and nothing else', async ({ page }) => {
		// Wider than the view, so the page can move both ways to keep the point under the pointer still.
		await page.goto(viewerUrl('place=revenue-total&zoom=200'));
		await expect(page.locator('.place_mark.is_focus')).toHaveAttribute('data-place', 'revenue-total');
		// The page may draw more than once, and its boxes are drawn again each time, so the mark's centre is read until it is there.
		const mark = page.locator('.place_mark[data-place="revenue-total"]');
		const centre = async () => {
			const box = await mark.boundingBox();
			return box ? { x: box.x + box.width / 2, y: box.y + box.height / 2 } : undefined;
		};
		await expect.poll(centre).toBeDefined();
		const before = (await centre()) ?? { x: 0, y: 0 };
		await page.mouse.move(before.x, before.y);
		await page.keyboard.down('Control');
		await page.mouse.wheel(0, -100);
		await page.keyboard.up('Control');
		await expect(page.locator('.zoom_level')).toHaveText('220%');
		// The point under the pointer stays put: the mark grows around it.
		await expect
			.poll(async () => {
				const after = await centre();
				return after ? Math.max(Math.abs(after.x - before.x), Math.abs(after.y - before.y)) : Infinity;
			})
			.toBeLessThan(3);
		// Ctrl with -, + and 0, as the toolbar's buttons.
		await page.keyboard.press('Control+-');
		await expect(page.locator('.zoom_level')).toHaveText('200%');
		await page.keyboard.press('Control+=');
		await expect(page.locator('.zoom_level')).toHaveText('220%');
		await page.keyboard.press('Control+0');
		await expect(page.locator('.zoom_level')).toHaveText('100%');
		// Over the sidebar the wheel is left to the browser.
		await page.locator('.tree').hover();
		await page.keyboard.down('Control');
		await page.mouse.wheel(0, -100);
		await page.keyboard.up('Control');
		await expect(page.locator('.zoom_level')).toHaveText('100%');
	});

	test('keeps highlights apart from the place in focus', async ({ page }) => {
		await page.goto(viewerUrl('place=costs-total&highlight=revenue-total,net-result'));
		await expect(highlightLabels(page)).toHaveText(['Revenue, 2025', 'Net result']);
		await expect(page.locator('.highlights h2 .count')).toHaveText('2');
		await expect(page.locator('.place_mark[data-place="revenue-total"]')).toHaveClass(/is_highlighted/);
		await expect(page.locator('.place_mark[data-place="net-result"]')).toHaveClass(/is_highlighted/);
		await expect(page.locator('.place_mark[data-place="costs-total"]')).toHaveClass(/is_focus/);
		await expect(page.locator('.place_mark[data-place="costs-total"]')).not.toHaveClass(/is_highlighted/);

		await page.locator('.place_mark[data-place="revenue-total"]').click({ force: true });
		await expect(page.locator('.place_mark[data-place="revenue-total"]')).toHaveClass(/is_focus/);
		await expect(highlightLabels(page)).toHaveText(['Revenue, 2025', 'Net result']);
		await expect(page).toHaveURL(/\?place=revenue-total&highlight=revenue-total%2Cnet-result/);

		await page.locator('[data-toggle-highlight="costs-total"]').click();
		await expect(highlightLabels(page)).toHaveText(['Revenue, 2025', 'Net result', 'Costs, 2025']);
		await expect(page.locator('li.place:has(button[data-place="costs-total"]) .highlight_toggle')).toHaveAttribute('aria-pressed', 'true');
		await expect(page).toHaveURL(/highlight=revenue-total%2Cnet-result%2Ccosts-total/);

		await page.locator('.highlights [data-toggle-highlight="revenue-total"]').click();
		await expect(highlightLabels(page)).toHaveText(['Net result', 'Costs, 2025']);
		await expect(page.locator('.place_mark[data-place="net-result"]')).toHaveClass(/is_highlighted/);
		await expect(page.locator('.place_mark[data-place="revenue-total"]')).toHaveClass(/is_focus/);

		await page.locator('.highlights .clear').click();
		await expect(page.locator('.highlights')).toBeHidden();
		await expect(page.locator('.place_mark.is_highlighted')).toHaveCount(0);
		await expect(page).toHaveURL(/\?place=revenue-total&catalogue=/);
	});

	test('lets clicks through to the text, choosing the smallest box under the pointer', async ({ page }) => {
		await page.goto(viewerUrl('file=annual-report-2025'));
		const revenue = page.locator('.place_mark[data-place="revenue-total"]');
		await expect(revenue).toHaveCSS('pointer-events', 'none');
		await expect(page.locator('.page[data-page-number="1"] .textLayer span').first()).toBeAttached();
		await expect(revenue).toBeVisible();
		const box = (await revenue.boundingBox())!;
		await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
		await expect(revenue).toHaveClass(/is_focus/);
		await page.mouse.click(box.x + box.width + 200, box.y + box.height / 2);
		await expect(revenue).toHaveClass(/is_focus/);
	});

	test('a highlight in another file shows its file, and opens it', async ({ page }) => {
		await page.goto(viewerUrl('place=revenue-total&highlight=wind'));
		await expect(page.locator('.highlights button[data-place="wind"] .file')).toHaveText('Field notes');
		await page.locator('.highlights button[data-place="wind"]').click();
		await expect(page).toHaveTitle('Field notes');
		await expect(page.locator('.place_mark[data-place="wind"]')).toHaveClass(/is_focus/);
		await expect(page.locator('.place_mark[data-place="wind"]')).toHaveClass(/is_highlighted/);
		await expect(page.locator('.highlights button[data-place="wind"] .file')).toHaveCount(0);
	});

	test('opens with highlights alone, at the first one', async ({ page }) => {
		await page.goto(viewerUrl('highlight=staff-south,water-temperature'));
		await expect(page.locator('.page[data-page-number="2"] .place_mark[data-place="staff-south"]')).toHaveClass(/is_highlighted/);
		await expect(page.locator('.place_mark[data-place="staff-south"]')).toBeInViewport();
		await expect(page.locator('.place_mark.is_focus')).toHaveCount(0);
		await expect(highlightLabels(page)).toHaveText(['Staff, south site', 'Water temperature']);
	});

	test('lists every file, and opens another one from the list', async ({ page }) => {
		await page.goto(viewerUrl('place=revenue-total'));
		const files = page.locator('.tree > li.file');
		await expect(files).toHaveCount(2);
		await expect(files.nth(1).locator('.count')).toHaveText('2');
		await page.locator('.file_name[data-file="field-notes"]').click();
		await expect(page.locator('.file.is_open .file_name')).toHaveAttribute('data-file', 'field-notes');
		await expect(page.locator('.file_places li')).toHaveCount(2);
		await expect(page.locator('.page[data-page-number="1"] .place_mark')).toHaveCount(2);
		await expect(page).toHaveURL(/\?file=field-notes&catalogue=/);
		await expect(page).toHaveTitle('Field notes');
		await page.locator('.file_places button[data-place="wind"]').click();
		await expect(page.locator('.place_mark.is_focus')).toHaveAttribute('data-place', 'wind');
		await page.locator('.file_name[data-file="field-notes"]').click();
		await expect(page.locator('.file_places')).toHaveCount(0);
		await expect(page.locator('.file_name[data-file="field-notes"]')).toHaveAttribute('aria-expanded', 'false');
	});

	test('shows each view as a tab, with its tree folded around the selected place', async ({ page }) => {
		await page.goto(viewerUrl('place=costs-total&view=topics'));
		const tabs = page.locator('.tabs [role="tab"]');
		await expect(tabs).toHaveText(['Files', 'Topics']);
		await expect(tabs.nth(1)).toHaveAttribute('aria-selected', 'true');
		const topLevel = page.locator('.tree > li.node > details > summary .name');
		await expect(topLevel).toHaveText(['Finance', 'Staff', 'Outdoors', 'Plans']);
		await expect(page.locator('summary[data-node="topics\u001fFinance"] .count')).toHaveText('3');
		await expect(page.locator('summary[data-node="topics\u001fFinance\u001fResults"] + .node_places button[aria-current="true"]')).toHaveAttribute('data-place', 'costs-total');
		await expect(page.locator('details:has(> summary[data-node="topics\u001fStaff"])')).not.toHaveAttribute('open');
		await expect(page.locator('.tree button[data-place]')).toHaveCount(3);

		await page.locator('summary[data-node="topics\u001fStaff"]').click();
		await expect(page.locator('.tree button[data-place]')).toHaveCount(6);
		await tabs.nth(0).click();
		await expect(page.locator('.file.is_open .file_name')).toHaveAttribute('data-file', 'annual-report-2025');
		await tabs.nth(1).click();
		await expect(page.locator('.tree button[data-place]')).toHaveCount(6);
	});

	test('a view can open a place in another file', async ({ page }) => {
		await page.goto(viewerUrl('place=revenue-total&view=topics'));
		await page.locator('summary[data-node="topics\u001fOutdoors"]').click();
		await page.locator('summary[data-node="topics\u001fOutdoors\u001fWeather"]').click();
		const water = page.locator('.tree button[data-place="water-temperature"]');
		await expect(water.locator('.file')).toHaveText('Field notes');
		await water.click();
		await expect(page.locator('.place_mark.is_focus')).toHaveAttribute('data-place', 'water-temperature');
		await expect(page.locator('.highlights')).toBeHidden();
		await expect(page).toHaveTitle('Field notes');
		await expect(page).toHaveURL(/\?place=water-temperature&catalogue=.*&view=topics/);
		await expect(page.locator('.tree button[data-place="water-temperature"] .file')).toHaveCount(0);
		await expect(page.locator('.tree button[data-place="water-temperature"]')).toHaveAttribute('aria-current', 'true');
	});

	test('opens a file at a page and zoom, with a search made', async ({ page }) => {
		await page.goto(viewerUrl('file=annual-report-2025&page=2&zoom=150&find=training'));
		await expect(page.locator('.zoom_level')).toHaveText('150%');
		await expect(page.locator('.page_number')).toHaveValue('2');
		await expect(page.locator('.search')).toHaveValue('training');
		await expect(page.locator('.page[data-page-number="2"] .textLayer .highlight')).toHaveCount(1);
		await expect(page.locator('.highlights')).toBeHidden();
	});

	test("the document's scrollbar is a rail marking the focus and the highlights", async ({ page }) => {
		await page.goto(viewerUrl('place=revenue-total&highlight=costs-total&zoom=200'));
		await expect(page.locator('.place_mark.is_focus')).toHaveAttribute('data-place', 'revenue-total');
		const pages = page.locator('.pages');
		const track = page.locator('.vugluscr .track');
		await expect(track).toBeVisible();
		// The browser's own scrollbar is gone, and the rail stands beside the pages rather than over them.
		expect(await pages.evaluate((element: HTMLElement) => element.offsetWidth - element.clientWidth)).toBe(0);
		const trackBox = (await track.boundingBox())!;
		const pagesBox = (await pages.boundingBox())!;
		expect(pagesBox.x + pagesBox.width).toBeLessThanOrEqual(trackBox.x + 0.5);
		// The markers are painted on a canvas, so their colours are looked for among its pixels.
		const colours = () =>
			track.locator('canvas').evaluate((canvas: HTMLCanvasElement) => {
				const data = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height).data;
				const found = new Set<string>();
				for (let at = 0; at < data.length; at += 4) if (data[at + 3] > 200) found.add(`${data[at]},${data[at + 1]},${data[at + 2]}`);
				return [...found];
			});
		await expect.poll(colours).toEqual(expect.arrayContaining(['37,99,235', '255,176,32']));
		// A click low on the track scrolls the document down.
		const before = await pages.evaluate((element) => element.scrollTop);
		await page.mouse.click(trackBox.x + trackBox.width / 2, trackBox.y + trackBox.height - 10);
		await expect.poll(() => pages.evaluate((element) => element.scrollTop)).toBeGreaterThan(before);
	});

	test('opens a file at 100% when the link names no zoom', async ({ page }) => {
		const firstPage = page.locator('.page[data-page-number="1"]');
		await page.goto(viewerUrl('file=annual-report-2025&zoom=100'));
		await expect(firstPage).toBeVisible();
		const actualSize = (await firstPage.boundingBox())?.width;
		for (const query of ['file=annual-report-2025', 'place=revenue-total']) {
			await page.goto(viewerUrl(query));
			await expect(firstPage).toBeVisible();
			await expect(page.locator('.zoom_level')).toHaveText('100%');
			expect((await firstPage.boundingBox())?.width).toBe(actualSize);
		}
	});

	test('says what is wrong with a link', async ({ page }) => {
		await page.goto(viewerUrl('file=missing'));
		await expect(page.locator('.message')).toHaveText('There is no file "missing" in the catalogue.');
		await page.goto(viewerUrl('place=nowhere'));
		await expect(page.locator('.message')).toHaveText('There is no place "nowhere" in the catalogue.');
		await page.goto(viewerUrl('file=field-notes&place=revenue-total'));
		await expect(page.locator('.message')).toHaveText('The place "revenue-total" is in the file "annual-report-2025", not "field-notes".');
	});

	test('finds the files of a catalogue kept elsewhere through the base address', async ({ page }) => {
		await page.goto('/viewer/?catalogue=../moved/catalogue.json&place=wind');
		await expect(page.locator('.message')).toContainText('could not be opened from http://localhost:4173/moved/field-notes.pdf');
		await page.goto('/viewer/?catalogue=../moved/catalogue.json&base=../&place=wind');
		await expect(page.locator('.place_mark.is_focus')).toHaveAttribute('data-place', 'wind');
		await expect(page.locator('.message')).toBeHidden();
	});

	test("the example server's root opens the example catalogue", async ({ page }) => {
		await page.goto('/');
		await expect(page).toHaveURL(/\/viewer\/\?catalogue=/);
		await expect(page.locator('.place_mark.is_focus')).toHaveAttribute('data-place', 'revenue-total');
		await expect(highlightLabels(page)).toHaveCount(2);
	});

	test('explains itself when opened without a place or file', async ({ page }) => {
		await page.goto('/viewer/');
		await expect(page.locator('.usage')).toContainText('?place=');
	});

	test('the toolbar pages and zooms', async ({ page }) => {
		await page.goto(viewerUrl('file=annual-report-2025&zoom=100'));
		await expect(page.locator('.page_count')).toHaveText('/ 3');
		await page.getByTitle('Next page').click();
		await expect(page.locator('.page_number')).toHaveValue('2');
		await page.getByTitle('Zoom in').click();
		await expect(page.locator('.zoom_level')).toHaveText('110%');
		await page.getByRole('button', { name: 'Fit the width' }).click();
		await expect(page.locator('.zoom_level')).not.toHaveText('110%');
		await page.getByRole('button', { name: 'Actual size' }).click();
		await expect(page.locator('.zoom_level')).toHaveText('100%');
		await page.getByTitle('Files and places').click();
		await expect(page.locator('.places')).toBeHidden();
	});
});

test.describe('mount function in a host page', () => {
	test('opens, is driven by the host, and tells the host what the reader chose', async ({ page }) => {
		await page.goto('/host/');
		await expect(page.locator('.file.is_open .file_name .name')).toHaveText('Field notes');
		await expect.poll(() => page.evaluate(() => (window as any).events.map((entry: any) => entry.name))).toEqual(['file']);

		await page.evaluate(() => (window as any).viewer.open({ place: 'net-result', highlight: ['staff-north'] }));
		await expect(page.locator('.place_mark.is_focus')).toHaveAttribute('data-place', 'net-result');
		expect(await page.evaluate(() => (window as any).viewer.highlights().map((place: any) => place.id))).toEqual(['staff-north']);

		await page.locator('.place_mark[data-place="revenue-total"]').click({ force: true });
		const chosen = await page.evaluate(() => (window as any).events.at(-1));
		expect(chosen.name).toBe('place');
		expect(chosen.event.file.publisher).toBe('Example Ltd');
		expect(chosen.event.place).toMatchObject({ id: 'revenue-total', file: 'annual-report-2025', page: 1, reviewed: true });

		await page.locator('[data-toggle-highlight="revenue-total"]').click();
		const changed = await page.evaluate(() => (window as any).events.at(-1));
		expect(changed.name).toBe('highlights');
		expect(changed.event.highlights.map((place: any) => place.id)).toEqual(['staff-north', 'revenue-total']);
		await page.evaluate(() => (window as any).viewer.setHighlights(['wind']));
		await expect(highlightLabels(page)).toHaveText(['Wind from the west, light.']);

		await page.locator('.file_name[data-file="field-notes"]').click();
		await expect(page.locator('.file.is_open .file_name .name')).toHaveText('Field notes');
		const opened = await page.evaluate(() => (window as any).events.filter((entry: any) => entry.name === 'file').map((entry: any) => [entry.event.file.id, entry.event.chosen]));
		expect(opened).toEqual([
			['field-notes', false],
			['annual-report-2025', false],
			['field-notes', true],
		]);
	});

	test('shows long lists a few entries at a time, keeping selected ones in sight', async ({ page }) => {
		await page.goto('/host/?limit=2');
		await page.evaluate(() => (window as any).viewer.open({ place: 'training-records' }));
		const top = page.locator('.file_places > li');
		await expect(top).toHaveCount(3);
		await expect(top.nth(2).locator('.more')).toHaveText('Show more (1)');
		const staff = page.locator('summary[data-node="files\u001fannual-report-2025\u001fStaff"] + .node_places > li');
		await expect(staff).toHaveCount(3);
		await expect(staff.nth(2).locator('button[data-place]')).toHaveAttribute('data-place', 'training-records');
		await top.nth(2).locator('.more').click();
		await expect(page.locator('.file_places > li.more')).toHaveCount(0);
		await expect(page.locator('.file_places > li').nth(2).locator('button[data-place]')).toHaveAttribute('data-place', 'openings-2026');
	});

	test('fetches each file the way the host page says', async ({ page, context }) => {
		const requests: { url: string; header?: string }[] = [];
		context.on('request', (request) => {
			if (request.url().includes('.pdf')) requests.push({ url: request.url(), header: request.headers()['x-viewer-test'] });
		});
		await page.goto('/host/?hook');
		await expect(page.locator('.file.is_open .file_name .name')).toHaveText('Field notes');
		expect(requests.length).toBeGreaterThan(0);
		for (const request of requests) expect(request).toEqual({ url: 'http://localhost:4173/field-notes.pdf?signature=test', header: 'field-notes' });
	});

	test('lets the host page restyle it with custom properties and plain rules', async ({ page }) => {
		await page.goto('/host/?theme');
		await page.evaluate(() => (window as any).viewer.open({ place: 'wind' }));
		await expect(page.locator('.place_mark.is_focus')).toHaveCSS('border-top-color', 'color(srgb 0.784314 0 0 / 0.95)');
		await expect(page.locator('.places')).toHaveCSS('width', '320px');
		await expect(page.locator('.toolbar')).toHaveCSS('background-color', 'rgb(1, 2, 3)');
	});

	test('takes a new catalogue without reopening the file', async ({ page }) => {
		await page.goto('/host/');
		await page.evaluate(() => (window as any).viewer.open({ place: 'wind', highlight: ['water-temperature'] }));
		await expect(page.locator('.file_places li')).toHaveCount(2);
		await page.evaluate(async () => {
			const catalogue = await (await fetch('/catalogue.json')).json();
			catalogue.places = catalogue.places.filter((place: any) => place.id !== 'water-temperature');
			catalogue.places.find((place: any) => place.id === 'wind').label = 'Wind, corrected';
			for (const view of catalogue.views) view.tree = view.tree.filter((node: any) => node.name !== 'Outdoors');
			await (window as any).viewer.setCatalogue(catalogue, location.origin + '/');
		});
		await expect(page.locator('.file_places li')).toHaveCount(1);
		await expect(focusedRow(page).locator('.name')).toHaveText('Wind, corrected');
		await expect(page.locator('.highlights')).toBeHidden();
		const fileEvents = await page.evaluate(() => (window as any).events.filter((entry: any) => entry.name === 'file').length);
		expect(fileEvents).toBe(1);
	});

	test('destroy removes the viewer', async ({ page }) => {
		await page.goto('/host/');
		await expect(page.locator('.file.is_open .file_name .name')).toHaveText('Field notes');
		await page.evaluate(() => (window as any).viewer.destroy());
		await expect(page.locator('.gooder_pdf_viewer')).toHaveCount(0);
	});
});

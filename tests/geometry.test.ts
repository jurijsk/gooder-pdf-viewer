import { expect, test } from 'vite-plus/test';
import { pageBox } from '../src/geometry.ts';

const a4 = [0, 0, 595.28, 841.89];

test('gives fractions of an upright page', () => {
	const box = pageBox([59.528, 84.189, 119.056, 42.0945], a4, 0);
	expect(box.left).toBeCloseTo(0.1);
	expect(box.top).toBeCloseTo(0.1);
	expect(box.width).toBeCloseTo(0.2);
	expect(box.height).toBeCloseTo(0.05);
});

test('measures a quarter-turned page with width and height swapped', () => {
	for (const rotation of [90, 270, -90]) {
		const box = pageBox([84.189, 59.528, 168.378, 29.764], a4, rotation);
		expect(box.left).toBeCloseTo(0.1);
		expect(box.top).toBeCloseTo(0.1);
		expect(box.width).toBeCloseTo(0.2);
		expect(box.height).toBeCloseTo(0.05);
	}
});

test('keeps width and height on a page turned upside down', () => {
	expect(pageBox([0, 0, 595.28, 841.89], a4, 180)).toEqual({ left: 0, top: 0, width: 1, height: 1 });
});

test('uses the crop box size, not its offset', () => {
	expect(pageBox([10, 10, 50, 50], [100, 200, 200, 300], 0)).toEqual({ left: 0.1, top: 0.1, width: 0.5, height: 0.5 });
});

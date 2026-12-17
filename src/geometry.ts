import type { Rect } from './catalogue.ts';

/** A box as fractions of the displayed page: 0 is the top or left edge, 1 the bottom or right. */
export interface PageBox {
	left: number;
	top: number;
	width: number;
	height: number;
}

/**
 * Turns a place's rect into fractions of the displayed page.
 * `viewBox` is the page's crop box in PDF units; `rotation` is the page's own rotation in degrees.
 * A rect is measured on the page as displayed, so a page turned a quarter has its width and height swapped.
 */
export function pageBox(rect: Rect, viewBox: readonly number[], rotation: number): PageBox {
	const boxWidth = Math.abs(viewBox[2] - viewBox[0]);
	const boxHeight = Math.abs(viewBox[3] - viewBox[1]);
	const quarterTurned = ((rotation % 360) + 360) % 180 === 90;
	const pageWidth = quarterTurned ? boxHeight : boxWidth;
	const pageHeight = quarterTurned ? boxWidth : boxHeight;
	const [x, y, width, height] = rect;
	return { left: x / pageWidth, top: y / pageHeight, width: width / pageWidth, height: height / pageHeight };
}

import { parseMarkdown } from 'comark/core';
import { describe, expect, test } from 'vite-plus/test';
import { safeNodes } from '../src/markdown.ts';

const safe = async (markdown: string, headingLevel = 3) => safeNodes((await parseMarkdown(markdown)).nodes, headingLevel);

describe('safeNodes', () => {
	test('keeps formatting, lists and links, and opens a link beside the viewer', async () => {
		expect(await safe('See **this** and [the report](https://example.org/r).\n\n- one\n- two')).toEqual([
			{
				tag: 'p',
				attributes: {},
				children: [
					'See ',
					{ tag: 'strong', attributes: {}, children: ['this'] },
					' and ',
					{ tag: 'a', attributes: { href: 'https://example.org/r', target: '_blank', rel: 'noopener noreferrer' }, children: ['the report'] },
					'.',
				],
			},
			{
				tag: 'ul',
				attributes: {},
				children: [
					{ tag: 'li', attributes: {}, children: ['one'] },
					{ tag: 'li', attributes: {}, children: ['two'] },
				],
			},
		]);
	});

	test('keeps raw HTML as text', async () => {
		expect(await safe('<script>alert(1)</script> <img src=x onerror=alert(1)>')).toEqual([{ tag: 'p', attributes: {}, children: ['<script>alert(1)</script> <img src=x onerror=alert(1)>'] }]);
	});

	test('drops an address that could run script, and keeps a relative one or a mail one', async () => {
		const links = (await safe('[a](javascript:alert(1)) [b](rel/page) [c](mailto:someone@example.org)'))[0] as { children: unknown[] };
		expect(links.children.filter((child) => typeof child !== 'string')).toEqual([
			{ tag: 'a', attributes: { href: 'rel/page', target: '_blank', rel: 'noopener noreferrer' }, children: ['b'] },
			{ tag: 'a', attributes: { href: 'mailto:someone@example.org', target: '_blank', rel: 'noopener noreferrer' }, children: ['c'] },
		]);
		expect(
			safeNodes(
				[
					['a', { href: 'java\tscript:alert(1)' }, 'x'],
					['img', { src: 'data:image/png;base64,AA' }],
				],
				3,
			),
		).toEqual([{ tag: 'a', attributes: {}, children: ['x'] }]);
	});

	test('carries the headings on from the level given, and keeps only known elements and attributes', async () => {
		expect(await safe('# Top\n\n#### Deep', 3)).toEqual([
			{ tag: 'h3', attributes: {}, children: ['Top'] },
			{ tag: 'h6', attributes: {}, children: ['Deep'] },
		]);
		expect(
			safeNodes(
				[
					['custom', { class: 'x' }, ['em', { style: 'color: red', id: 'y' }, 'kept']],
					[null, {}, 'a comment'],
					['constructor', {}, 'text'],
				],
				3,
			),
		).toEqual([{ tag: 'em', attributes: {}, children: ['kept'] }, 'text']);
	});
});

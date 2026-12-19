import type { Node as MarkdownNode } from 'comark/core';

/** An element of rendered Markdown that can neither run script nor load anything but an image or a page the reader opens. */
export interface SafeElement {
	tag: string;
	attributes: Record<string, string>;
	children: SafeNode[];
}

export type SafeNode = string | SafeElement;

/** The elements Markdown may produce here, each with the only attributes it keeps. Any other element is dropped, and its text kept. */
const allowedAttributes: Record<string, string[]> = {
	p: [],
	br: [],
	hr: [],
	strong: [],
	em: [],
	del: [],
	s: [],
	code: [],
	pre: [],
	blockquote: [],
	ul: [],
	ol: ['start'],
	li: [],
	a: ['href', 'title'],
	img: ['src', 'alt', 'title'],
	table: [],
	thead: [],
	tbody: [],
	tr: [],
	th: [],
	td: [],
};

/** Which schemes an address may have; a relative address takes the page's own. */
const allowedSchemes: Record<string, string[]> = { href: ['http:', 'https:', 'mailto:'], src: ['http:', 'https:'] };

const hasAllowedScheme = (address: string, schemes: string[]) => {
	try {
		return schemes.includes(new URL(address, 'https://relative.invalid/').protocol);
	} catch {
		return false;
	}
};

/**
 * Keeps of a Markdown tree only the elements and attributes that are safe to put in the page.
 * @param headingLevel The level a Markdown `#` heading becomes, so the headings in a value carry on from those around it.
 */
export function safeNodes(nodes: MarkdownNode[], headingLevel: number): SafeNode[] {
	const safe: SafeNode[] = [];
	for (const node of nodes) {
		if (typeof node === 'string') {
			safe.push(node);
			continue;
		}
		const [tag, attributes, ...children] = node;
		if (tag === null) continue;
		const heading = /^h([1-6])$/.exec(tag);
		const safeTag = heading ? `h${Math.min(Number(heading[1]) + headingLevel - 1, 6)}` : tag;
		const kept = heading ? [] : Object.hasOwn(allowedAttributes, tag) ? allowedAttributes[tag] : undefined;
		const safeChildren = safeNodes(children as MarkdownNode[], headingLevel);
		if (!kept) {
			safe.push(...safeChildren);
			continue;
		}
		const safeAttributes: Record<string, string> = {};
		for (const name of kept) {
			const value = attributes[name];
			if (typeof value !== 'string' && typeof value !== 'number') continue;
			const text = String(value);
			if (allowedSchemes[name] && !hasAllowedScheme(text, allowedSchemes[name])) continue;
			safeAttributes[name] = text;
		}
		// A link opens beside the viewer, so the reader keeps their place in the document.
		if (tag === 'a' && safeAttributes.href) Object.assign(safeAttributes, { target: '_blank', rel: 'noopener noreferrer' });
		if (tag === 'img' && !safeAttributes.src) continue;
		safe.push({ tag: safeTag, attributes: safeAttributes, children: safeChildren });
	}
	return safe;
}

function appendNodes(parent: ParentNode, nodes: SafeNode[]): void {
	for (const node of nodes) {
		if (typeof node === 'string') {
			parent.append(node);
			continue;
		}
		const element = document.createElement(node.tag);
		for (const [name, value] of Object.entries(node.attributes)) element.setAttribute(name, value);
		appendNodes(element, node.children);
		parent.append(element);
	}
}

let parser: Promise<typeof import('comark/core')> | undefined;

/** Renders Markdown as elements, loading the parser the first time; raw HTML in the text stays text. */
export async function renderMarkdown(markdown: string, headingLevel: number): Promise<DocumentFragment> {
	parser ??= import('comark/core').catch((error: unknown) => {
		parser = undefined;
		throw error;
	});
	const { parseMarkdown } = await parser;
	const tree = await parseMarkdown(markdown);
	const fragment = document.createDocumentFragment();
	appendNodes(fragment, safeNodes(tree.nodes, headingLevel));
	return fragment;
}

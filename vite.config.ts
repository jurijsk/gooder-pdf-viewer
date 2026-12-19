import path from 'node:path';
import { defineConfig } from 'vite-plus';
import { pdfjsAssets } from './scripts/pdfjs-assets.ts';

const root = import.meta.dirname;

export default defineConfig({
	root: path.join(root, 'page'),
	base: './',
	publicDir: false,
	plugins: [pdfjsAssets({ '/example/': path.join(root, 'example') })],
	build: {
		outDir: path.join(root, 'dist/viewer'),
		emptyOutDir: true,
	},
	pack: {
		cwd: root,
		entry: ['src/index.ts'],
		platform: 'browser',
		target: 'es2023',
		deps: {
			resolveDepSubpath: true,
			// vugluscr, the document's scrollbar, and comark, which renders a place's details, are built into the library, so a page loading it
			// without a bundler has no bare import to resolve. comark's own packages come with it; the library loads them only for a place with details.
			alwaysBundle: ['vugluscr', 'comark'],
			onlyBundle: ['vugluscr', 'comark', 'markdown-exit', 'linkify-it', 'uc.micro', 'mdurl', 'punycode.js', 'character-entities', 'character-entities-legacy'],
		},
		dts: {
			generator: 'tsrs',
		},
		exports: false,
	},
	test: {
		root,
		include: ['tests/**/*.test.ts'],
	},
	lint: {
		options: {
			typeAware: true,
			typeCheck: true,
		},
	},
	fmt: {
		useTabs: true,
		singleQuote: true,
		printWidth: 200,
		ignorePatterns: ['dist/**', 'example/**', '.meta/backlog/**', '*.md'],
	},
});

// A backlog item's stage and title, as the backlog gives them, and the copies of them elsewhere: the first line repeated in its details file, that file's
// heading, and every entry or link that names the item. The backlog is the source; a copy that differs is stale (.github/instructions/backlogs.instructions.md).
//
// The backlog is an HTML page, each item a <details class="item" id="N"> whose <summary> holds its number, title and stage. A Markdown backlog, each item's
// first line under its heading, is read too, so the same check serves a project that keeps one.
//
// In an HTML details file a copy is a coloured tag, and the page carries the tags' styles in a <style id="backlog-stages"> block; in Markdown it is text. A
// related-tickets entry puts the stage first, before the number. The older forms (the stage as text after the number in HTML, in brackets after the title in
// a related entry) are still read, so a fix rewrites them into the current ones.

import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

export const STAGES = ['Inbox', 'To design', 'Ready', 'Building', 'Built'] as const;
export const FLAGS = ['blocked', 'parked'] as const;

/** A stage as written in text: one of `STAGES`, with a flag after a comma (`Ready, blocked`). */
const STAGE = `(?:${STAGES.join('|')})(?:, (?:${FLAGS.join('|')}))?`;

/** A stage as an HTML tag, its flag a second tag beside it. */
const STAGE_TAG = `<span class="stage s-[a-z-]+">(?:${STAGES.join('|')})</span>(?: <span class="flag f-[a-z]+">(?:${FLAGS.join('|')})</span>)?`;

const slug = (text: string) => text.toLowerCase().replace(/ /g, '-');

/** The HTML tags for a stage written as text: `Ready, blocked` → a Ready tag and a blocked tag. */
export function stageTag(stage: string): string {
	const [name, flag] = stage.split(', ');
	return `<span class="stage s-${slug(name)}">${name}</span>${flag ? ` <span class="flag f-${flag}">${flag}</span>` : ''}`;
}

/** A stage as text, from any of the forms a copy takes: text, text in brackets, or HTML tags. */
function stageText(written: string | undefined): string | undefined {
	if (!written) return undefined;
	const parts = [...written.matchAll(/<span class="(?:stage|flag) [^"]*">([^<]*)<\/span>/g)].map((match) => match[1]);
	if (parts.length) return parts.join(', ');
	return written.replace(/^ · | · $|^ \(|\)$/g, '').trim() || undefined;
}

/** The tags' colours, one block per HTML details file that shows a stage. */
export const STAGE_STYLE = `<style id="backlog-stages">
.stage, .flag { display: inline-block; font-size: 12px; font-weight: 600; line-height: 1.5; padding: 0 7px; border-radius: 10px; white-space: nowrap; vertical-align: 1px; }
.s-inbox { background: #eef0f3; color: #4a5260; }
.s-to-design { background: #efe9fb; color: #5b3a9e; }
.s-ready { background: #e6f0fb; color: #1c4f8a; }
.s-building { background: #fdf3e1; color: #8a5a00; }
.s-built { background: #e8f5e9; color: #2f6b32; }
.f-blocked { background: #fbeceb; color: #b3261e; }
.f-parked { background: #f1f1f1; color: #666666; }
</style>`;

/** An item's first line in a backlog: the number in bold, then the stage, then the date; or, not yet staged, the date straight after the number. */
const BACKLOG_LINE = new RegExp(`^\\*\\*#(\\d+)\\*\\* · (?:(${STAGE}) · )?(\\d{4}-\\d{2}-\\d{2})`);

/** The first line repeated in a details file, the number linked back to the backlog, with the stage it is written in there. */
const DETAILS_LINE = [
	{ html: false, pattern: new RegExp(`^(\\[\\*\\*#(\\d+)\\*\\*\\]\\([^)]*\\))( · (?:${STAGE}))?( · \\d{4}-\\d{2}-\\d{2})`, 'm') },
	{ html: true, pattern: new RegExp(`(<a href="(?:backlog|done)\\.(?:md|html)#[^"]*"><b>#(\\d+)</b></a>)( · (?:${STAGE_TAG}|${STAGE}))?( · \\d{4}-\\d{2}-\\d{2})`) },
];

const MD_ENTRY = `\\*\\*#(\\d+)\\*\\* \\[[^\\]]+\\]\\([^)]+\\)`;
const HTML_ENTRY = `<b>#(\\d+)</b> <a [^>]*>[^<]*</a>`;
const MD_BULLET = `^[ \\t]*[-*] `;
const HTML_BULLET = `<li>\\s*`;

/**
 * An item named in a details file: the number in bold and the linked title. Where it starts a list item (a related-tickets entry), its stage goes first; named
 * in running prose, after the title. Each pattern captures what comes before the entry, the stage written before it, the entry, its number, and the stage
 * written after it; `write` gives the entry with the backlog's stage.
 */
const MENTIONS = [
	{
		kind: 'related',
		pattern: new RegExp(`(${MD_BULLET})(${STAGE} · )?(${MD_ENTRY})( \\((?:${STAGE})\\))?`, 'gm'),
		current: (before?: string, after?: string) => !after,
		write: (bullet: string, entry: string, stage: string) => `${bullet}${stage} · ${entry}`,
	},
	{
		kind: 'related',
		pattern: new RegExp(`(${HTML_BULLET})(${STAGE_TAG} )?(${HTML_ENTRY})( \\((?:${STAGE})\\))?`, 'g'),
		current: (before?: string, after?: string) => !after,
		write: (li: string, entry: string, stage: string) => `${li}${stageTag(stage)} ${entry}`,
	},
	{
		kind: 'named in prose',
		pattern: new RegExp(`(?<!${MD_BULLET}(?:${STAGE} · )?)()()(${MD_ENTRY})( \\((?:${STAGE})\\))?`, 'gm'),
		current: () => true,
		write: (_: string, entry: string, stage: string) => `${entry} (${stage})`,
	},
	{
		kind: 'named in prose',
		pattern: new RegExp(`(?<!${HTML_BULLET}(?:${STAGE_TAG} )?)()()(${HTML_ENTRY})( (?:${STAGE_TAG}|\\((?:${STAGE})\\)))?`, 'g'),
		current: (before?: string, after?: string) => !after || after.includes('<span'),
		write: (_: string, entry: string, stage: string) => `${entry} ${stageTag(stage)}`,
	},
];

export interface StageProblem {
	file: string;
	item: number;
	problem: string;
}

/** Where a backlog keeps the items it has built: `done.md` beside it, whose items count as the backlog's. */
const doneFile = (backlogFile: string): string => path.join(path.dirname(backlogFile), 'done.md');

/** An item's title row in the HTML backlog: its number, its title, and its stage as tags. */
const HTML_ITEM = new RegExp(
	`<details class="item" id="(\\d+)">\\s*<summary><a class="num" href="#\\d+">#\\d+</a> <span class="title">([^<]*)</span>(?: <span class="state">(${STAGE_TAG})</span>)?`,
	'g',
);

const escapeHtml = (text: string): string => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const unescapeHtml = (text: string): string => text.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');

/**
 * Each item's stage by its number, as the backlog gives it (an HTML backlog in each item's title row; a Markdown one in the first lines of the backlog and its
 * done file); an item with none is listed under `unstaged`. And each item's title, where the backlog is an HTML page.
 */
export function backlogStages(backlogFile: string): { stages: Map<number, string>; unstaged: number[]; titles: Map<number, string> } {
	const stages = new Map<number, string>();
	const titles = new Map<number, string>();
	const unstaged: number[] = [];
	if (backlogFile.endsWith('.html')) {
		for (const [, number, title, tags] of readFileSync(backlogFile, 'utf8').matchAll(HTML_ITEM)) {
			titles.set(Number(number), unescapeHtml(title!));
			const stage = stageText(tags);
			if (stage) stages.set(Number(number), stage);
			else unstaged.push(Number(number));
		}
		return { stages, unstaged, titles };
	}
	const files = [backlogFile, doneFile(backlogFile)].filter((file) => existsSync(file));
	for (const line of files.flatMap((file) => readFileSync(file, 'utf8').split('\n'))) {
		const match = BACKLOG_LINE.exec(line);
		if (!match) continue;
		if (match[2]) stages.set(Number(match[1]), match[2]);
		else unstaged.push(Number(match[1]));
	}
	return { stages, unstaged, titles };
}

/** A page's text up to the blocks Codon keeps at its end (its comment threads, its highlights), which are never edited: a thread may name an item as it was called then. */
function ownText(text: string): [string, string] {
	const at = text.search(/<!-- codon:(?:comments|highlights)/);
	return at < 0 ? [text, ''] : [text.slice(0, at), text.slice(at)];
}

/**
 * Where a details file names an item by its title, each pattern capturing what comes before the title, the item's number, the title, and what comes after:
 * a related entry or a mention (the number in bold, then the linked title), and a link whose text is the number and the title. `target` picks the link's
 * address out of what was captured: only a link into this backlog names one of its items, since another project's backlog numbers its own.
 */
const TITLED = {
	html: [
		{ pattern: /(<b>#(\d+)<\/b> <a [^>]*>)([^<]*)(<\/a>)/g, target: (before: string) => /href="([^"]*)"/.exec(before)?.[1] },
		{ pattern: /(<a [^>]*>#(\d+) )([^<]*)(<\/a>)/g, target: (before: string) => /href="([^"]*)"/.exec(before)?.[1] },
	],
	md: [
		{ pattern: /(\*\*#(\d+)\*\* \[)([^\]]+)(\]\([^)]*\))/g, target: (_: string, after: string) => after.slice(2, -1) },
		{ pattern: /(\[#(\d+) )([^\]]+)(\]\([^)]*\))/g, target: (_: string, after: string) => after.slice(2, -1) },
	],
};

/** Whether a link's address is in this backlog's folder: the backlog itself or a details file beside it, as a relative link or as a Codon link to it. */
const inThisBacklog = (target: string | undefined): boolean =>
	target !== undefined && /^(?:(?:vscode:\/\/[\w.-]+|https?:\/\/127\.0\.0\.\d+:\d+)\/open\?file=\.meta\/backlog\/)?(?:#|(?:backlog|done)\.(?:md|html)(?:[#&]|$)|\d+_[^/]*$)/.test(target);

/** The details files beside a backlog: every Markdown and HTML file in its folder but the backlog itself and its done file. */
function detailsFiles(backlogFile: string): string[] {
	const folder = path.dirname(backlogFile);
	return readdirSync(folder)
		.filter((name) => /\.(md|html)$/.test(name) && name !== path.basename(backlogFile) && name !== path.basename(doneFile(backlogFile)))
		.map((name) => path.join(folder, name));
}

/**
 * Checks every copy of a stage in the details files against the backlog, and its form: an HTML copy is a tag, and a related entry puts the stage first. With
 * `fix`, writes the backlog's stage over a stale copy, in the current form, and gives an HTML file that shows a stage the tags' styles. An entry for an item no
 * longer in the backlog is reported, never changed: it names an item that came out.
 */
export function checkStages(backlogFile: string, fix: boolean): StageProblem[] {
	const { stages, unstaged, titles } = backlogStages(backlogFile);
	const problems: StageProblem[] = unstaged.map((item) => ({ file: backlogFile, item, problem: 'has no stage in its first line' }));
	for (const file of detailsFiles(backlogFile)) {
		const whole = readFileSync(file, 'utf8');
		const [text, kept] = ownText(whole);
		let changed = text;
		const note = (item: number, problem: string) => problems.push({ file, item, problem });
		const html = file.endsWith('.html');
		/** A title as the file writes it, and the backlog's for the item, written the same way. */
		const titled = (item: number, written: string, where: string): string | undefined => {
			const title = titles.get(item);
			if (title === undefined) return undefined;
			const wanted = html ? escapeHtml(title) : title;
			if (written === wanted) return undefined;
			note(item, `${where}: titled "${written}", the backlog says "${title}"`);
			return fix ? wanted : undefined;
		};
		/* The file's own item is the one its name starts with: its heading, and in HTML its page title, are the item's title. */
		const own = Number(/^(\d+)_/.exec(path.basename(file))?.[1]);
		if (own && titles.has(own)) {
			const headings = html ? [/(<title>)([^<]*)(<\/title>)/, /(<h1>)([^<]*)(<\/h1>)/] : [/(^# )(.+)($)/m];
			for (const heading of headings)
				changed = changed.replace(heading, (all, before: string, written: string, after: string) => {
					const title = titled(own, written, 'heading');
					return title === undefined ? all : `${before}${title}${after}`;
				});
		}
		for (const { pattern, target } of TITLED[html ? 'html' : 'md']) {
			changed = changed.replace(pattern, (all, before: string, number: string, written: string, after: string) => {
				if (!inThisBacklog(target(before, after))) return all;
				const title = titled(Number(number), written, 'named');
				return title === undefined ? all : `${before}${title}${after}`;
			});
		}
		/** The replacement for a copy, or undefined to leave it: a stale stage, or a stage in an older form, is rewritten under `fix`. */
		const staged = (item: number, written: string | undefined, current: boolean, kind: string, write: (stage: string) => string): string | undefined => {
			const stage = stages.get(item);
			const was = stageText(written);
			if (stage === undefined) {
				if (!unstaged.includes(item) && kind !== 'first line') note(item, `is ${kind === 'related' ? 'named as related' : 'named'} but is not in the backlog`);
				return undefined;
			}
			if (was === stage && current) return undefined;
			note(item, was === stage ? `${kind}: written in an older form` : `${kind}: ${was ? `says "${was}"` : 'has no stage'}, the backlog says "${stage}"`);
			return fix ? write(stage) : undefined;
		};
		for (const { html: tagged, pattern } of DETAILS_LINE) {
			changed = changed.replace(pattern, (all, link: string, number: string, written: string | undefined, date: string) => {
				const current = !written || !tagged || written.includes('<span');
				return staged(Number(number), written, current, 'first line', (stage) => `${link} · ${tagged ? stageTag(stage) : stage}${date}`) ?? all;
			});
		}
		for (const { kind, pattern, current, write } of MENTIONS) {
			changed = changed.replace(pattern, (all, lead: string, before: string | undefined, entry: string, number: string, after: string | undefined) => {
				const written = before || after;
				return staged(Number(number), written, current(before, after), kind, (stage) => write(lead, entry, stage)) ?? all;
			});
		}
		/* A link to an item by its number, into the HTML backlog: the item has to be there. */
		if (titles.size) {
			for (const [, number] of changed.matchAll(/backlog\.html(?:#|&amp;id=|&id=)(\d+)/g)) {
				if (!titles.has(Number(number))) note(Number(number), 'is linked in the backlog but is not there');
			}
		}
		if (file.endsWith('.html') && /<span class="stage s-/.test(changed) && !changed.includes('id="backlog-stages"')) {
			note(0, 'shows a stage but has no stage styles');
			if (fix) changed = changed.replace('</head>', `${STAGE_STYLE}\n</head>`);
		}
		if (fix && changed !== text) writeFileSync(file, changed + kept);
	}
	return problems;
}

// Reports a backlog item with no stage, and every copy of a stage or a title that differs from the backlog's: the first line repeated in a details file, its
// heading, a related-tickets entry, a link that names an item. Exits non-zero when one is found. With --fix, writes the backlog's stage and title over each
// stale copy; an item with no stage still needs one by hand.
//
// Usage:  npm run check:backlog [-- --fix]

import path from 'node:path';
import { checkStages } from './backlog-stages.ts';

const repoRoot = path.resolve(import.meta.dirname, '../..');
const fix = process.argv.includes('--fix');
const backlog = path.join(repoRoot, '.meta/backlog/backlog.html');
const problems = checkStages(backlog, fix);
for (const { file, item, problem } of problems) console.log(`${path.relative(repoRoot, file)}  ${item ? `#${item} ` : ''}${problem}`);
const fixable = (problem: string) => /the backlog says|older form|stage styles/.test(problem);
const failing = problems.filter((problem) => !problem.problem.includes('not in the backlog') && !(fix && fixable(problem.problem)));
const summary = problems.length
	? `check:backlog: ${problems.length} finding(s)${fix ? ', stale copies rewritten from the backlog' : ''}.`
	: 'check:backlog: every item has a stage, and every copy of a stage or a title matches the backlog.';
console.log(summary);
process.exitCode = failing.length ? 1 : 0;

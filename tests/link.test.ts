import { expect, test } from 'vite-plus/test';
import { readTarget, writeTarget } from '../src/link.ts';

test('reads a place alone', () => {
	expect(readTarget('?place=revenue-total')).toEqual({ place: 'revenue-total' });
});

test('reads a file with a page, zoom and search', () => {
	expect(readTarget('file=a&page=3&zoom=150&find=total')).toEqual({ file: 'a', page: 3, zoom: 150, find: 'total' });
});

test('reads a label', () => {
	expect(readTarget('place=p&label=Revenue%20in%20the%20year')).toEqual({ place: 'p', label: 'Revenue in the year' });
});

test('ignores a page or zoom that is not a positive number', () => {
	expect(readTarget('file=a&page=zero&zoom=-5')).toEqual({ file: 'a' });
});

test('has no target without a file, place or highlight', () => {
	expect(readTarget('page=2&label=x')).toBeUndefined();
	expect(readTarget(new URLSearchParams())).toBeUndefined();
});

test('reads highlights, separated by commas or repeated', () => {
	expect(readTarget('place=a&highlight=b,c&highlight=d')).toEqual({ place: 'a', highlight: ['b', 'c', 'd'] });
	expect(readTarget('highlight=b')).toEqual({ highlight: ['b'] });
	expect(writeTarget({ highlight: ['a', 'b'] })).toBe('highlight=a%2Cb');
});

test('writes what it reads', () => {
	const target = { file: 'a b', place: 'p/1', highlight: ['h 1', 'h2'], label: 'Ünits & more', page: 2, zoom: 125, find: 'x' };
	expect(readTarget(writeTarget(target))).toEqual(target);
});

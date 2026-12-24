import { describe, expect, it } from 'vitest';
import { activeHref } from './nav';

describe('activeHref', () => {
	const hrefs = ['/', '/practice', '/review', '/instructor', '/instructor/groups'];

	it('matches the page itself', () => {
		expect(activeHref(hrefs, '/')).toBe('/');
		expect(activeHref(hrefs, '/review')).toBe('/review');
	});

	it('keeps the section active on its subpages', () => {
		expect(activeHref(hrefs, '/practice/lights')).toBe('/practice');
	});

	it('prefers the deepest link', () => {
		expect(activeHref(hrefs, '/instructor/groups/123')).toBe('/instructor/groups');
		expect(activeHref(hrefs, '/instructor')).toBe('/instructor');
	});

	it('never activates home for other pages', () => {
		expect(activeHref(hrefs, '/progress')).toBeUndefined();
	});

	it('does not match a prefix that is not a path segment', () => {
		expect(activeHref(hrefs, '/reviewed')).toBeUndefined();
	});
});

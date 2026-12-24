import { describe, expect, it } from 'vitest';
import { neighbors, oneOf, withParams } from './explorer';

describe('explorer helpers', () => {
	it('oneOf keeps only known values', () => {
		expect(oneOf(['bow', 'stern'] as const, 'stern', 'bow')).toBe('stern');
		expect(oneOf(['bow', 'stern'] as const, '<script>', 'bow')).toBe('bow');
		expect(oneOf(['bow', 'stern'] as const, null, 'bow')).toBe('bow');
	});

	it('withParams changes, adds and removes params', () => {
		const q = new URLSearchParams('vessel=nuc&view=bow&hide=1');
		expect(withParams(q, { view: 'port', hide: null })).toBe('?vessel=nuc&view=port');
		expect(withParams(q, { time: 'day' })).toBe('?vessel=nuc&view=bow&hide=1&time=day');
	});

	it('neighbors wraps around', () => {
		expect(neighbors(['a', 'b', 'c'], 'a')).toEqual({ prev: 'c', next: 'b' });
		expect(neighbors(['a', 'b', 'c'], 'c')).toEqual({ prev: 'b', next: 'a' });
	});
});

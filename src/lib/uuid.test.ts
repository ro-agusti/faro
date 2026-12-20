import { describe, expect, it } from 'vitest';
import { isUuid } from './uuid';
import { match as matchEdit } from '../params/edit';
import { match as matchUuid } from '../params/uuid';

describe('isUuid', () => {
	it('accepts uuids and rejects anything Postgres would choke on', () => {
		const id = crypto.randomUUID();
		expect(isUuid(id)).toBe(true);
		expect(isUuid(id.toUpperCase())).toBe(true);
		for (const bad of ['', 'abc', `${id}x`, id.slice(1), null, undefined]) expect(isUuid(bad)).toBe(false);
	});

	it('route matchers: [id=uuid] and [id=edit] (also "new")', () => {
		expect(matchUuid('new')).toBe(false);
		expect(matchEdit('new')).toBe(true);
		expect(matchEdit(crypto.randomUUID())).toBe(true);
		expect(matchEdit('nuevo')).toBe(false);
	});
});

import { describe, expect, it } from 'vitest';
import { databaseUrl } from './index';

describe('databaseUrl', () => {
	it('uses Hyperdrive when the Worker has the binding', () => {
		expect(databaseUrl({ HYPERDRIVE: { connectionString: 'postgres://hyperdrive' } }, 'postgres://env')).toBe('postgres://hyperdrive');
	});

	it('falls back to DATABASE_URL (local dev, or no binding yet)', () => {
		expect(databaseUrl(undefined, 'postgres://env')).toBe('postgres://env');
		expect(databaseUrl({}, 'postgres://env')).toBe('postgres://env');
		expect(databaseUrl({ HYPERDRIVE: {} }, 'postgres://env')).toBe('postgres://env');
		expect(databaseUrl(undefined, undefined)).toBeUndefined();
	});
});

import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as schema from './schema';

/**
 * One client per request: Cloudflare Workers can't keep a connection open between requests.
 * DATABASE_URL must point to Supabase's pooler in transaction mode (port 6543) or to a
 * Hyperdrive binding. prepare:false is required by the transaction pooler.
 */
export function createDb(url: string, { max = 1 } = {}) {
	const client = postgres(url, { prepare: false, max });
	return {
		db: drizzle(client, { schema }),
		close: () => client.end({ timeout: 5 })
	};
}

export type Db = ReturnType<typeof createDb>['db'];

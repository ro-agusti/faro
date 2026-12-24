import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as schema from './schema';

/**
 * One client per request: Cloudflare Workers can't keep a connection open between requests.
 * The URL is Hyperdrive's (binding HYPERDRIVE, which keeps the connections to Supabase open and
 * shares them) or else DATABASE_URL: Supabase's Session pooler (port 5432). Not the Transaction
 * pooler (6543): it left queries hanging until the 2-minute statement timeout.
 * prepare:false works with both.
 */
export function createDb(url: string, { max = 1, idleTimeout = 0 } = {}) {
	// idleTimeout (seconds, 0 = never): long-lived clients release connections they aren't using
	const client = postgres(url, { prepare: false, max, idle_timeout: idleTimeout });
	return {
		db: drizzle(client, { schema }),
		close: () => client.end({ timeout: 5 })
	};
}

export type Db = ReturnType<typeof createDb>['db'];

/** Hyperdrive's connection string when the Worker has the binding, else the env URL. */
export function databaseUrl(platformEnv: Record<string, unknown> | undefined, envUrl: string | undefined): string | undefined {
	const hyperdrive = platformEnv?.HYPERDRIVE as { connectionString?: unknown } | undefined;
	return typeof hyperdrive?.connectionString === 'string' ? hyperdrive.connectionString : envUrl;
}

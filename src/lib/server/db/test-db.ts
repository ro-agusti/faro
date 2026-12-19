/**
 * In-memory Postgres (PGlite) with the app's schema, for service tests. Test-only: never import from app code.
 */
import { PGlite } from '@electric-sql/pglite';
import { drizzle } from 'drizzle-orm/pglite';
import { generateDrizzleJson, generateMigration } from 'drizzle-kit/api';
import type { Db } from './index';
import * as schema from './schema';

export async function createTestDb() {
	const client = new PGlite();
	// Supabase creates the "auth" schema; drizzle only declares auth.users to reference it.
	await client.exec('create schema if not exists auth');
	const statements = await generateMigration(generateDrizzleJson({}), generateDrizzleJson(schema));
	for (const statement of statements) {
		if (!/^create schema "auth"/i.test(statement.trim())) await client.exec(statement);
	}
	// Services are typed for the postgres-js driver; the query API is the same.
	const db = drizzle(client, { schema }) as unknown as Db;
	return { db, close: () => client.close() };
}

/** A user with a profile (auth.users is owned by Supabase, so tests insert it by hand). */
export async function createTestProfile(db: Db, role: (typeof schema.role.enumValues)[number] = 'instructor') {
	const id = crypto.randomUUID();
	await db.insert(schema.authUsers).values({ id });
	const [profile] = await db.insert(schema.profiles).values({ id, email: `${id}@test.local`, role }).returning();
	return profile;
}

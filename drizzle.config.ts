import { defineConfig } from 'drizzle-kit';

// Migrations use a direct connection (port 5432), not the transaction pooler.
export default defineConfig({
	schema: './src/lib/server/db/schema.ts',
	out: './drizzle',
	dialect: 'postgresql',
	dbCredentials: { url: process.env.DIRECT_DATABASE_URL! },
	schemaFilter: ['public'], // auth.* belongs to Supabase
	strict: true,
	verbose: true
});

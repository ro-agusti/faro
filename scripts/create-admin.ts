/**
 * First admin, without Google: npm run create-admin -- tu@email.com
 * Prints a temporary password (asked to change on first sign-in). If the email already has an
 * account, it becomes admin and gets a new temporary password (also for a forgotten one).
 * Reads .env: DIRECT_DATABASE_URL (or DATABASE_URL), PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY.
 */
import { createAuthAdmin } from '../src/lib/server/auth-admin';
import { createDb } from '../src/lib/server/db';
import { AccountError, ensureAdminAccount } from '../src/lib/server/services/accounts';

process.loadEnvFile?.('.env');

const email = process.argv[2];
const env = (name: string) => {
	const value = process.env[name];
	if (!value) throw new Error(`Falta ${name} en .env`);
	return value;
};

if (!email) {
	console.error('Uso: npm run create-admin -- tu@email.com');
	process.exit(1);
}

const { db, close } = createDb(process.env.DIRECT_DATABASE_URL || env('DATABASE_URL'));
try {
	const auth = createAuthAdmin(env('PUBLIC_SUPABASE_URL'), env('SUPABASE_SERVICE_ROLE_KEY'));
	const { password, created } = await ensureAdminAccount(db, auth, email);
	console.log(created ? `\nCuenta de admin creada para ${email}.` : `\n${email} ya tenía cuenta: ahora es admin y tiene contraseña nueva.`);
	console.log(`Contraseña temporal: ${password}`);
	console.log('Entrá a /login con ese email y esa contraseña; te va a pedir que elijas una nueva.\n');
} catch (e) {
	console.error(e instanceof AccountError || e instanceof Error ? `Error: ${e.message}` : e);
	process.exitCode = 1;
} finally {
	await close();
}

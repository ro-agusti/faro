import { env as publicEnv } from '$env/dynamic/public';
import { env } from '$env/dynamic/private';
import { createAuthAdmin, type AuthAdmin } from './auth-admin';
import { requireEnv } from './env';

export type { AuthAdmin } from './auth-admin';

/** AuthAdmin with the app's environment (SUPABASE_SERVICE_ROLE_KEY: server only, never PUBLIC_). */
export function supabaseAuthAdmin(): AuthAdmin {
	return createAuthAdmin(
		requireEnv('PUBLIC_SUPABASE_URL', publicEnv.PUBLIC_SUPABASE_URL),
		requireEnv('SUPABASE_SERVICE_ROLE_KEY', env.SUPABASE_SERVICE_ROLE_KEY)
	);
}

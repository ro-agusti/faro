/**
 * The only use of the service role key: creating accounts with a temporary password.
 * Services depend on the AuthAdmin interface, so tests use a fake instead of Supabase.
 * No SvelteKit imports: scripts/create-admin.ts uses it too.
 */
import { createClient } from '@supabase/supabase-js';

export interface AuthAdmin {
	/** Creates a confirmed user. Returns its id, or an error message in Spanish. */
	createUser(input: { email: string; password: string; fullName: string | null }): Promise<{ id: string } | { error: string }>;
	setPassword(userId: string, password: string): Promise<{ error?: string }>;
	deleteUser(userId: string): Promise<void>;
}

export function createAuthAdmin(supabaseUrl: string, serviceRoleKey: string): AuthAdmin {
	const client = createClient(supabaseUrl, serviceRoleKey, { auth: { persistSession: false, autoRefreshToken: false } });
	return {
		async createUser({ email, password, fullName }) {
			const { data, error } = await client.auth.admin.createUser({
				email,
				password,
				email_confirm: true,
				user_metadata: fullName ? { full_name: fullName } : {}
			});
			if (error || !data.user) {
				const exists = error?.code === 'email_exists' || /already/i.test(error?.message ?? '');
				return { error: exists ? 'Ya existe una cuenta con ese email.' : 'Supabase no pudo crear la cuenta.' };
			}
			return { id: data.user.id };
		},
		async setPassword(userId, password) {
			const { error } = await client.auth.admin.updateUserById(userId, { password });
			return error ? { error: 'Supabase no pudo cambiar la contraseña.' } : {};
		},
		async deleteUser(userId) {
			await client.auth.admin.deleteUser(userId);
		}
	};
}

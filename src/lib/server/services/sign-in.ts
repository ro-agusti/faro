import { claimAccess } from './access';

/**
 * Shared last step of every sign-in (Google callback and email + password).
 * Returns where to send the user. If the email isn't allowed, the session is
 * closed right away, so blocking happens on the server, not just in the UI.
 */
export async function finishSignIn(locals: App.Locals): Promise<string> {
	const { data, error } = await locals.supabase.auth.getUser();
	const user = error ? null : data.user;
	if (!user?.email) return '/login?error=auth';

	const result = await claimAccess(locals.db, {
		id: user.id,
		email: user.email,
		fullName: user.user_metadata?.full_name ?? null
	});
	if (!result.ok) {
		await locals.supabase.auth.signOut();
		return '/login?error=not_allowed';
	}
	return result.profile.mustChangePassword ? '/change-password' : '/';
}

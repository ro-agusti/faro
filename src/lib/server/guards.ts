import { error, redirect } from '@sveltejs/kit';
import type { Profile, Role } from '$lib/server/db/schema';

/** Signed in, with a profile, and password already changed. Used by every protected layout. */
export async function requireProfile(locals: App.Locals): Promise<Profile> {
	const { profile } = await locals.getViewer();
	if (!profile) redirect(303, '/login');
	if (profile.mustChangePassword) redirect(303, '/change-password');
	return profile;
}

export async function requireRole(locals: App.Locals, roles: readonly Role[]): Promise<Profile> {
	const profile = await requireProfile(locals);
	if (!roles.includes(profile.role)) error(403, 'No tenés acceso a esta sección');
	return profile;
}

export const STAFF_ROLES = ['instructor', 'admin'] as const satisfies readonly Role[];

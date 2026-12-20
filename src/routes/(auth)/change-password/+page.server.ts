import { fail, redirect } from '@sveltejs/kit';
import { authMessage } from '$lib/auth/messages';
import { clearMustChangePassword } from '$lib/server/services/access';
import type { Actions, PageServerLoad } from './$types';

const MIN_LENGTH = 8;

export const load: PageServerLoad = async ({ locals }) => {
	const { profile } = await locals.getViewer();
	if (!profile) redirect(303, '/login');
	// Forced after a temporary password; otherwise it's a voluntary change and can be cancelled
	return { forced: profile.mustChangePassword, back: profile.role === 'student' ? '/' : '/instructor' };
};

export const actions: Actions = {
	default: async ({ locals, request }) => {
		const { profile } = await locals.getViewer();
		if (!profile) redirect(303, '/login');

		const form = await request.formData();
		const password = String(form.get('password') ?? '');
		if (password.length < MIN_LENGTH) return fail(400, { error: authMessage('password_short') });
		if (password !== form.get('confirm')) return fail(400, { error: authMessage('password_mismatch') });

		const { error } = await locals.supabase.auth.updateUser({ password });
		if (error) return fail(400, { error: authMessage(error.code === 'same_password' || error.code === 'weak_password' ? error.code : 'auth') });

		await clearMustChangePassword(locals.db, profile.id);
		redirect(303, profile.role === 'student' ? '/' : '/instructor');
	}
};

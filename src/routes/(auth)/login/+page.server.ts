import { fail, redirect } from '@sveltejs/kit';
import { authMessage } from '$lib/auth/messages';
import { googleLoginEnabled } from '$lib/server/features';
import { finishSignIn } from '$lib/server/services/sign-in';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, url }) => {
	const { profile } = await locals.getViewer();
	if (profile) redirect(303, '/');
	return { error: authMessage(url.searchParams.get('error')), google: googleLoginEnabled() };
};

export const actions: Actions = {
	google: async ({ locals, url }) => {
		if (!googleLoginEnabled()) return fail(400, { error: authMessage('auth') });
		const { data, error } = await locals.supabase.auth.signInWithOAuth({
			provider: 'google',
			options: { redirectTo: `${url.origin}/auth/callback` }
		});
		if (error || !data.url) return fail(500, { error: authMessage('auth') });
		redirect(303, data.url);
	},

	password: async ({ locals, request }) => {
		const form = await request.formData();
		const email = String(form.get('email') ?? '').trim();
		const password = String(form.get('password') ?? '');

		const { error } = await locals.supabase.auth.signInWithPassword({ email, password });
		if (error) return fail(400, { error: authMessage('invalid_credentials'), email });
		redirect(303, await finishSignIn(locals));
	}
};

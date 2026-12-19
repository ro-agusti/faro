import { redirect } from '@sveltejs/kit';
import { finishSignIn } from '$lib/server/services/sign-in';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ url, locals }) => {
	const code = url.searchParams.get('code');
	if (!code) redirect(303, '/login?error=auth');

	const { error } = await locals.supabase.auth.exchangeCodeForSession(code);
	if (error) redirect(303, '/login?error=auth');

	redirect(303, await finishSignIn(locals));
};

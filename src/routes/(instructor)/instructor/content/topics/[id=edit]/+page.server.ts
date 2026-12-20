import { error, fail, redirect } from '@sveltejs/kit';
import { requireStaff } from '$lib/server/staff';
import { createTopic, getTopic, parseTopicForm, TopicError, updateTopic } from '$lib/server/services/topics';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, params }) => {
	await requireStaff(locals);
	if (params.id === 'new') return { topic: null };
	const topic = await getTopic(locals.db, params.id);
	if (!topic) error(404, 'No encontramos ese tema');
	return { topic };
};

export const actions: Actions = {
	default: async ({ locals, request, params }) => {
		await requireStaff(locals);
		const form = await request.formData();
		try {
			const input = parseTopicForm(form);
			if (params.id === 'new') {
				const t = await createTopic(locals.db, input);
				redirect(303, `/instructor/content/topics/${t.id}?saved=1`);
			}
			await updateTopic(locals.db, params.id, input);
		} catch (e) {
			if (e instanceof TopicError) return fail(400, { error: e.message, values: Object.fromEntries(form) as Record<string, string> });
			throw e;
		}
		return { saved: true };
	}
};

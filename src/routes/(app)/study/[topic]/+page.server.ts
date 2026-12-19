import { error } from '@sveltejs/kit';
import { requireProfile } from '$lib/server/guards';
import { getTopicBySlug } from '$lib/server/services/topics';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, params }) => {
	await requireProfile(locals);
	const topic = await getTopicBySlug(locals.db, params.topic);
	if (!topic) error(404, 'No encontramos ese tema');
	return { topic: { name: topic.name, subject: topic.subject, content: topic.content } };
};

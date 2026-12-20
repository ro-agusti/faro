import type { RequestEvent } from '@sveltejs/kit';
import type { QuestionFamily } from '$lib/engine';
import { requireProfile } from '$lib/server/guards';
import { ENGINE_TOPIC_SLUG } from '$lib/server/services/quiz-pool';
import { getTopicBySlug } from '$lib/server/services/topics';

/** Shared load of the engine explorers: the topic (ficha and subject to practice), if it exists. */
export async function loadExplorer(event: Pick<RequestEvent, 'locals'>, family: QuestionFamily) {
	await requireProfile(event.locals);
	const topic = await getTopicBySlug(event.locals.db, ENGINE_TOPIC_SLUG[family]);
	return { topic: topic ? { slug: topic.slug, name: topic.name, subject: topic.subject, hasContent: !!topic.content?.trim() } : null };
}

import { redirect } from '@sveltejs/kit';
import { loadAttemptOr404 } from '$lib/server/attempt-page';
import { shownItem, summarize } from '$lib/server/services/attempt-view';
import { topicLinks } from '$lib/server/services/topics';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async (event) => {
	const view = await loadAttemptOr404(event);
	if (view.attempt.mode !== 'exam') redirect(303, `/practice/${view.attempt.id}`);
	if (!view.attempt.finishedAt) redirect(303, `/exam/${view.attempt.id}`);
	return {
		attempt: summarize(view),
		items: view.answers.map((row) => ({ ...shownItem(view, row), topicId: row.item.topicId })),
		topics: await topicLinks(event.locals.db, view.answers.map((r) => r.item.topicId))
	};
};

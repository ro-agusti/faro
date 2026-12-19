import { requireProfile } from '$lib/server/guards';
import { startPracticeAction } from '$lib/server/attempt-page';
import { REVIEW_SIZE } from '$lib/server/services/attempts';
import { dueCount } from '$lib/server/services/review';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	const profile = await requireProfile(locals);
	return { due: await dueCount(locals.db, profile.id, new Date()), batch: REVIEW_SIZE };
};

export const actions: Actions = {
	start: (event) => startPracticeAction(event, 'review')
};

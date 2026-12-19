import { requireProfile } from '$lib/server/guards';
import { startPracticeAction } from '$lib/server/attempt-page';
import { practiceSubjects } from '$lib/server/services/quiz-pool';
import { listAttempts } from '$lib/server/services/attempts';
import { mistakeItemKeys } from '$lib/server/services/review';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	const profile = await requireProfile(locals);
	const [subjects, mistakes, recent] = await Promise.all([
		practiceSubjects(locals.db, profile.targetCategory),
		mistakeItemKeys(locals.db, profile.id, 100),
		listAttempts(locals.db, profile.id, { limit: 5 })
	]);
	return { subjects, mistakes: mistakes.length, recent: recent.filter((a) => a.mode !== 'exam') };
};

export const actions: Actions = {
	quick: (event) => startPracticeAction(event, 'quick'),
	subject: (event) => startPracticeAction(event, 'subject'),
	mistakes: (event) => startPracticeAction(event, 'mistakes')
};

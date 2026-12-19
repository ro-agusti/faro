import { requireProfile } from '$lib/server/guards';
import { listAttempts, passed } from '$lib/server/services/attempts';
import { dueCount } from '$lib/server/services/review';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	const profile = await requireProfile(locals);
	const [due, lastExams] = await Promise.all([
		dueCount(locals.db, profile.id, new Date()),
		listAttempts(locals.db, profile.id, { mode: 'exam', limit: 1 })
	]);
	const last = lastExams[0];
	return { due, lastExam: last ? { score: last.score ?? 0, passed: passed(last) } : null };
};

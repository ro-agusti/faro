import { requireProfile } from '$lib/server/guards';
import { studentProgress } from '$lib/server/services/progress';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	const profile = await requireProfile(locals);
	return studentProgress(locals.db, profile);
};

import { requireStaff } from '$lib/server/staff';
import { listTopicsWithCounts } from '$lib/server/services/topics';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	await requireStaff(locals);
	return { topics: await listTopicsWithCounts(locals.db) };
};

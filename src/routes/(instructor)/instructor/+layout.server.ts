import { requireRole, STAFF_ROLES } from '$lib/server/guards';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = async ({ locals }) => ({
	profile: await requireRole(locals, STAFF_ROLES)
});

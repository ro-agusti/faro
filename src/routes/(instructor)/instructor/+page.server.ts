import { googleLoginEnabled } from '$lib/server/features';
import { requireStaff } from '$lib/server/staff';
import { listPendingEmails } from '$lib/server/services/accounts';
import { listGroups } from '$lib/server/services/groups';
import { studentStats, STATS_WINDOW_DAYS, weakTopics } from '$lib/server/services/stats';
import type { PageServerLoad } from './$types';

const INACTIVE_DAYS = 7;

export const load: PageServerLoad = async ({ locals }) => {
	await requireStaff(locals);
	const now = new Date();
	const google = googleLoginEnabled();
	const [groups, weak, students, pending] = await Promise.all([
		listGroups(locals.db),
		weakTopics(locals.db, { now }),
		studentStats(locals.db, { now }),
		google ? listPendingEmails(locals.db) : []
	]);
	const cutoff = now.getTime() - INACTIVE_DAYS * 86_400_000;
	return {
		google,
		groups,
		weak,
		windowDays: STATS_WINDOW_DAYS,
		inactiveDays: INACTIVE_DAYS,
		totals: {
			students: students.length,
			pending: pending.length,
			neverSignedIn: students.filter((s) => s.mustChangePassword).length,
			inactive: students.filter((s) => !s.lastActivity || s.lastActivity.getTime() < cutoff).length
		}
	};
};

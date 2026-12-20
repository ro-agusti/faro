import { error, fail, redirect } from '@sveltejs/kit';
import { requireStaff } from '$lib/server/staff';
import { deleteGroup, getGroup, GroupError, listStaff, parseGroupForm, updateGroup } from '$lib/server/services/groups';
import { studentStats, STATS_WINDOW_DAYS, weakTopics } from '$lib/server/services/stats';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, params }) => {
	await requireStaff(locals);
	const group = await getGroup(locals.db, params.id);
	if (!group) error(404, 'No encontramos ese grupo');
	const [students, weak, staff] = await Promise.all([
		studentStats(locals.db, { groupId: group.id }),
		weakTopics(locals.db, { groupId: group.id }),
		listStaff(locals.db)
	]);
	return { group, students, weak, staff, windowDays: STATS_WINDOW_DAYS };
};

export const actions: Actions = {
	save: async ({ locals, request, params }) => {
		await requireStaff(locals);
		try {
			await updateGroup(locals.db, params.id, parseGroupForm(await request.formData()));
		} catch (e) {
			if (e instanceof GroupError) return fail(400, { error: e.message });
			throw e;
		}
		return { saved: true };
	},
	delete: async ({ locals, params }) => {
		await requireStaff(locals);
		await deleteGroup(locals.db, params.id);
		redirect(303, '/instructor/groups');
	}
};

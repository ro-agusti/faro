import { fail, redirect } from '@sveltejs/kit';
import { requireStaff } from '$lib/server/staff';
import { createGroup, GroupError, listGroups, listStaff, parseGroupForm } from '$lib/server/services/groups';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	await requireStaff(locals);
	const [groups, staff] = await Promise.all([listGroups(locals.db), listStaff(locals.db)]);
	return { groups, staff };
};

export const actions: Actions = {
	create: async ({ locals, request }) => {
		await requireStaff(locals);
		try {
			const g = await createGroup(locals.db, parseGroupForm(await request.formData()));
			redirect(303, `/instructor/groups/${g.id}`);
		} catch (e) {
			if (e instanceof GroupError) return fail(400, { error: e.message });
			throw e;
		}
	}
};

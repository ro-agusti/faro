import { fail } from '@sveltejs/kit';
import type { Role } from '$lib/server/db/schema';
import { formText, requireStaff } from '$lib/server/staff';
import {
	AccountError,
	allowEmails,
	createPasswordAccounts,
	MAX_ACCOUNTS_PER_BATCH,
	parseAccountList,
	listPendingEmails,
	parseEmailList,
	removeAllowedEmail,
	resetTemporaryPassword,
	setProfileGroup,
	setProfileRole
} from '$lib/server/services/accounts';
import { listGroups, listStaff } from '$lib/server/services/groups';
import { isUuid } from '$lib/uuid';
import { studentStats } from '$lib/server/services/stats';
import { googleLoginEnabled } from '$lib/server/features';
import { supabaseAuthAdmin } from '$lib/server/supabase-admin';
import type { Actions, PageServerLoad } from './$types';

const ROLES: Role[] = ['student', 'instructor', 'admin'];
const roleOf = (form: FormData): Role => {
	const r = String(form.get('role') ?? 'student');
	return (ROLES as string[]).includes(r) ? (r as Role) : 'student';
};

export const load: PageServerLoad = async ({ locals, url }) => {
	const profile = await requireStaff(locals);
	const raw = url.searchParams.get('group');
	const group = raw === 'none' || isUuid(raw) ? raw : null;
	const google = googleLoginEnabled();
	const [students, pending, groups, staff] = await Promise.all([
		studentStats(locals.db, { groupId: isUuid(group) ? group : null }),
		google ? listPendingEmails(locals.db) : [],
		listGroups(locals.db),
		listStaff(locals.db)
	]);
	return {
		google,
		maxBatch: MAX_ACCOUNTS_PER_BATCH,
		isAdmin: profile.role === 'admin',
		me: profile.id,
		group,
		students: group === 'none' ? students.filter((s) => !s.groupId) : students,
		pending,
		groups: groups.map((g) => ({ value: g.id, label: g.name })),
		staff
	};
};

/** Runs an account change and turns AccountError into a form error. */
async function attempt<T>(fn: () => Promise<T>) {
	try {
		return { ok: true as const, value: await fn() };
	} catch (e) {
		if (e instanceof AccountError) return { ok: false as const, error: fail(400, { error: e.message }) };
		throw e;
	}
}

export const actions: Actions = {
	allow: async ({ locals, request }) => {
		const actor = await requireStaff(locals);
		if (!googleLoginEnabled()) return fail(400, { error: 'El ingreso con Google está apagado.' });
		const form = await request.formData();
		const { emails, invalid } = parseEmailList(String(form.get('emails') ?? ''));
		if (emails.length === 0) return fail(400, { error: 'Pegá al menos un email válido.' });
		const r = await attempt(() => allowEmails(locals.db, actor, { emails, role: roleOf(form), groupId: formText(form, 'groupId') }));
		if (!r.ok) return r.error;
		return { allowed: { ...r.value, invalid } };
	},

	create: async ({ locals, request }) => {
		const actor = await requireStaff(locals);
		const form = await request.formData();
		const { rows, invalid } = parseAccountList(String(form.get('accounts') ?? ''));
		if (rows.length === 0) return fail(400, { error: 'Pegá al menos un email válido.', invalid });
		const r = await attempt(() =>
			createPasswordAccounts(locals.db, supabaseAuthAdmin(), actor, { rows, role: roleOf(form), groupId: formText(form, 'groupId') })
		);
		if (!r.ok) return r.error;
		return { passwords: { accounts: r.value.created, reset: false }, failed: r.value.failed, invalid };
	},

	reset: async ({ locals, request }) => {
		await requireStaff(locals);
		const form = await request.formData();
		const id = String(form.get('profileId') ?? '');
		const r = await attempt(() => resetTemporaryPassword(locals.db, supabaseAuthAdmin(), id));
		if (!r.ok) return r.error;
		return { passwords: { accounts: [{ email: String(form.get('email') ?? ''), fullName: formText(form, 'fullName'), password: r.value }], reset: true } };
	},

	group: async ({ locals, request }) => {
		await requireStaff(locals);
		const form = await request.formData();
		await setProfileGroup(locals.db, String(form.get('profileId') ?? ''), formText(form, 'groupId'));
		return { saved: true };
	},

	role: async ({ locals, request }) => {
		const actor = await requireStaff(locals);
		const form = await request.formData();
		const r = await attempt(() => setProfileRole(locals.db, actor, String(form.get('profileId') ?? ''), roleOf(form)));
		if (!r.ok) return r.error;
		return { saved: true };
	},

	unallow: async ({ locals, request }) => {
		await requireStaff(locals);
		await removeAllowedEmail(locals.db, String((await request.formData()).get('email') ?? ''));
		return { saved: true };
	}
};

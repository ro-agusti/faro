import { eq } from 'drizzle-orm';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { Db } from '$lib/server/db';
import { allowedEmails, groups, profiles, type Profile } from '$lib/server/db/schema';
import { createTestDb, createTestProfile } from '$lib/server/db/test-db';
import type { AuthAdmin } from '$lib/server/auth-admin';
import {
	AccountError,
	allowEmails,
	createPasswordAccount,
	createPasswordAccounts,
	ensureAdminAccount,
	MAX_ACCOUNTS_PER_BATCH,
	parseAccountList,
	generateTemporaryPassword,
	listPendingEmails,
	parseEmailList,
	removeAllowedEmail,
	resetTemporaryPassword,
	setProfileGroup,
	setProfileRole
} from './accounts';
import { claimAccess } from './access';
import { authUsers } from '$lib/server/db/schema';

/** In-memory stand-in for Supabase's admin API. */
function fakeAuth(db: Db, opts: { failCreate?: string } = {}) {
	const users = new Map<string, { email: string; password: string }>();
	const admin: AuthAdmin = {
		async createUser({ email, password }) {
			if (opts.failCreate) return { error: opts.failCreate };
			const id = crypto.randomUUID();
			await db.insert(authUsers).values({ id }); // Supabase would create auth.users
			users.set(id, { email, password });
			return { id };
		},
		async setPassword(id, password) {
			const u = users.get(id);
			if (!u) return { error: 'no user' };
			u.password = password;
			return {};
		},
		async deleteUser(id) {
			users.delete(id);
		}
	};
	return { admin, users };
}

let db: Db;
let close: () => Promise<void>;
let admin: Profile;
let instructor: Profile;

beforeEach(async () => {
	({ db, close } = await createTestDb());
	admin = await createTestProfile(db, 'admin');
	instructor = await createTestProfile(db, 'instructor');
});
afterEach(() => close());

describe('parseEmailList', () => {
	it('splits by lines, commas, semicolons and spaces; lowercases and dedupes', () => {
		expect(parseEmailList('Ana@Mail.com, beto@mail.com\n\nana@mail.com; caro@mail.com  no-es-email')).toEqual({
			emails: ['ana@mail.com', 'beto@mail.com', 'caro@mail.com'],
			invalid: ['no-es-email']
		});
	});
});

describe('generateTemporaryPassword', () => {
	it('12 readable characters, different every time', () => {
		const a = generateTemporaryPassword();
		expect(a).toMatch(/^[a-km-zA-HJ-NP-Z2-9]{12}$/);
		expect(generateTemporaryPassword()).not.toBe(a);
	});
});

describe('allowEmails', () => {
	it('adds, updates pending ones and skips emails that already have an account', async () => {
		const [g] = await db.insert(groups).values({ name: 'Sábados' }).returning();
		const first = await allowEmails(db, instructor, { emails: ['a@x.com', 'b@x.com'], role: 'student', groupId: null });
		expect(first).toEqual({ added: ['a@x.com', 'b@x.com'], updated: [], existing: [] });
		const second = await allowEmails(db, instructor, { emails: ['a@x.com', instructor.email], role: 'student', groupId: g.id });
		expect(second).toEqual({ added: [], updated: ['a@x.com'], existing: [instructor.email] });
		const pending = await listPendingEmails(db);
		expect(pending.find((p) => p.email === 'a@x.com')?.groupId).toBe(g.id);
	});

	it('the allowed email can then sign in with Google and gets its group', async () => {
		const [g] = await db.insert(groups).values({ name: 'Sábados' }).returning();
		await allowEmails(db, instructor, { emails: ['nuevo@x.com'], role: 'student', groupId: g.id });
		const id = crypto.randomUUID();
		await db.insert(authUsers).values({ id });
		const r = await claimAccess(db, { id, email: 'Nuevo@x.com' });
		expect(r.ok && r.profile).toMatchObject({ role: 'student', groupId: g.id });
		expect(await listPendingEmails(db)).toEqual([]);
	});

	it('only an admin can allow staff roles', async () => {
		await expect(allowEmails(db, instructor, { emails: ['i@x.com'], role: 'instructor', groupId: null })).rejects.toThrow(AccountError);
		await expect(allowEmails(db, admin, { emails: ['i@x.com'], role: 'instructor', groupId: null })).resolves.toMatchObject({ added: ['i@x.com'] });
	});

	it('removes a pending email', async () => {
		await allowEmails(db, instructor, { emails: ['a@x.com'], role: 'student', groupId: null });
		await removeAllowedEmail(db, 'A@x.com');
		expect(await listPendingEmails(db)).toEqual([]);
	});
});

describe('createPasswordAccount', () => {
	it('creates the auth user and a profile that must change the password', async () => {
		const { admin: auth, users } = fakeAuth(db);
		await allowEmails(db, instructor, { emails: ['sin-google@x.com'], role: 'student', groupId: null });
		const { profile, password } = await createPasswordAccount(db, auth, instructor, {
			email: ' Sin-Google@x.com ',
			fullName: 'Juan Pérez',
			role: 'student',
			groupId: null
		});
		expect(profile).toMatchObject({ email: 'sin-google@x.com', fullName: 'Juan Pérez', role: 'student', mustChangePassword: true });
		expect(users.get(profile.id)?.password).toBe(password);
		expect(await listPendingEmails(db)).toEqual([]); // no longer pending
	});

	it('refuses an email that already has an account, or a bad one', async () => {
		const { admin: auth } = fakeAuth(db);
		await expect(createPasswordAccount(db, auth, admin, { email: instructor.email, fullName: null, role: 'student', groupId: null })).rejects.toThrow('Ya existe');
		await expect(createPasswordAccount(db, auth, admin, { email: 'nope', fullName: null, role: 'student', groupId: null })).rejects.toThrow('no es válido');
	});

	it('passes on Supabase errors', async () => {
		const { admin: auth } = fakeAuth(db, { failCreate: 'Ya existe una cuenta con ese email.' });
		await expect(createPasswordAccount(db, auth, admin, { email: 'g@x.com', fullName: null, role: 'student', groupId: null })).rejects.toThrow('Ya existe');
	});

	it('deletes the auth user if the profile cannot be created', async () => {
		const { admin: auth, users } = fakeAuth(db);
		await expect(
			createPasswordAccount(db, auth, admin, { email: 'h@x.com', fullName: null, role: 'student', groupId: crypto.randomUUID() }) // bad group FK
		).rejects.toThrow();
		expect(users.size).toBe(0);
	});
});

describe('resetTemporaryPassword / group / role', () => {
	it('sets a new password and forces the change', async () => {
		const { admin: auth, users } = fakeAuth(db);
		const { profile } = await createPasswordAccount(db, auth, admin, { email: 'r@x.com', fullName: null, role: 'student', groupId: null });
		await db.update(profiles).set({ mustChangePassword: false }).where(eq(profiles.id, profile.id));
		const password = await resetTemporaryPassword(db, auth, profile.id);
		expect(users.get(profile.id)?.password).toBe(password);
		expect((await db.query.profiles.findFirst({ where: eq(profiles.id, profile.id) }))?.mustChangePassword).toBe(true);
	});

	it('changes the group', async () => {
		const student = await createTestProfile(db, 'student');
		const [g] = await db.insert(groups).values({ name: 'G' }).returning();
		await setProfileGroup(db, student.id, g.id);
		expect((await db.query.profiles.findFirst({ where: eq(profiles.id, student.id) }))?.groupId).toBe(g.id);
	});

	it('roles: only admins, and not their own admin role', async () => {
		const student = await createTestProfile(db, 'student');
		await expect(setProfileRole(db, instructor, student.id, 'instructor')).rejects.toThrow('Solo un admin');
		await expect(setProfileRole(db, admin, admin.id, 'student')).rejects.toThrow('a vos mismo');
		await setProfileRole(db, admin, student.id, 'instructor');
		expect((await db.query.profiles.findFirst({ where: eq(profiles.id, student.id) }))?.role).toBe('instructor');
	});
});

describe('allowed_emails table', () => {
	it('stores emails lowercased', async () => {
		await allowEmails(db, admin, { emails: parseEmailList('MAYUS@X.COM').emails, role: 'student', groupId: null });
		expect((await db.select().from(allowedEmails))[0].email).toBe('mayus@x.com');
	});
});

describe('parseAccountList', () => {
	it('reads an email per line with an optional name, from text or a spreadsheet', () => {
		const text = 'juan@x.com, Juan Pérez\nPérez, Ana\tANA@x.com\n\nbeto@x.com\nsin email acá\njuan@x.com';
		expect(parseAccountList(text)).toEqual({
			rows: [
				{ email: 'juan@x.com', fullName: 'Juan Pérez' },
				{ email: 'ana@x.com', fullName: 'Pérez, Ana' },
				{ email: 'beto@x.com', fullName: null }
			],
			invalid: ['sin email acá']
		});
	});

	it('several emails on one line are several accounts without name', () => {
		expect(parseAccountList('a@x.com, b@x.com; c@x.com').rows).toEqual([
			{ email: 'a@x.com', fullName: null },
			{ email: 'b@x.com', fullName: null },
			{ email: 'c@x.com', fullName: null }
		]);
	});
});

describe('createPasswordAccounts', () => {
	it('creates every account, reports the ones that fail and keeps going', async () => {
		const { admin: auth, users } = fakeAuth(db);
		await createPasswordAccount(db, auth, instructor, { email: 'ya@x.com', fullName: null, role: 'student', groupId: null });
		const [g] = await db.insert(groups).values({ name: 'Timonel marzo' }).returning();

		const r = await createPasswordAccounts(db, auth, instructor, {
			rows: [
				{ email: 'a@x.com', fullName: 'Ana' },
				{ email: 'ya@x.com', fullName: null },
				{ email: 'b@x.com', fullName: null }
			],
			role: 'student',
			groupId: g.id
		});
		expect(r.created.map((c) => [c.email, c.fullName])).toEqual([
			['a@x.com', 'Ana'],
			['b@x.com', null]
		]);
		expect(r.failed).toEqual([{ email: 'ya@x.com', error: 'Ya existe una cuenta con ese email.' }]);
		for (const c of r.created) expect([...users.values()].find((u) => u.email === c.email)?.password).toBe(c.password);
		const made = await db.select().from(profiles).where(eq(profiles.groupId, g.id));
		expect(made.map((p) => [p.email, p.mustChangePassword]).sort()).toEqual([
			['a@x.com', true],
			['b@x.com', true]
		]);
	});

	it('an unexpected error in one account does not lose the passwords of the others', async () => {
		const { admin: auth } = fakeAuth(db);
		const r = await createPasswordAccounts(db, auth, instructor, {
			rows: [
				{ email: 'a@x.com', fullName: null },
				{ email: 'b@x.com', fullName: null }
			],
			role: 'student',
			groupId: crypto.randomUUID() // bad group FK: every profile insert fails
		});
		expect(r.created).toEqual([]);
		expect(r.failed.map((f) => f.error)).toEqual(['No se pudo crear (error inesperado).', 'No se pudo crear (error inesperado).']);
	});

	it('checks the role and the batch size', async () => {
		const { admin: auth } = fakeAuth(db);
		await expect(createPasswordAccounts(db, auth, instructor, { rows: [], role: 'admin', groupId: null })).rejects.toThrow(AccountError);
		const rows = Array.from({ length: MAX_ACCOUNTS_PER_BATCH + 1 }, (_, i) => ({ email: `a${i}@x.com`, fullName: null }));
		await expect(createPasswordAccounts(db, auth, admin, { rows, role: 'student', groupId: null })).rejects.toThrow(/hasta/);
	});
});

describe('ensureAdminAccount', () => {
	it('creates the first admin, and on a second run resets the password and keeps admin', async () => {
		const { admin: auth, users } = fakeAuth(db);
		const first = await ensureAdminAccount(db, auth, ' Dueña@Escuela.com ');
		expect(first.created).toBe(true);
		const p = await db.query.profiles.findFirst({ where: eq(profiles.email, 'dueña@escuela.com') });
		expect(p).toMatchObject({ role: 'admin', mustChangePassword: true });

		await db.update(profiles).set({ role: 'student', mustChangePassword: false }).where(eq(profiles.id, p!.id));
		const again = await ensureAdminAccount(db, auth, 'dueña@escuela.com');
		expect(again.created).toBe(false);
		expect(again.password).not.toBe(first.password);
		expect(users.get(p!.id)?.password).toBe(again.password);
		expect(await db.query.profiles.findFirst({ where: eq(profiles.id, p!.id) })).toMatchObject({ role: 'admin', mustChangePassword: true });
	});
});

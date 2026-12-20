/**
 * Who can get in (CLAUDE.md, "Acceso"): accounts with a temporary password (the default), and
 * emails allowed to sign in with Google (when GOOGLE_LOGIN is on). Only admins hand out staff roles.
 */
import { and, asc, eq, isNull } from 'drizzle-orm';
import type { Db } from '$lib/server/db';
import { allowedEmails, profiles, type Profile, type Role } from '$lib/server/db/schema';
import type { AuthAdmin } from '$lib/server/auth-admin';
import { normalizeEmail } from './access';

export class AccountError extends Error {}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Emails pasted from a list (one per line, or separated by commas, semicolons or spaces). */
export function parseEmailList(text: string): { emails: string[]; invalid: string[] } {
	const tokens = text.split(/[\s,;]+/).map(normalizeEmail).filter(Boolean);
	const emails = [...new Set(tokens.filter((t) => EMAIL.test(t)))];
	const invalid = [...new Set(tokens.filter((t) => !EMAIL.test(t)))];
	return { emails, invalid };
}

export interface AccountRow {
	email: string;
	fullName: string | null;
}

/**
 * Accounts pasted from a list or a spreadsheet: one per line, the email and optionally the name
 * ("juan@x.com, Juan Pérez", "Pérez, Juan<TAB>juan@x.com"). A line with several emails and no name
 * gives one account per email. Lines without an email come back in `invalid`.
 */
export function parseAccountList(text: string): { rows: AccountRow[]; invalid: string[] } {
	const rows: AccountRow[] = [];
	const invalid: string[] = [];
	const seen = new Set<string>();
	for (const line of text.split(/\r?\n/)) {
		const tokens = line.split(/[\s,;]+/).filter(Boolean);
		if (tokens.length === 0) continue;
		const emails = tokens.filter((t) => EMAIL.test(normalizeEmail(t)));
		if (emails.length === 0) {
			invalid.push(line.trim());
			continue;
		}
		const name =
			emails.length === 1
				? line
						.replace(emails[0], ' ')
						.replace(/[\t;]+/g, ' ')
						.replace(/\s+/g, ' ')
						.replace(/^[\s,]+|[\s,]+$/g, '')
						.slice(0, 120) || null
				: null;
		for (const e of emails) {
			const email = normalizeEmail(e);
			if (seen.has(email)) continue;
			seen.add(email);
			rows.push({ email, fullName: name });
		}
	}
	return { rows, invalid };
}

/** Readable temporary password: no 0/O, 1/l/I. 12 characters ≈ 70 bits. */
export function generateTemporaryPassword(length = 12): string {
	const alphabet = 'abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';
	const bytes = crypto.getRandomValues(new Uint32Array(length));
	return Array.from(bytes, (b) => alphabet[b % alphabet.length]).join('');
}

/** Staff roles can only be given by an admin. */
export function assertCanGrant(actor: Pick<Profile, 'role'>, role: Role) {
	if (role !== 'student' && actor.role !== 'admin') throw new AccountError('Solo un admin puede dar el rol de instructor o admin.');
}

export interface AllowResult {
	added: string[];
	updated: string[];
	/** Already have an account: change their group or role from the list of students instead. */
	existing: string[];
}

/** Allows the emails to sign in with Google (with role and group). Pending entries get the new role and group. */
export async function allowEmails(
	db: Db,
	actor: Pick<Profile, 'role'>,
	input: { emails: string[]; role: Role; groupId: string | null }
): Promise<AllowResult> {
	assertCanGrant(actor, input.role);
	const result: AllowResult = { added: [], updated: [], existing: [] };
	if (input.emails.length === 0) return result;
	return db.transaction(async (tx) => {
		const [haveProfile, pending] = await Promise.all([
			tx.select({ email: profiles.email }).from(profiles),
			tx.select({ email: allowedEmails.email }).from(allowedEmails)
		]);
		const withProfile = new Set(haveProfile.map((p) => p.email));
		const listed = new Set(pending.map((p) => p.email));
		for (const email of input.emails) {
			if (withProfile.has(email)) {
				result.existing.push(email);
				continue;
			}
			await tx
				.insert(allowedEmails)
				.values({ email, role: input.role, groupId: input.groupId })
				.onConflictDoUpdate({ target: allowedEmails.email, set: { role: input.role, groupId: input.groupId, usedAt: null } });
			(listed.has(email) ? result.updated : result.added).push(email);
		}
		return result;
	});
}

export async function removeAllowedEmail(db: Db, email: string): Promise<void> {
	await db.delete(allowedEmails).where(and(eq(allowedEmails.email, normalizeEmail(email)), isNull(allowedEmails.usedAt)));
}

export function listPendingEmails(db: Db) {
	return db.select().from(allowedEmails).where(isNull(allowedEmails.usedAt)).orderBy(asc(allowedEmails.email));
}

/**
 * Creates a Supabase account with a temporary password and its profile (must change it on first sign-in).
 * Returns the password to hand to the student: it is not stored anywhere.
 */
export async function createPasswordAccount(
	db: Db,
	auth: AuthAdmin,
	actor: Pick<Profile, 'role'>,
	input: { email: string; fullName: string | null; role: Role; groupId: string | null }
): Promise<{ profile: Profile; password: string }> {
	assertCanGrant(actor, input.role);
	const email = normalizeEmail(input.email);
	if (!EMAIL.test(email)) throw new AccountError('El email no es válido.');
	const taken = await db.query.profiles.findFirst({ where: eq(profiles.email, email) });
	if (taken) throw new AccountError('Ya existe una cuenta con ese email.');

	const password = generateTemporaryPassword();
	const created = await auth.createUser({ email, password, fullName: input.fullName });
	if ('error' in created) throw new AccountError(created.error);
	try {
		const profile = await db.transaction(async (tx) => {
			const [p] = await tx
				.insert(profiles)
				.values({ id: created.id, email, fullName: input.fullName, role: input.role, groupId: input.groupId, mustChangePassword: true })
				.returning();
			await tx.delete(allowedEmails).where(eq(allowedEmails.email, email)); // no longer pending
			return p;
		});
		return { profile, password };
	} catch (e) {
		await auth.deleteUser(created.id); // don't leave an auth user without profile
		throw e;
	}
}

/** Cloudflare Workers limit outgoing requests per request (50 on the free plan): one per account plus the database. */
export const MAX_ACCOUNTS_PER_BATCH = 40;

export interface CreatedAccount {
	email: string;
	fullName: string | null;
	password: string;
}

export interface BatchResult {
	created: CreatedAccount[];
	failed: { email: string; error: string }[];
}

/**
 * Creates several accounts with a temporary password. One that fails doesn't stop the rest:
 * the passwords of those already created must reach the instructor (they are shown only once).
 */
export async function createPasswordAccounts(
	db: Db,
	auth: AuthAdmin,
	actor: Pick<Profile, 'role'>,
	input: { rows: AccountRow[]; role: Role; groupId: string | null }
): Promise<BatchResult> {
	assertCanGrant(actor, input.role);
	if (input.rows.length > MAX_ACCOUNTS_PER_BATCH) throw new AccountError(`Podés crear hasta ${MAX_ACCOUNTS_PER_BATCH} cuentas por vez.`);
	const result: BatchResult = { created: [], failed: [] };
	for (const row of input.rows) {
		try {
			const { profile, password } = await createPasswordAccount(db, auth, actor, { ...row, role: input.role, groupId: input.groupId });
			result.created.push({ email: profile.email, fullName: profile.fullName, password });
		} catch (e) {
			if (!(e instanceof AccountError)) console.error('createPasswordAccounts', row.email, e);
			result.failed.push({ email: row.email, error: e instanceof AccountError ? e.message : 'No se pudo crear (error inesperado).' });
		}
	}
	return result;
}

/**
 * First admin (scripts/create-admin.ts): creates the account, or if the email already has one,
 * makes it admin and gives it a new temporary password.
 */
export async function ensureAdminAccount(db: Db, auth: AuthAdmin, email: string): Promise<{ password: string; created: boolean }> {
	const existing = await db.query.profiles.findFirst({ where: eq(profiles.email, normalizeEmail(email)) });
	if (!existing) {
		const { password } = await createPasswordAccount(db, auth, { role: 'admin' }, { email, fullName: null, role: 'admin', groupId: null });
		return { password, created: true };
	}
	await db.update(profiles).set({ role: 'admin' }).where(eq(profiles.id, existing.id));
	return { password: await resetTemporaryPassword(db, auth, existing.id), created: false };
}

/** New temporary password; the student has to change it on next sign-in. */
export async function resetTemporaryPassword(db: Db, auth: AuthAdmin, profileId: string): Promise<string> {
	const password = generateTemporaryPassword();
	const { error } = await auth.setPassword(profileId, password);
	if (error) throw new AccountError(error);
	await db.update(profiles).set({ mustChangePassword: true }).where(eq(profiles.id, profileId));
	return password;
}

export async function setProfileGroup(db: Db, profileId: string, groupId: string | null): Promise<void> {
	await db.update(profiles).set({ groupId }).where(eq(profiles.id, profileId));
}

export async function setProfileRole(db: Db, actor: Profile, profileId: string, role: Role): Promise<void> {
	if (actor.role !== 'admin') throw new AccountError('Solo un admin puede cambiar roles.');
	if (profileId === actor.id && role !== 'admin') throw new AccountError('No podés sacarte el rol de admin a vos mismo.');
	await db.update(profiles).set({ role }).where(eq(profiles.id, profileId));
}

export async function setProfileName(db: Db, profileId: string, fullName: string | null): Promise<void> {
	await db.update(profiles).set({ fullName: fullName?.trim() || null }).where(eq(profiles.id, profileId));
}

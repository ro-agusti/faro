import { and, eq, isNull } from 'drizzle-orm';
import type { Db } from '$lib/server/db';
import { allowedEmails, profiles, type Profile } from '$lib/server/db/schema';

export const normalizeEmail = (email: string) => email.trim().toLowerCase();

export function getProfile(db: Db, userId: string): Promise<Profile | undefined> {
	return db.query.profiles.findFirst({ where: eq(profiles.id, userId) });
}

type ClaimResult = { ok: true; profile: Profile } | { ok: false };

/**
 * Called after every sign-in. A user gets in if they already have a profile
 * (created by the admin, or on a previous sign-in) or if their email is on the
 * allow-list, in which case the profile is created from the allow-list entry.
 */
export async function claimAccess(
	db: Db,
	user: { id: string; email: string; fullName?: string | null }
): Promise<ClaimResult> {
	const existing = await getProfile(db, user.id);
	if (existing) return { ok: true, profile: existing };

	const email = normalizeEmail(user.email);
	return db.transaction(async (tx) => {
		const [entry] = await tx
			.select()
			.from(allowedEmails)
			.where(and(eq(allowedEmails.email, email), isNull(allowedEmails.usedAt)))
			.for('update');
		if (!entry) return { ok: false } as const;

		const [profile] = await tx
			.insert(profiles)
			.values({
				id: user.id,
				email,
				fullName: user.fullName ?? null,
				role: entry.role,
				groupId: entry.groupId
			})
			.returning();
		await tx
			.update(allowedEmails)
			.set({ usedAt: new Date() })
			.where(eq(allowedEmails.email, email));
		return { ok: true, profile } as const;
	});
}

export function clearMustChangePassword(db: Db, userId: string) {
	return db.update(profiles).set({ mustChangePassword: false }).where(eq(profiles.id, userId));
}

import { asc, count, eq, sql } from 'drizzle-orm';
import type { Db } from '$lib/server/db';
import { groups, profiles } from '$lib/server/db/schema';

export type Group = typeof groups.$inferSelect;

export interface GroupInput {
	name: string;
	examDate: string | null; // YYYY-MM-DD
	instructorId: string | null;
}

export class GroupError extends Error {}

/** Form values → input, with Spanish errors. */
export function parseGroupForm(form: FormData): GroupInput {
	const name = String(form.get('name') ?? '').trim();
	const examDate = String(form.get('examDate') ?? '').trim() || null;
	const instructorId = String(form.get('instructorId') ?? '').trim() || null;
	if (!name) throw new GroupError('Poné un nombre al grupo.');
	if (name.length > 80) throw new GroupError('El nombre es demasiado largo.');
	if (examDate && !/^\d{4}-\d{2}-\d{2}$/.test(examDate)) throw new GroupError('La fecha de examen no es válida.');
	return { name, examDate, instructorId };
}

export async function listGroups(db: Db) {
	const [rows, counts] = await Promise.all([
		db.select().from(groups).orderBy(asc(groups.name)),
		db
			.select({ groupId: profiles.groupId, n: count() })
			.from(profiles)
			.where(eq(profiles.role, 'student'))
			.groupBy(profiles.groupId)
	]);
	const byGroup = new Map(counts.map((c) => [c.groupId, c.n]));
	return rows.map((g) => ({ ...g, students: byGroup.get(g.id) ?? 0 }));
}

export function getGroup(db: Db, id: string) {
	return db.query.groups.findFirst({ where: eq(groups.id, id) });
}

export async function createGroup(db: Db, input: GroupInput): Promise<Group> {
	const [g] = await db.insert(groups).values(input).returning();
	return g;
}

export async function updateGroup(db: Db, id: string, input: GroupInput): Promise<void> {
	await db.update(groups).set(input).where(eq(groups.id, id));
}

/** Students of the group stay, without group (profiles.group_id is set null). */
export async function deleteGroup(db: Db, id: string): Promise<void> {
	await db.delete(groups).where(eq(groups.id, id));
}

export function listStaff(db: Db) {
	return db
		.select({ id: profiles.id, email: profiles.email, fullName: profiles.fullName, role: profiles.role })
		.from(profiles)
		.where(sql`${profiles.role} in ('instructor', 'admin')`)
		.orderBy(asc(profiles.email));
}

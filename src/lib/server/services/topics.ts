import { eq, inArray } from 'drizzle-orm';
import type { Db } from '$lib/server/db';
import { topics } from '$lib/server/db/schema';

export function getTopicBySlug(db: Db, slug: string) {
	return db.query.topics.findFirst({ where: eq(topics.slug, slug) });
}

/** id → { slug, name } for links to the ficha. */
export async function topicLinks(db: Db, ids: (string | null)[]): Promise<Record<string, { slug: string; name: string }>> {
	const unique = [...new Set(ids.filter((id): id is string => id !== null))];
	if (unique.length === 0) return {};
	const rows = await db.select({ id: topics.id, slug: topics.slug, name: topics.name }).from(topics).where(inArray(topics.id, unique));
	return Object.fromEntries(rows.map((r) => [r.id, { slug: r.slug, name: r.name }]));
}

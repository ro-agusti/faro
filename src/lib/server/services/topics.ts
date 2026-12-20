import { asc, count, eq, inArray, isNull } from 'drizzle-orm';
import { CATEGORIES, type CategoryName } from '$lib/quiz/labels';
import type { Db } from '$lib/server/db';
import { questions, topics } from '$lib/server/db/schema';
import { slugify } from './question-csv';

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

// ---------------------------------------------------------------------------
// Instructor: fichas (topics)
// ---------------------------------------------------------------------------

export type Topic = typeof topics.$inferSelect;
export type TopicInput = Pick<Topic, 'name' | 'slug' | 'subject' | 'categories' | 'content' | 'sortOrder'>;

export class TopicError extends Error {}

/** Form → input. Slug defaults to the name ("Señales sonoras" → "senales-sonoras"); subject defaults to the name. */
export function parseTopicForm(form: FormData): TopicInput {
	const name = String(form.get('name') ?? '').trim();
	if (!name) throw new TopicError('Poné el nombre del tema.');
	const slug = slugify(String(form.get('slug') ?? '').trim() || name);
	if (!slug) throw new TopicError('El nombre tiene que tener letras o números.');
	const subject = String(form.get('subject') ?? '').trim() || name;
	const categories = form.getAll('categories').map(String).filter((c): c is CategoryName => (CATEGORIES as readonly string[]).includes(c));
	const sortOrder = Number(form.get('sortOrder') ?? 0);
	return {
		name,
		slug,
		subject,
		categories,
		content: String(form.get('content') ?? '').replace(/\r\n/g, '\n'),
		sortOrder: Number.isInteger(sortOrder) ? sortOrder : 0
	};
}

export async function listTopicsWithCounts(db: Db) {
	const [rows, counts] = await Promise.all([
		db.select().from(topics).orderBy(asc(topics.subject), asc(topics.sortOrder), asc(topics.name)),
		db
			.select({ topicId: questions.topicId, n: count() })
			.from(questions)
			.where(isNull(questions.archivedAt))
			.groupBy(questions.topicId)
	]);
	const byTopic = new Map(counts.map((c) => [c.topicId, c.n]));
	return rows.map(({ content, ...t }) => ({ ...t, hasContent: content.trim().length > 0, questions: byTopic.get(t.id) ?? 0 }));
}

export function getTopic(db: Db, id: string) {
	return db.query.topics.findFirst({ where: eq(topics.id, id) });
}

async function assertSlugFree(db: Db, slug: string, exceptId?: string) {
	const other = await getTopicBySlug(db, slug);
	if (other && other.id !== exceptId) throw new TopicError(`Ya hay un tema con la dirección "${slug}" (${other.name}).`);
}

export async function createTopic(db: Db, input: TopicInput): Promise<Topic> {
	await assertSlugFree(db, input.slug);
	const [t] = await db.insert(topics).values(input).returning();
	return t;
}

export async function updateTopic(db: Db, id: string, input: TopicInput): Promise<void> {
	await assertSlugFree(db, input.slug, id);
	await db.update(topics).set(input).where(eq(topics.id, id));
}

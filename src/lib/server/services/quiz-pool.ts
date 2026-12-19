/**
 * Loads what the quiz builder needs: active bank questions as items, engine families with their
 * topics, and items rebuilt from item keys (review and "repaso de errores").
 */
import { and, eq, inArray, isNull } from 'drizzle-orm';
import { questionForItemKey, QUESTION_FAMILIES, familyOfItemKey, type QuestionFamily, type Rng } from '$lib/engine/questions';
import { bankItemKey, itemFromGenerated, questionIdOfItemKey, shuffleOptions, type ItemType, type QuizItem } from '$lib/quiz/item';
import type { Db } from '$lib/server/db';
import { questions, topics, type Category } from '$lib/server/db/schema';
import type { EngineSource, PoolItem } from './quiz-builder';

/** Topic (by slug) each engine family belongs to. Families whose topic doesn't exist still work, without a topic. */
export const ENGINE_TOPIC_SLUG: Record<QuestionFamily, string> = {
	vessel: 'luces-y-marcas',
	vessel_view: 'luces-y-marcas',
	buoy: 'balizamiento',
	light: 'balizamiento',
	sound: 'senales-sonoras'
};

type QuestionRow = typeof questions.$inferSelect;
type TopicRow = typeof topics.$inferSelect;

const toNumber = (v: string | null) => (v === null ? null : Number(v));

export function itemFromQuestion(q: QuestionRow): QuizItem {
	return {
		itemKey: bankItemKey(q.id),
		questionId: q.id,
		topicId: q.topicId,
		type: q.type,
		prompt: q.prompt,
		visual: q.visual,
		imageUrl: q.imageUrl,
		options: q.options,
		correctIndex: q.correctIndex,
		answerValue: toNumber(q.answerValue),
		tolerance: toNumber(q.tolerance),
		unit: q.unit,
		explanation: q.explanation
	};
}

/** A topic counts for a category when it lists it, or lists none (imported topics start empty). */
const topicInCategory = (t: TopicRow, category: Category | null) =>
	category === null || t.categories.length === 0 || t.categories.includes(category);

export interface PoolFilter {
	category?: Category | null;
	types: ItemType[];
}

export async function loadBankPool(db: Db, filter: PoolFilter): Promise<PoolItem[]> {
	const rows = await db
		.select({ q: questions, t: topics })
		.from(questions)
		.innerJoin(topics, eq(topics.id, questions.topicId))
		.where(and(isNull(questions.archivedAt), inArray(questions.type, filter.types)));
	return rows
		.filter((r) => topicInCategory(r.t, filter.category ?? null))
		.map((r) => ({ item: itemFromQuestion(r.q), subject: r.t.subject }));
}

export async function loadEngineSources(db: Db, category: Category | null = null): Promise<EngineSource[]> {
	const slugs = [...new Set(Object.values(ENGINE_TOPIC_SLUG))];
	const found = await db.select().from(topics).where(inArray(topics.slug, slugs));
	const bySlug = new Map(found.map((t) => [t.slug, t]));
	return QUESTION_FAMILIES.flatMap((family) => {
		const topic = bySlug.get(ENGINE_TOPIC_SLUG[family]);
		if (topic && !topicInCategory(topic, category)) return [];
		return [{ family, topicId: topic?.id ?? null, subject: topic?.subject ?? null }];
	});
}

/** Items for the given keys, in the same order; keys that no longer exist (archived, invalid) are skipped. */
export async function itemsForKeys(db: Db, rng: Rng, keys: string[]): Promise<QuizItem[]> {
	const ids = keys.map(questionIdOfItemKey).filter((id): id is string => id !== null);
	const bank = ids.length
		? await db.select().from(questions).where(and(inArray(questions.id, ids), isNull(questions.archivedAt)))
		: [];
	const bankById = new Map(bank.map((q) => [q.id, q]));
	const engine = await loadEngineSources(db);
	const topicOf = (family: QuestionFamily) => engine.find((e) => e.family === family)?.topicId ?? null;

	return keys.flatMap((key): QuizItem[] => {
		const id = questionIdOfItemKey(key);
		if (id) {
			const q = bankById.get(id);
			return q ? [shuffleOptions(rng, itemFromQuestion(q))] : [];
		}
		const generated = questionForItemKey(rng, key);
		const family = familyOfItemKey(key);
		return generated && family ? [itemFromGenerated(generated, topicOf(family))] : [];
	});
}

/** Subjects a student can practice: those with active questions in the bank, plus the engine's. */
export async function practiceSubjects(db: Db, category: Category | null): Promise<string[]> {
	const [bank, engine] = await Promise.all([
		loadBankPool(db, { category, types: ['choice', 'numeric', 'paper'] }),
		loadEngineSources(db, category)
	]);
	const subjects = [...bank.map((p) => p.subject), ...engine.map((e) => e.subject)].filter((s): s is string => !!s);
	return [...new Set(subjects)].sort((a, b) => a.localeCompare(b, 'es'));
}

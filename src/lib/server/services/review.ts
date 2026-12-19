/**
 * Spaced repetition (ts-fsrs). One card per user and item_key: bank questions and engine items alike.
 * Correct answer → Good, wrong → Again. Paper items are never scheduled (nobody grades them here).
 */
import { and, asc, count, desc, eq, inArray, isNotNull, lte } from 'drizzle-orm';
import { createEmptyCard, fsrs, Rating, type Card } from 'ts-fsrs';
import type { Db } from '$lib/server/db';
import { attemptAnswers, attempts, reviewCards } from '$lib/server/db/schema';

type Tx = Parameters<Parameters<Db['transaction']>[0]>[0];
type Conn = Db | Tx;
type CardRow = typeof reviewCards.$inferSelect;

const scheduler = fsrs({ enable_fuzz: true });

/** Stored row → ts-fsrs card (elapsed_days is derived, ts-fsrs computes it from last_review). */
export function cardFromRow(row: CardRow | undefined, now: Date): Card {
	if (!row) return createEmptyCard(now);
	return {
		due: row.dueAt,
		stability: row.stability,
		difficulty: row.difficulty,
		elapsed_days: 0,
		scheduled_days: row.scheduledDays,
		learning_steps: row.learningSteps,
		reps: row.reps,
		lapses: row.lapses,
		state: row.state,
		last_review: row.lastReview ?? undefined
	};
}

export function rowFromCard(userId: string, itemKey: string, card: Card): CardRow {
	return {
		userId,
		itemKey,
		dueAt: card.due,
		stability: card.stability,
		difficulty: card.difficulty,
		scheduledDays: card.scheduled_days,
		learningSteps: card.learning_steps,
		reps: card.reps,
		lapses: card.lapses,
		state: card.state,
		lastReview: card.last_review ?? null
	};
}

/** The card after answering. Pure. */
export function nextCard(card: Card, correct: boolean, now: Date): Card {
	return scheduler.next(card, now, correct ? Rating.Good : Rating.Again).card;
}

export interface ReviewResult {
	itemKey: string;
	correct: boolean;
}

/** Updates (or creates) the cards of the answered items. Call inside the answer's transaction. */
export async function recordReviews(db: Conn, userId: string, results: ReviewResult[], now: Date): Promise<void> {
	if (results.length === 0) return;
	const keys = results.map((r) => r.itemKey);
	const rows = await db
		.select()
		.from(reviewCards)
		.where(and(eq(reviewCards.userId, userId), inArray(reviewCards.itemKey, keys)));
	const byKey = new Map(rows.map((r) => [r.itemKey, r]));

	const updated = results.map((r) => {
		const card = nextCard(cardFromRow(byKey.get(r.itemKey), now), r.correct, now);
		const row = rowFromCard(userId, r.itemKey, card);
		byKey.set(r.itemKey, row); // the same item twice in one batch builds on the first
		return row;
	});
	// last write per key wins
	const unique = [...new Map(updated.map((r) => [r.itemKey, r])).values()];
	for (const row of unique) {
		await db
			.insert(reviewCards)
			.values(row)
			.onConflictDoUpdate({ target: [reviewCards.userId, reviewCards.itemKey], set: row });
	}
}

/** Items due for review now, most overdue first. */
export async function dueItemKeys(db: Db, userId: string, now: Date, limit = 20): Promise<string[]> {
	const rows = await db
		.select({ itemKey: reviewCards.itemKey })
		.from(reviewCards)
		.where(and(eq(reviewCards.userId, userId), lte(reviewCards.dueAt, now)))
		.orderBy(asc(reviewCards.dueAt))
		.limit(limit);
	return rows.map((r) => r.itemKey);
}

export async function dueCount(db: Db, userId: string, now: Date): Promise<number> {
	const [row] = await db
		.select({ n: count() })
		.from(reviewCards)
		.where(and(eq(reviewCards.userId, userId), lte(reviewCards.dueAt, now)));
	return row?.n ?? 0;
}

/** Items whose most recent answer was wrong ("repaso de errores"), most recent first. */
export async function mistakeItemKeys(db: Db, userId: string, limit = 20): Promise<string[]> {
	const latest = await db
		.selectDistinctOn([attemptAnswers.itemKey], {
			itemKey: attemptAnswers.itemKey,
			isCorrect: attemptAnswers.isCorrect,
			answeredAt: attemptAnswers.answeredAt
		})
		.from(attemptAnswers)
		.innerJoin(attempts, eq(attempts.id, attemptAnswers.attemptId))
		.where(and(eq(attempts.userId, userId), isNotNull(attemptAnswers.isCorrect))) // answered and graded
		.orderBy(attemptAnswers.itemKey, desc(attemptAnswers.answeredAt));
	return latest
		.filter((r) => r.isCorrect === false)
		.sort((a, b) => (b.answeredAt?.getTime() ?? 0) - (a.answeredAt?.getTime() ?? 0))
		.slice(0, limit)
		.map((r) => r.itemKey);
}

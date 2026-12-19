import { eq } from 'drizzle-orm';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { seededRng } from '$lib/engine/questions';
import type { Db } from '$lib/server/db';
import { examConfigs, questions, reviewCards, topics, type Profile } from '$lib/server/db/schema';
import { createTestDb, createTestProfile } from '$lib/server/db/test-db';
import { answerItem, AttemptError, DEADLINE_GRACE_MS, finishAttempt, getAttempt, listAttempts, passed, startExam, startPractice } from './attempts';
import { cardFromRow, dueCount, dueItemKeys, mistakeItemKeys, nextCard } from './review';

let db: Db;
let close: () => Promise<void>;
let user: Profile;
const t0 = new Date('2026-12-01T12:00:00Z');
const later = (ms: number) => new Date(t0.getTime() + ms);
const DAY = 86_400_000;

beforeEach(async () => {
	({ db, close } = await createTestDb());
	user = await createTestProfile(db, 'student');
});
afterEach(() => close());

async function seedBank() {
	const [luces, rumbo, carta] = await db
		.insert(topics)
		.values([
			{ slug: 'luces-y-marcas', name: 'Luces y marcas', subject: 'Luces y marcas' },
			{ slug: 'rumbo', name: 'Rumbo', subject: 'Rumbo', categories: ['patron'] },
			{ slug: 'carta', name: 'Carta', subject: 'Carta' }
		])
		.returning();
	const choice = (topicId: string, n: number) =>
		Array.from({ length: n }, (_, i) => ({ topicId, prompt: `${topicId}-${i}`, options: ['Bien', 'Mal', 'Peor'], correctIndex: 0 }));
	await db.insert(questions).values([
		...choice(luces.id, 10),
		...choice(rumbo.id, 10),
		{ topicId: carta.id, type: 'numeric', prompt: '¿Cuánto?', answerValue: '12', tolerance: '0.5', unit: 'mn' },
		{ topicId: carta.id, type: 'paper', prompt: 'Trazá' },
		{ topicId: luces.id, prompt: 'archivada', options: ['a', 'b'], correctIndex: 0, archivedAt: t0 }
	]);
	return { luces, rumbo, carta };
}

/** Answers every question: correct when `correct(i)` says so. */
async function answerAll(attemptId: string, correct: (position: number) => boolean, now = t0) {
	const view = (await getAttempt(db, user.id, attemptId, now))!;
	for (const a of view.answers) {
		const item = a.item;
		const answer =
			item.type === 'choice'
				? { selectedIndex: correct(a.position) ? item.correctIndex! : (item.correctIndex! + 1) % item.options!.length }
				: item.type === 'numeric'
					? { enteredValue: correct(a.position) ? item.answerValue! : item.answerValue! + 10 }
					: {};
		await answerItem(db, user.id, attemptId, a.position, answer, now);
	}
}

describe('startExam', () => {
	it('uses the defaults (40 questions, 60 min, 70 %), no paper, no archived, only the category', async () => {
		await seedBank();
		const id = await startExam(db, user.id, 'timonel', t0, seededRng(1));
		const { attempt, answers } = (await getAttempt(db, user.id, id, t0))!;
		expect(attempt).toMatchObject({ mode: 'exam', category: 'timonel', passPercent: 70, finishedAt: null });
		expect(attempt.deadlineAt!.getTime() - t0.getTime()).toBe(60 * 60_000);
		expect(answers).toHaveLength(40); // 11 bank (no rumbo: it's patron only) + engine
		expect(answers.map((a) => a.position)).toEqual([...Array(40).keys()]);
		const prompts = answers.map((a) => a.item.prompt);
		expect(prompts.some((p) => p.startsWith('Trazá') || p === 'archivada')).toBe(false);
		expect(answers.some((a) => a.item.topicId !== null && a.questionId === null)).toBe(true); // engine items with topic
		expect(new Set(answers.map((a) => a.itemKey)).size).toBe(40);
	});

	it('reads exam_configs when there is one', async () => {
		await seedBank();
		await db.insert(examConfigs).values({ category: 'patron', questionCount: 5, timeLimitMin: 10, passPercent: 80, distribution: { Rumbo: 5 } });
		const id = await startExam(db, user.id, 'patron', t0, seededRng(2));
		const { attempt, answers } = (await getAttempt(db, user.id, id, t0))!;
		expect(attempt.passPercent).toBe(80);
		expect(answers.map((a) => a.item.prompt).every((p) => p.startsWith(answers[0].item.topicId!))).toBe(true);
	});
});

describe('exam flow', () => {
	it('answers can change until the end; score counts unanswered as wrong', async () => {
		await seedBank();
		await db.insert(examConfigs).values({ category: 'timonel', questionCount: 4, timeLimitMin: 10, passPercent: 50, distribution: {} });
		const id = await startExam(db, user.id, 'timonel', t0, seededRng(3));
		const { answers } = (await getAttempt(db, user.id, id, t0))!;
		const [a, b] = answers;
		const wrong = (i: { correctIndex: number | null; options: string[] | null; answerValue: number | null }) =>
			i.options ? { selectedIndex: (i.correctIndex! + 1) % i.options.length } : { enteredValue: i.answerValue! + 10 };
		const right = (i: { correctIndex: number | null; answerValue: number | null; options: string[] | null }) =>
			i.options ? { selectedIndex: i.correctIndex! } : { enteredValue: i.answerValue! };

		expect(await answerItem(db, user.id, id, a.position, wrong(a.item), t0)).toEqual({ isCorrect: false, finished: false });
		expect(await answerItem(db, user.id, id, a.position, right(a.item), t0)).toEqual({ isCorrect: true, finished: false });
		await answerItem(db, user.id, id, b.position, right(b.item), t0);
		await finishAttempt(db, user.id, id, later(60_000));

		const { attempt } = (await getAttempt(db, user.id, id))!;
		expect(attempt.score).toBe(50); // 2 of 4
		expect(passed(attempt)).toBe(true);
		await expect(answerItem(db, user.id, id, 2, right(answers[2].item), t0)).rejects.toMatchObject({ code: 'finished' });

		// spaced repetition: only the two answered questions
		const cards = await db.select().from(reviewCards);
		expect(cards.map((c) => c.itemKey).sort()).toEqual([a.itemKey, b.itemKey].sort());
	});

	it('the deadline (plus grace) finishes the exam and refuses answers', async () => {
		await seedBank();
		const id = await startExam(db, user.id, 'timonel', t0, seededRng(4));
		const after = later(60 * 60_000 + DEADLINE_GRACE_MS + 1);
		await expect(answerItem(db, user.id, id, 0, { selectedIndex: 0 }, after)).rejects.toMatchObject({ code: 'expired' });
		const { attempt } = (await getAttempt(db, user.id, id, after))!;
		expect(attempt.finishedAt).toEqual(after);
		expect(attempt.score).toBe(0);
	});

	it('within the grace period answers still count', async () => {
		await seedBank();
		const id = await startExam(db, user.id, 'timonel', t0, seededRng(5));
		const { answers } = (await getAttempt(db, user.id, id, t0))!;
		const item = answers[0].item;
		const answer = item.options ? { selectedIndex: item.correctIndex! } : { enteredValue: item.answerValue! };
		await expect(answerItem(db, user.id, id, 0, answer, later(60 * 60_000 + 1000))).resolves.toMatchObject({ isCorrect: true });
	});

	it('other users cannot see or answer the attempt', async () => {
		await seedBank();
		const id = await startExam(db, user.id, 'timonel', t0, seededRng(6));
		const other = await createTestProfile(db, 'student');
		expect(await getAttempt(db, other.id, id, t0)).toBeNull();
		await expect(answerItem(db, other.id, id, 0, { selectedIndex: 0 }, t0)).rejects.toBeInstanceOf(AttemptError);
	});

	it('rejects invalid answers', async () => {
		await seedBank();
		const id = await startExam(db, user.id, 'timonel', t0, seededRng(7));
		const { answers } = (await getAttempt(db, user.id, id, t0))!;
		const choice = answers.find((a) => a.item.type === 'choice')!;
		await expect(answerItem(db, user.id, id, choice.position, { selectedIndex: 9 }, t0)).rejects.toMatchObject({ code: 'invalid_answer' });
		await expect(answerItem(db, user.id, id, 99, { selectedIndex: 0 }, t0)).rejects.toMatchObject({ code: 'not_found' });
	});
});

describe('practice', () => {
	it('quick: 10 items, paper allowed, answers are final, finishes when all are answered', async () => {
		await seedBank();
		const id = await startPractice(db, user.id, { mode: 'quick' }, t0, seededRng(8));
		const { answers } = (await getAttempt(db, user.id, id, t0))!;
		expect(answers).toHaveLength(10);

		const first = answers[0];
		const item = first.item;
		const answer = item.type === 'choice' ? { selectedIndex: item.correctIndex! } : item.type === 'numeric' ? { enteredValue: item.answerValue! } : {};
		await answerItem(db, user.id, id, 0, answer, t0);
		await expect(answerItem(db, user.id, id, 0, answer, t0)).rejects.toMatchObject({ code: 'already_answered' });

		const rest = (await getAttempt(db, user.id, id, t0))!.answers.slice(1);
		let last;
		for (const a of rest) {
			const i = a.item;
			last = await answerItem(db, user.id, id, a.position, i.type === 'choice' ? { selectedIndex: i.correctIndex! } : i.type === 'numeric' ? { enteredValue: i.answerValue! } : {}, t0);
		}
		expect(last!.finished).toBe(true);
		const { attempt } = (await getAttempt(db, user.id, id))!;
		expect(attempt.score).toBe(100);
		expect(await listAttempts(db, user.id, { mode: 'quick' })).toHaveLength(1);
	});

	it('by subject: only that subject (bank + engine of its topic)', async () => {
		const { luces } = await seedBank();
		const id = await startPractice(db, user.id, { mode: 'subject', subject: 'Luces y marcas' }, t0, seededRng(9));
		const { answers } = (await getAttempt(db, user.id, id, t0))!;
		expect(answers).toHaveLength(10);
		expect(answers.every((a) => a.item.topicId === luces.id)).toBe(true);
		expect(answers.some((a) => a.questionId === null)).toBe(true);
	});

	it('by subject without questions: a clear error', async () => {
		await seedBank();
		await expect(startPractice(db, user.id, { mode: 'subject', subject: 'Meteorología' }, t0)).rejects.toMatchObject({ code: 'empty' });
	});

	it('mistakes: the items whose last answer was wrong', async () => {
		await seedBank();
		const id = await startPractice(db, user.id, { mode: 'quick' }, t0, seededRng(10));
		await answerAll(id, (p) => p % 2 === 1); // even positions wrong
		const { answers } = (await getAttempt(db, user.id, id))!;
		const wrongKeys = answers.filter((a) => a.isCorrect === false).map((a) => a.itemKey).sort();
		expect((await mistakeItemKeys(db, user.id)).sort()).toEqual(wrongKeys);

		const m = await startPractice(db, user.id, { mode: 'mistakes' }, later(1000), seededRng(11));
		const again = (await getAttempt(db, user.id, m, later(1000)))!.answers;
		expect(again.map((a) => a.itemKey).sort()).toEqual(wrongKeys);

		// answering them right clears them
		await answerAll(m, () => true, later(2000));
		expect(await mistakeItemKeys(db, user.id)).toEqual([]);
	});

	it('review: due cards come back, wrong ones sooner', async () => {
		await seedBank();
		const id = await startPractice(db, user.id, { mode: 'quick' }, t0, seededRng(12));
		await answerAll(id, (p) => p < 5);
		expect(await dueCount(db, user.id, t0)).toBe(0);

		// a wrong answer comes back first
		const soon = later(5 * 60_000); // Again → 1 min, Good → 10 min (default learning steps)
		const dueSoon = await dueItemKeys(db, user.id, soon);
		const { answers } = (await getAttempt(db, user.id, id))!;
		const graded = answers.filter((a) => a.isCorrect !== null);
		const wrong = graded.filter((a) => a.isCorrect === false).map((a) => a.itemKey);
		expect(dueSoon.sort()).toEqual(wrong.sort());
		expect(await dueCount(db, user.id, later(30 * DAY))).toBe(graded.length);

		const r = await startPractice(db, user.id, { mode: 'review' }, soon, seededRng(13));
		expect((await getAttempt(db, user.id, r, soon))!.answers.map((a) => a.itemKey).sort()).toEqual(wrong.sort());
	});

	it('review with nothing due: a clear error', async () => {
		await expect(startPractice(db, user.id, { mode: 'review' }, t0)).rejects.toMatchObject({ code: 'empty' });
	});
});

describe('FSRS mapping', () => {
	it('a new card answered right is scheduled days ahead; wrong, minutes ahead', () => {
		const good = nextCard(cardFromRow(undefined, t0), true, t0);
		const again = nextCard(cardFromRow(undefined, t0), false, t0);
		expect(good.due.getTime()).toBeGreaterThan(again.due.getTime());
		expect(again.due.getTime() - t0.getTime()).toBeLessThan(DAY);
	});

	it('round-trips through the stored row', async () => {
		await seedBank();
		const id = await startPractice(db, user.id, { mode: 'quick' }, t0, seededRng(14));
		await answerAll(id, () => true);
		const [row] = await db.select().from(reviewCards).where(eq(reviewCards.userId, user.id)).limit(1);
		const card = cardFromRow(row, t0);
		expect(card.reps).toBe(1);
		expect(nextCard(card, true, later(10 * DAY)).reps).toBe(2);
	});
});

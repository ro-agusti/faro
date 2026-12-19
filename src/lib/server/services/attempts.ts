/**
 * Attempts: exams (simulacro) and practice (quick, by subject, mistakes, daily review).
 * The questions are fixed when the attempt starts (attempt_answers rows with an item snapshot).
 * - Exam: time limit, answers can change until the end, nothing is revealed until it finishes.
 * - Practice: each answer is final and shows the solution right away.
 * Spaced repetition is updated per answer in practice, and once at the end of an exam.
 */
import { and, asc, desc, eq, isNotNull, isNull } from 'drizzle-orm';
import { gradeAnswer, scorePercent, type Answer, type QuizItem } from '$lib/quiz/item';
import type { Db } from '$lib/server/db';
import { attemptAnswers, attempts, type Attempt, type AttemptMode, type Category } from '$lib/server/db/schema';
import { getExamConfig } from './exam-config';
import { buildQuiz, randomRng } from './quiz-builder';
import { itemsForKeys, loadBankPool, loadEngineSources } from './quiz-pool';
import { dueItemKeys, mistakeItemKeys, recordReviews } from './review';
import type { Rng } from '$lib/engine/questions';

type Tx = Parameters<Parameters<Db['transaction']>[0]>[0];

export const PRACTICE_SIZE = 10;
export const REVIEW_SIZE = 20;
/** Network slack after the exam deadline before answers are refused. */
export const DEADLINE_GRACE_MS = 15_000;

export type PracticeMode = Exclude<AttemptMode, 'exam'>;

export class AttemptError extends Error {
	constructor(
		readonly code: 'not_found' | 'finished' | 'expired' | 'already_answered' | 'invalid_answer' | 'empty',
		message: string
	) {
		super(message);
		this.name = 'AttemptError';
	}
}

export type AnswerRow = typeof attemptAnswers.$inferSelect;

export interface AttemptView {
	attempt: Attempt;
	answers: AnswerRow[]; // by position
}

// ---------------------------------------------------------------------------
// Start
// ---------------------------------------------------------------------------

interface NewAttempt {
	userId: string;
	mode: AttemptMode;
	items: QuizItem[];
	category?: Category | null;
	subject?: string | null;
	deadlineAt?: Date | null;
	passPercent?: number | null;
	now: Date;
}

async function createAttempt(db: Db, a: NewAttempt): Promise<string> {
	if (a.items.length === 0) throw new AttemptError('empty', 'Todavía no hay preguntas para practicar esto.');
	return db.transaction(async (tx) => {
		const [row] = await tx
			.insert(attempts)
			.values({
				userId: a.userId,
				mode: a.mode,
				category: a.category ?? null,
				subject: a.subject ?? null,
				startedAt: a.now,
				deadlineAt: a.deadlineAt ?? null,
				passPercent: a.passPercent ?? null
			})
			.returning({ id: attempts.id });
		await tx.insert(attemptAnswers).values(
			a.items.map((item, position) => ({
				attemptId: row.id,
				position,
				questionId: item.questionId,
				itemKey: item.itemKey,
				item
			}))
		);
		return row.id;
	});
}

/** Official-format exam: exam_configs of the category, bank + engine, no paper questions. */
export async function startExam(db: Db, userId: string, category: Category, now = new Date(), rng: Rng = randomRng()) {
	const config = await getExamConfig(db, category);
	const [bank, engine] = await Promise.all([
		loadBankPool(db, { category, types: ['choice', 'numeric'] }),
		loadEngineSources(db, category)
	]);
	const items = buildQuiz(rng, bank, engine, { count: config.questionCount, distribution: config.distribution });
	return createAttempt(db, {
		userId,
		mode: 'exam',
		items,
		category,
		now,
		deadlineAt: new Date(now.getTime() + config.timeLimitMin * 60_000),
		passPercent: config.passPercent
	});
}

export interface PracticeOptions {
	mode: PracticeMode;
	category?: Category | null;
	subject?: string | null; // mode "subject"
}

export async function startPractice(db: Db, userId: string, opts: PracticeOptions, now = new Date(), rng: Rng = randomRng()) {
	let items: QuizItem[];
	if (opts.mode === 'review') {
		items = await itemsForKeys(db, rng, await dueItemKeys(db, userId, now, REVIEW_SIZE));
	} else if (opts.mode === 'mistakes') {
		items = await itemsForKeys(db, rng, await mistakeItemKeys(db, userId, PRACTICE_SIZE));
	} else {
		const category = opts.category ?? null;
		const [bank, engine] = await Promise.all([
			loadBankPool(db, { category, types: ['choice', 'numeric', 'paper'] }),
			loadEngineSources(db, category)
		]);
		const bySubject = opts.mode === 'subject' && opts.subject;
		items = buildQuiz(rng, bank, engine, {
			count: PRACTICE_SIZE,
			distribution: bySubject ? { [opts.subject!]: PRACTICE_SIZE } : {},
			fillRest: !bySubject
		});
	}
	return createAttempt(db, { userId, mode: opts.mode, items, category: opts.category, subject: opts.subject, now });
}

// ---------------------------------------------------------------------------
// Read
// ---------------------------------------------------------------------------

const isExpired = (a: Attempt, now: Date) =>
	a.mode === 'exam' && a.finishedAt === null && a.deadlineAt !== null && now.getTime() > a.deadlineAt.getTime() + DEADLINE_GRACE_MS;

/** The attempt with its answers, if it belongs to the user. An exam past its deadline is finished here. */
export async function getAttempt(db: Db, userId: string, attemptId: string, now = new Date()): Promise<AttemptView | null> {
	const attempt = await db.query.attempts.findFirst({ where: and(eq(attempts.id, attemptId), eq(attempts.userId, userId)) });
	if (!attempt) return null;
	if (isExpired(attempt, now)) await db.transaction((tx) => finishInTx(tx, attempt, now));
	const fresh = (await db.query.attempts.findFirst({ where: eq(attempts.id, attemptId) }))!;
	const answers = await db.select().from(attemptAnswers).where(eq(attemptAnswers.attemptId, attemptId)).orderBy(asc(attemptAnswers.position));
	return { attempt: fresh, answers };
}

export async function listAttempts(db: Db, userId: string, opts: { mode?: AttemptMode; limit?: number } = {}) {
	return db
		.select()
		.from(attempts)
		.where(and(eq(attempts.userId, userId), isNotNull(attempts.finishedAt), opts.mode ? eq(attempts.mode, opts.mode) : undefined))
		.orderBy(desc(attempts.startedAt))
		.limit(opts.limit ?? 10);
}

// ---------------------------------------------------------------------------
// Answer and finish
// ---------------------------------------------------------------------------

function validAnswer(item: QuizItem, answer: Answer): boolean {
	if (item.type === 'choice') {
		const i = answer.selectedIndex;
		return i != null && Number.isInteger(i) && i >= 0 && i < (item.options?.length ?? 0);
	}
	if (item.type === 'numeric') return answer.enteredValue != null && Number.isFinite(answer.enteredValue);
	return true; // paper: "seen"
}

async function lockAttempt(tx: Tx, userId: string, attemptId: string): Promise<Attempt> {
	const [attempt] = await tx
		.select()
		.from(attempts)
		.where(and(eq(attempts.id, attemptId), eq(attempts.userId, userId)))
		.for('update');
	if (!attempt) throw new AttemptError('not_found', 'No encontramos ese intento.');
	return attempt;
}

export interface AnswerResult {
	isCorrect: boolean | null;
	finished: boolean;
}

export async function answerItem(
	db: Db,
	userId: string,
	attemptId: string,
	position: number,
	answer: Answer,
	now = new Date()
): Promise<AnswerResult> {
	const result = await db.transaction(async (tx) => {
		const attempt = await lockAttempt(tx, userId, attemptId);
		if (attempt.finishedAt) throw new AttemptError('finished', 'Este intento ya terminó.');
		if (isExpired(attempt, now)) {
			await finishInTx(tx, attempt, now);
			return 'expired' as const;
		}
		const [row] = await tx
			.select()
			.from(attemptAnswers)
			.where(and(eq(attemptAnswers.attemptId, attemptId), eq(attemptAnswers.position, position)));
		if (!row) throw new AttemptError('not_found', 'Esa pregunta no es de este intento.');
		const exam = attempt.mode === 'exam';
		if (!exam && row.answeredAt) throw new AttemptError('already_answered', 'Ya respondiste esta pregunta.');
		if (!validAnswer(row.item, answer)) throw new AttemptError('invalid_answer', 'Elegí una opción o escribí un número.');

		const isCorrect = gradeAnswer(row.item, answer);
		await tx
			.update(attemptAnswers)
			.set({
				selectedIndex: row.item.type === 'choice' ? answer.selectedIndex : null,
				enteredValue: row.item.type === 'numeric' ? String(answer.enteredValue) : null,
				isCorrect,
				answeredAt: now
			})
			.where(eq(attemptAnswers.id, row.id));

		let finished = false;
		if (!exam) {
			if (isCorrect !== null) await recordReviews(tx, userId, [{ itemKey: row.itemKey, correct: isCorrect }], now);
			const [pending] = await tx
				.select({ id: attemptAnswers.id })
				.from(attemptAnswers)
				.where(and(eq(attemptAnswers.attemptId, attemptId), isNull(attemptAnswers.answeredAt)))
				.limit(1);
			if (!pending) {
				await finishInTx(tx, attempt, now);
				finished = true;
			}
		}
		return { isCorrect, finished };
	});
	// thrown outside the transaction so the auto-finish above is committed
	if (result === 'expired') throw new AttemptError('expired', 'Se terminó el tiempo del simulacro.');
	return result;
}

/** Ends the attempt (the student, or the timer). Idempotent. */
export async function finishAttempt(db: Db, userId: string, attemptId: string, now = new Date()): Promise<void> {
	await db.transaction(async (tx) => {
		const attempt = await lockAttempt(tx, userId, attemptId);
		if (!attempt.finishedAt) await finishInTx(tx, attempt, now);
	});
}

/**
 * Score: exams count unanswered questions as wrong; practice scores what was answered.
 * Exams update spaced repetition here, for the answered questions.
 */
async function finishInTx(tx: Tx, attempt: Attempt, now: Date): Promise<void> {
	const rows = await tx.select().from(attemptAnswers).where(eq(attemptAnswers.attemptId, attempt.id));
	const exam = attempt.mode === 'exam';
	const results = rows
		.filter((r) => exam || r.answeredAt !== null)
		.map((r) => (r.item.type === 'paper' ? null : r.isCorrect === true));
	const [updated] = await tx
		.update(attempts)
		.set({ finishedAt: now, score: scorePercent(results) })
		.where(and(eq(attempts.id, attempt.id), isNull(attempts.finishedAt)))
		.returning({ id: attempts.id });
	if (updated && exam) {
		const answered = rows.filter((r) => r.answeredAt !== null && r.isCorrect !== null);
		await recordReviews(tx, attempt.userId, answered.map((r) => ({ itemKey: r.itemKey, correct: r.isCorrect! })), now);
	}
}

/** Passed = score ≥ pass percent (exams only). */
export const passed = (a: Pick<Attempt, 'score' | 'passPercent'>) => a.score !== null && a.passPercent !== null && a.score >= a.passPercent;

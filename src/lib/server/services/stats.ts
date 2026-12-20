/**
 * Progress for the instructor: per student and per topic (weak topics), from attempt_answers.
 * The topic of an answer is the one in its item snapshot, so engine items count too.
 */
import { and, asc, desc, eq, gte, inArray, isNotNull, sql, type SQL } from 'drizzle-orm';
import type { Db } from '$lib/server/db';
import { attemptAnswers, attempts, profiles, topics } from '$lib/server/db/schema';
import { passed } from './attempts';

export const STATS_WINDOW_DAYS = 30;
/** Topics with fewer graded answers than this are not ranked (too little data). */
export const MIN_ANSWERS_FOR_TOPIC = 5;

export interface StudentRow {
	id: string;
	email: string;
	fullName: string | null;
	groupId: string | null;
	mustChangePassword: boolean;
	answered: number; // graded answers in the window
	accuracy: number | null; // percent
	lastActivity: Date | null; // ever
	exams: number; // finished, ever
	lastExamScore: number | null;
	lastExamPassed: boolean | null;
}

const since = (now: Date) => new Date(now.getTime() - STATS_WINDOW_DAYS * 86_400_000);

export async function studentStats(db: Db, opts: { groupId?: string | null; now?: Date } = {}): Promise<StudentRow[]> {
	const now = opts.now ?? new Date();
	const where: SQL[] = [eq(profiles.role, 'student')];
	if (opts.groupId) where.push(eq(profiles.groupId, opts.groupId));
	const students = await db.select().from(profiles).where(and(...where)).orderBy(asc(profiles.fullName), asc(profiles.email));
	if (students.length === 0) return [];
	const ids = students.map((s) => s.id);

	const [activity, recent, exams] = await Promise.all([
		db
			.select({ userId: attempts.userId, last: sql<Date | null>`max(${attemptAnswers.answeredAt})`.mapWith((v) => (v ? new Date(v) : null)) })
			.from(attemptAnswers)
			.innerJoin(attempts, eq(attempts.id, attemptAnswers.attemptId))
			.where(inArray(attempts.userId, ids))
			.groupBy(attempts.userId),
		db
			.select({
				userId: attempts.userId,
				graded: sql<number>`count(*)`.mapWith(Number),
				right: sql<number>`count(*) filter (where ${attemptAnswers.isCorrect})`.mapWith(Number)
			})
			.from(attemptAnswers)
			.innerJoin(attempts, eq(attempts.id, attemptAnswers.attemptId))
			.where(and(inArray(attempts.userId, ids), isNotNull(attemptAnswers.isCorrect), gte(attemptAnswers.answeredAt, since(now))))
			.groupBy(attempts.userId),
		db
			.select({ userId: attempts.userId, score: attempts.score, passPercent: attempts.passPercent })
			.from(attempts)
			.where(and(inArray(attempts.userId, ids), eq(attempts.mode, 'exam'), isNotNull(attempts.finishedAt)))
			.orderBy(desc(attempts.startedAt))
	]);

	const lastBy = new Map(activity.map((a) => [a.userId, a.last]));
	const recentBy = new Map(recent.map((r) => [r.userId, r]));
	return students.map((s) => {
		const r = recentBy.get(s.id);
		const mine = exams.filter((e) => e.userId === s.id);
		const last = mine[0];
		return {
			id: s.id,
			email: s.email,
			fullName: s.fullName,
			groupId: s.groupId,
			mustChangePassword: s.mustChangePassword,
			answered: r?.graded ?? 0,
			accuracy: r && r.graded ? Math.round((r.right / r.graded) * 100) : null,
			lastActivity: lastBy.get(s.id) ?? null,
			exams: mine.length,
			lastExamScore: last?.score ?? null,
			lastExamPassed: last ? passed(last) : null
		};
	});
}

export interface TopicAccuracy {
	topicId: string;
	name: string;
	slug: string;
	answered: number;
	accuracy: number; // percent
}

/** Accuracy per topic in the window, worst first (only topics with enough answers). */
export async function weakTopics(db: Db, opts: { groupId?: string | null; now?: Date; limit?: number } = {}): Promise<TopicAccuracy[]> {
	const now = opts.now ?? new Date();
	const topicId = sql<string>`(${attemptAnswers.item}->>'topicId')`;
	const where: SQL[] = [isNotNull(attemptAnswers.isCorrect), gte(attemptAnswers.answeredAt, since(now))];
	if (opts.groupId) where.push(eq(profiles.groupId, opts.groupId));
	where.push(eq(profiles.role, 'student'));

	const rows = await db
		.select({
			topicId,
			answered: sql<number>`count(*)`.mapWith(Number),
			right: sql<number>`count(*) filter (where ${attemptAnswers.isCorrect})`.mapWith(Number)
		})
		.from(attemptAnswers)
		.innerJoin(attempts, eq(attempts.id, attemptAnswers.attemptId))
		.innerJoin(profiles, eq(profiles.id, attempts.userId))
		.where(and(...where))
		.groupBy(topicId);

	const ranked = rows.filter((r) => r.topicId && r.answered >= MIN_ANSWERS_FOR_TOPIC);
	if (ranked.length === 0) return [];
	const names = await db.select().from(topics).where(inArray(topics.id, ranked.map((r) => r.topicId)));
	const byId = new Map(names.map((t) => [t.id, t]));
	return ranked
		.filter((r) => byId.has(r.topicId))
		.map((r) => ({
			topicId: r.topicId,
			name: byId.get(r.topicId)!.name,
			slug: byId.get(r.topicId)!.slug,
			answered: r.answered,
			accuracy: Math.round((r.right / r.answered) * 100)
		}))
		.sort((a, b) => a.accuracy - b.accuracy || b.answered - a.answered)
		.slice(0, opts.limit ?? 5);
}

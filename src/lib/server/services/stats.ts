/**
 * Progress from attempt_answers: per student and per topic, for the instructor (a group or everyone)
 * and for the student (/progress, filtered by userId). The topic of an answer is the one in its item
 * snapshot, so engine items count too.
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

/** Who the stats are about: one person (any role: staff can look at their own), else the students of a group or all. */
interface Scope {
	userId?: string | null;
	groupId?: string | null;
	now?: Date;
}

function scopeWhere(opts: Scope): SQL[] {
	if (opts.userId) return [eq(profiles.id, opts.userId)];
	const where: SQL[] = [eq(profiles.role, 'student')];
	if (opts.groupId) where.push(eq(profiles.groupId, opts.groupId));
	return where;
}

export async function studentStats(db: Db, opts: Scope = {}): Promise<StudentRow[]> {
	const now = opts.now ?? new Date();
	const where = scopeWhere(opts);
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
	subject: string;
	answered: number;
	accuracy: number; // percent
}

/** Accuracy per topic in the window, for every topic with at least one graded answer (unsorted). */
export async function topicAccuracy(db: Db, opts: Scope = {}): Promise<TopicAccuracy[]> {
	const now = opts.now ?? new Date();
	const topicId = sql<string>`(${attemptAnswers.item}->>'topicId')`;
	const rows = await db
		.select({
			topicId,
			answered: sql<number>`count(*)`.mapWith(Number),
			right: sql<number>`count(*) filter (where ${attemptAnswers.isCorrect})`.mapWith(Number)
		})
		.from(attemptAnswers)
		.innerJoin(attempts, eq(attempts.id, attemptAnswers.attemptId))
		.innerJoin(profiles, eq(profiles.id, attempts.userId))
		.where(and(isNotNull(attemptAnswers.isCorrect), gte(attemptAnswers.answeredAt, since(now)), ...scopeWhere(opts)))
		.groupBy(topicId);

	const withTopic = rows.filter((r) => r.topicId);
	if (withTopic.length === 0) return [];
	const found = await db.select().from(topics).where(inArray(topics.id, withTopic.map((r) => r.topicId)));
	const byId = new Map(found.map((t) => [t.id, t]));
	return withTopic
		.filter((r) => byId.has(r.topicId))
		.map((r) => {
			const t = byId.get(r.topicId)!;
			return { topicId: r.topicId, name: t.name, slug: t.slug, subject: t.subject, answered: r.answered, accuracy: Math.round((r.right / r.answered) * 100) };
		});
}

/** Worst first; ties: more answers first. */
export const byWeakest = (a: TopicAccuracy, b: TopicAccuracy) => a.accuracy - b.accuracy || b.answered - a.answered;

/** Topics with the lowest accuracy in the window (only those with enough answers to rank). */
export async function weakTopics(db: Db, opts: Scope & { limit?: number } = {}): Promise<TopicAccuracy[]> {
	const all = await topicAccuracy(db, opts);
	return all
		.filter((t) => t.answered >= MIN_ANSWERS_FOR_TOPIC)
		.sort(byWeakest)
		.slice(0, opts.limit ?? 5);
}

/** The school's time zone: "today" and the days of the activity chart are Argentine days. */
export const SCHOOL_TIME_ZONE = 'America/Argentina/Buenos_Aires';
const dayKey = new Intl.DateTimeFormat('en-CA', { timeZone: SCHOOL_TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit' });

/** Answers per day (school time zone) for the last `days` days, today last; days without answers are 0. */
export async function dailyActivity(db: Db, userId: string, opts: { days?: number; now?: Date } = {}): Promise<{ day: string; answered: number }[]> {
	const now = opts.now ?? new Date();
	const days = opts.days ?? 14;
	// The zone goes inline (a constant, not input): as a parameter it would be $1 in select and $4 in
	// group by, and Postgres wouldn't see them as the same expression
	const day = sql<string>`to_char(${attemptAnswers.answeredAt} at time zone ${sql.raw(`'${SCHOOL_TIME_ZONE}'`)}, 'YYYY-MM-DD')`;
	const rows = await db
		.select({ day, answered: sql<number>`count(*)`.mapWith(Number) })
		.from(attemptAnswers)
		.innerJoin(attempts, eq(attempts.id, attemptAnswers.attemptId))
		.where(and(eq(attempts.userId, userId), isNotNull(attemptAnswers.answeredAt), gte(attemptAnswers.answeredAt, new Date(now.getTime() - (days + 1) * 86_400_000))))
		.groupBy(day);
	const byDay = new Map(rows.map((r) => [r.day, r.answered]));
	return Array.from({ length: days }, (_, i) => {
		const key = dayKey.format(new Date(now.getTime() - (days - 1 - i) * 86_400_000));
		return { day: key, answered: byDay.get(key) ?? 0 };
	});
}

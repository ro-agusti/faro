/**
 * The student's own progress (/progress): the same numbers the instructor sees, for one person,
 * plus what to do next (topics to practice, mistakes and cards due).
 */
import type { Db } from '$lib/server/db';
import type { Profile } from '$lib/server/db/schema';
import { listAttempts, passed } from './attempts';
import { dueCount, mistakeItemKeys } from './review';
import { byWeakest, dailyActivity, MIN_ANSWERS_FOR_TOPIC, STATS_WINDOW_DAYS, studentStats, topicAccuracy } from './stats';

export const ACTIVITY_DAYS = 14;
export const EXAM_HISTORY = 10;
/** Mistakes counted up to this (the page says "100 o más"). */
export const MISTAKES_CAP = 100;

export async function studentProgress(db: Db, profile: Pick<Profile, 'id'>, now = new Date()) {
	const [[me], topics, activity, exams, due, mistakes] = await Promise.all([
		studentStats(db, { userId: profile.id, now }),
		topicAccuracy(db, { userId: profile.id, now }),
		dailyActivity(db, profile.id, { days: ACTIVITY_DAYS, now }),
		listAttempts(db, profile.id, { mode: 'exam', limit: EXAM_HISTORY }),
		dueCount(db, profile.id, now),
		mistakeItemKeys(db, profile.id, MISTAKES_CAP)
	]);
	// Topics with enough answers first (worst first), then the ones with too little data yet
	const ranked = topics.filter((t) => t.answered >= MIN_ANSWERS_FOR_TOPIC).sort(byWeakest);
	const few = topics.filter((t) => t.answered < MIN_ANSWERS_FOR_TOPIC).sort((a, b) => a.name.localeCompare(b.name, 'es'));
	return {
		windowDays: STATS_WINDOW_DAYS,
		minAnswers: MIN_ANSWERS_FOR_TOPIC,
		answered: me?.answered ?? 0,
		accuracy: me?.accuracy ?? null,
		topics: [...ranked.map((t) => ({ ...t, enough: true })), ...few.map((t) => ({ ...t, enough: false }))],
		activity,
		activeDays: activity.filter((d) => d.answered > 0).length,
		exams: exams.map((a) => ({
			id: a.id,
			category: a.category,
			startedAt: a.startedAt,
			score: a.score ?? 0,
			passed: passed(a)
		})),
		due,
		mistakes: mistakes.length,
		mistakesCap: MISTAKES_CAP
	};
}

export type StudentProgress = Awaited<ReturnType<typeof studentProgress>>;

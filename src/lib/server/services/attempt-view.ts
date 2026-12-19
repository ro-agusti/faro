/**
 * What the attempt pages send to the browser. Pure. The answer and explanation of a question
 * only leave the server when they may be shown: the attempt finished, or a practice question
 * was already answered. During an exam, nothing is revealed.
 */
import { toPublic, type PublicItem } from '$lib/quiz/item';
import type { AttemptMode } from '$lib/server/db/schema';
import { passed, type AnswerRow, type AttemptView } from './attempts';

export interface Reveal {
	isCorrect: boolean | null;
	correctIndex: number | null;
	answerValue: number | null;
	tolerance: number | null;
	explanation: string | null;
}

export interface ShownItem {
	position: number;
	item: PublicItem;
	answered: boolean;
	answer: { selectedIndex: number | null; enteredValue: number | null };
	reveal: Reveal | null;
}

export interface NavEntry {
	position: number;
	answered: boolean;
	/** Only when revealed. */
	isCorrect: boolean | null;
}

export interface AttemptSummary {
	id: string;
	mode: AttemptMode;
	category: string | null;
	subject: string | null;
	deadlineAt: string | null; // ISO
	finished: boolean;
	score: number | null;
	passPercent: number | null;
	passed: boolean;
	total: number;
	answeredCount: number;
}

export function canReveal(view: AttemptView, row: AnswerRow): boolean {
	return view.attempt.finishedAt !== null || (view.attempt.mode !== 'exam' && row.answeredAt !== null);
}

export function shownItem(view: AttemptView, row: AnswerRow): ShownItem {
	const reveal = canReveal(view, row);
	return {
		position: row.position,
		item: toPublic(row.item),
		answered: row.answeredAt !== null,
		answer: { selectedIndex: row.selectedIndex, enteredValue: row.enteredValue === null ? null : Number(row.enteredValue) },
		reveal: reveal
			? {
					isCorrect: row.isCorrect,
					correctIndex: row.item.correctIndex,
					answerValue: row.item.answerValue,
					tolerance: row.item.tolerance,
					explanation: row.item.explanation
				}
			: null
	};
}

export function summarize(view: AttemptView): AttemptSummary {
	const a = view.attempt;
	return {
		id: a.id,
		mode: a.mode,
		category: a.category,
		subject: a.subject,
		deadlineAt: a.deadlineAt?.toISOString() ?? null,
		finished: a.finishedAt !== null,
		score: a.score,
		passPercent: a.passPercent,
		passed: passed(a),
		total: view.answers.length,
		answeredCount: view.answers.filter((r) => r.answeredAt !== null).length
	};
}

export function navEntries(view: AttemptView): NavEntry[] {
	return view.answers.map((r) => ({
		position: r.position,
		answered: r.answeredAt !== null,
		isCorrect: canReveal(view, r) ? r.isCorrect : null
	}));
}

/** First unanswered position, or the last one when all are answered. */
export function nextPosition(view: AttemptView, after = -1): number {
	const rows = view.answers;
	const next = rows.find((r) => r.position > after && r.answeredAt === null) ?? rows.find((r) => r.answeredAt === null);
	return next?.position ?? rows.length - 1;
}

/** "?q=3" (1-based) → position, clamped; default: the first unanswered. */
export function positionFromQuery(view: AttemptView, q: string | null): number {
	const n = Number(q);
	if (q === null || !Number.isInteger(n)) return nextPosition(view);
	return Math.min(Math.max(n - 1, 0), view.answers.length - 1);
}

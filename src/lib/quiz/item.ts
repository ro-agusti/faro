/**
 * A question as shown in an attempt: a snapshot stored in attempt_answers.item, so the history
 * keeps what the student saw even if the bank question changes later or comes from the engine.
 * Pure (client + server).
 */
import type { GeneratedQuestion, Rng } from '$lib/engine/questions';
import { shuffle } from '$lib/engine/questions';
import type { VisualSpec } from '$lib/engine/visual';

export type ItemType = 'choice' | 'numeric' | 'paper';

export interface QuizItem {
	/** "q:<uuid>" for bank questions, the engine key otherwise (see CLAUDE.md). */
	itemKey: string;
	questionId: string | null;
	topicId: string | null;
	type: ItemType;
	prompt: string;
	visual: VisualSpec | null;
	imageUrl: string | null;
	options: string[] | null;
	correctIndex: number | null;
	answerValue: number | null;
	tolerance: number | null;
	unit: string | null;
	explanation: string | null;
}

/** What the student may see before answering: no answer, no explanation. */
export type PublicItem = Omit<QuizItem, 'correctIndex' | 'answerValue' | 'tolerance' | 'explanation'>;

export function toPublic(item: QuizItem): PublicItem {
	const { correctIndex: _c, answerValue: _a, tolerance: _t, explanation: _e, ...rest } = item;
	return rest;
}

export interface Answer {
	selectedIndex?: number | null;
	enteredValue?: number | null;
}

/**
 * true / false for choice and numeric; null for paper (the instructor checks it in person).
 * No answer counts as wrong.
 */
export function gradeAnswer(item: QuizItem, answer: Answer): boolean | null {
	switch (item.type) {
		case 'paper':
			return null;
		case 'choice':
			return answer.selectedIndex != null && answer.selectedIndex === item.correctIndex;
		case 'numeric': {
			if (answer.enteredValue == null || !Number.isFinite(answer.enteredValue) || item.answerValue == null) return false;
			// tiny epsilon: 0.1 + 0.2 must match 0.3 with tolerance 0
			return Math.abs(answer.enteredValue - item.answerValue) <= (item.tolerance ?? 0) + 1e-9;
		}
	}
}

/** Shuffles a choice item's options and moves correctIndex with them. */
export function shuffleOptions(rng: Rng, item: QuizItem): QuizItem {
	if (item.type !== 'choice' || !item.options || item.correctIndex == null) return item;
	const order = shuffle(rng, item.options.map((_, i) => i));
	return { ...item, options: order.map((i) => item.options![i]), correctIndex: order.indexOf(item.correctIndex) };
}

/** Engine question → item (engine options are already shuffled). */
export function itemFromGenerated(q: GeneratedQuestion, topicId: string | null): QuizItem {
	return {
		itemKey: q.itemKey,
		questionId: null,
		topicId,
		type: 'choice',
		prompt: q.prompt,
		visual: q.visual,
		imageUrl: null,
		options: q.options,
		correctIndex: q.correctIndex,
		answerValue: null,
		tolerance: null,
		unit: null,
		explanation: q.explanation
	};
}

export const bankItemKey = (questionId: string) => `q:${questionId}`;
export const questionIdOfItemKey = (itemKey: string) => (itemKey.startsWith('q:') ? itemKey.slice(2) : null);

/** Score in percent over the items that can be graded (paper items don't count). Null if none. */
export function scorePercent(results: (boolean | null)[]): number | null {
	const graded = results.filter((r) => r !== null);
	if (graded.length === 0) return null;
	return Math.round((graded.filter(Boolean).length / graded.length) * 100);
}

import { describe, expect, it } from 'vitest';
import type { QuizItem } from '$lib/quiz/item';
import type { AnswerRow, AttemptView } from './attempts';
import { navEntries, nextPosition, positionFromQuery, shownItem, summarize } from './attempt-view';

const item: QuizItem = {
	itemKey: 'q:1', questionId: '1', topicId: 't', type: 'choice', prompt: '¿P?', visual: null, imageUrl: null,
	options: ['A', 'B', 'C'], correctIndex: 1, answerValue: null, tolerance: null, unit: null, explanation: 'Porque B'
};
const row = (position: number, answered: boolean, isCorrect: boolean | null = null): AnswerRow => ({
	id: `r${position}`, attemptId: 'a', position, questionId: '1', itemKey: `q:${position}`, item,
	selectedIndex: answered ? 0 : null, enteredValue: null, isCorrect, answeredAt: answered ? new Date() : null
});
const view = (mode: 'exam' | 'quick', finished: boolean, rows: AnswerRow[]): AttemptView => ({
	attempt: {
		id: 'a', userId: 'u', mode, category: 'timonel', subject: null, startedAt: new Date(), deadlineAt: null,
		passPercent: mode === 'exam' ? 70 : null, finishedAt: finished ? new Date() : null, score: finished ? 50 : null
	},
	answers: rows
});

/** Every key the browser receives, deeply. */
const json = (x: unknown) => JSON.stringify(x);

describe('exam in progress', () => {
	const v = view('exam', false, [row(0, true, false), row(1, false)]);

	it('never sends the answer, correctness or explanation', () => {
		for (const r of v.answers) {
			const s = shownItem(v, r);
			expect(s.reveal).toBeNull();
			expect(json(s)).not.toContain('correctIndex');
			expect(json(s)).not.toContain('Porque B');
		}
		expect(navEntries(v).every((n) => n.isCorrect === null)).toBe(true);
	});

	it('keeps the student own answer so it can be changed', () => {
		expect(shownItem(v, v.answers[0]).answer.selectedIndex).toBe(0);
	});
});

describe('reveals', () => {
	it('practice: once a question is answered', () => {
		const v = view('quick', false, [row(0, true, false), row(1, false)]);
		expect(shownItem(v, v.answers[0]).reveal).toMatchObject({ isCorrect: false, correctIndex: 1, explanation: 'Porque B' });
		expect(shownItem(v, v.answers[1]).reveal).toBeNull();
		expect(navEntries(v).map((n) => n.isCorrect)).toEqual([false, null]);
	});

	it('exam: everything once finished, unanswered included', () => {
		const v = view('exam', true, [row(0, true, true), row(1, false)]);
		expect(shownItem(v, v.answers[1]).reveal).toMatchObject({ isCorrect: null, correctIndex: 1 });
		expect(summarize(v)).toMatchObject({ finished: true, score: 50, passed: false, total: 2, answeredCount: 1 });
	});
});

describe('positions', () => {
	const v = view('exam', false, [row(0, true), row(1, false), row(2, true), row(3, false)]);

	it('next unanswered after a position, wrapping around', () => {
		expect(nextPosition(v)).toBe(1);
		expect(nextPosition(v, 1)).toBe(3);
		expect(nextPosition(v, 3)).toBe(1);
		expect(nextPosition(view('exam', false, [row(0, true), row(1, true)]))).toBe(1);
	});

	it('?q is 1-based and clamped', () => {
		expect(positionFromQuery(v, '3')).toBe(2);
		expect(positionFromQuery(v, '99')).toBe(3);
		expect(positionFromQuery(v, '0')).toBe(0);
		expect(positionFromQuery(v, null)).toBe(1);
		expect(positionFromQuery(v, 'x')).toBe(1);
	});
});

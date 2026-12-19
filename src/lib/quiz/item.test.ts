import { describe, expect, it } from 'vitest';
import { seededRng } from '$lib/engine/questions';
import { parseDecimal } from '$lib/numbers';
import { gradeAnswer, questionIdOfItemKey, bankItemKey, scorePercent, shuffleOptions, toPublic, type QuizItem } from './item';

const base: QuizItem = {
	itemKey: 'q:1', questionId: '1', topicId: 't', type: 'choice', prompt: '¿P?', visual: null, imageUrl: null,
	options: ['A', 'B', 'C', 'D'], correctIndex: 2, answerValue: null, tolerance: null, unit: null, explanation: 'Porque C'
};
const numeric: QuizItem = { ...base, type: 'numeric', options: null, correctIndex: null, answerValue: 12, tolerance: 0.5, unit: 'mn' };

describe('gradeAnswer', () => {
	it('choice', () => {
		expect(gradeAnswer(base, { selectedIndex: 2 })).toBe(true);
		expect(gradeAnswer(base, { selectedIndex: 0 })).toBe(false);
		expect(gradeAnswer(base, {})).toBe(false);
	});

	it('numeric within tolerance, inclusive', () => {
		expect(gradeAnswer(numeric, { enteredValue: 12 })).toBe(true);
		expect(gradeAnswer(numeric, { enteredValue: 12.5 })).toBe(true);
		expect(gradeAnswer(numeric, { enteredValue: 11.4 })).toBe(false);
		expect(gradeAnswer(numeric, { enteredValue: null })).toBe(false);
		expect(gradeAnswer({ ...numeric, answerValue: 0.3, tolerance: 0 }, { enteredValue: 0.1 + 0.2 })).toBe(true);
	});

	it('paper is never graded', () => {
		expect(gradeAnswer({ ...base, type: 'paper' }, {})).toBeNull();
	});
});

describe('toPublic', () => {
	it('hides the answer and the explanation', () => {
		const p = toPublic(numeric) as Record<string, unknown>;
		for (const k of ['correctIndex', 'answerValue', 'tolerance', 'explanation']) expect(p).not.toHaveProperty(k);
		expect(p.unit).toBe('mn');
	});
});

describe('shuffleOptions', () => {
	it('keeps the correct option pointed at, over many shuffles', () => {
		const rng = seededRng(3);
		const orders = new Set<string>();
		for (let i = 0; i < 50; i++) {
			const s = shuffleOptions(rng, base);
			expect(s.options![s.correctIndex!]).toBe('C');
			expect([...s.options!].sort()).toEqual(['A', 'B', 'C', 'D']);
			orders.add(s.options!.join(''));
		}
		expect(orders.size).toBeGreaterThan(5);
	});

	it('leaves non-choice items alone', () => {
		expect(shuffleOptions(seededRng(1), numeric)).toBe(numeric);
	});
});

describe('helpers', () => {
	it('scorePercent ignores paper (null) and rounds', () => {
		expect(scorePercent([true, false, null, true])).toBe(67);
		expect(scorePercent([null])).toBeNull();
		expect(scorePercent([])).toBeNull();
	});

	it('item keys', () => {
		expect(bankItemKey('abc')).toBe('q:abc');
		expect(questionIdOfItemKey('q:abc')).toBe('abc');
		expect(questionIdOfItemKey('vessel:nuc:bow:night')).toBeNull();
	});

	it('parseDecimal', () => {
		expect(parseDecimal(' 7,5 ')).toBe(7.5);
		expect(parseDecimal('-3')).toBe(-3);
		expect(parseDecimal('1.852,5')).toBeNull();
		expect(parseDecimal('')).toBeNull();
	});
});

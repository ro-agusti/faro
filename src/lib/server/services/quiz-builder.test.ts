import { describe, expect, it } from 'vitest';
import { seededRng } from '$lib/engine/questions';
import type { QuizItem } from '$lib/quiz/item';
import { buildQuiz, type EngineSource, type PoolItem } from './quiz-builder';

const bankItem = (id: string, subject: string): PoolItem => ({
	subject,
	item: {
		itemKey: `q:${id}`, questionId: id, topicId: subject, type: 'choice', prompt: id, visual: null, imageUrl: null,
		options: ['a', 'b', 'c', 'd'], correctIndex: 0, answerValue: null, tolerance: null, unit: null, explanation: null
	}
});
const bankOf = (subject: string, n: number) => Array.from({ length: n }, (_, i) => bankItem(`${subject}-${i}`, subject));

const engine: EngineSource[] = [
	{ family: 'vessel', topicId: 'luces', subject: 'Luces y marcas' },
	{ family: 'vessel_view', topicId: 'luces', subject: 'Luces y marcas' },
	{ family: 'buoy', topicId: 'baliza', subject: 'Balizamiento' },
	{ family: 'light', topicId: 'baliza', subject: 'Balizamiento' },
	{ family: 'sound', topicId: 'sonido', subject: 'Señales sonoras' }
];

const fromEngine = (i: QuizItem) => i.questionId === null;
const keysUnique = (items: QuizItem[]) => new Set(items.map((i) => i.itemKey)).size === items.length;

describe('buildQuiz', () => {
	it('fills the count with no repeats, mixing bank and engine', () => {
		const bank = [...bankOf('Luces y marcas', 30), ...bankOf('Rumbo', 30)];
		const items = buildQuiz(seededRng(1), bank, engine, { count: 40 });
		expect(items).toHaveLength(40);
		expect(keysUnique(items)).toBe(true);
		expect(items.some(fromEngine)).toBe(true);
		expect(items.some((i) => !fromEngine(i))).toBe(true);
	});

	it('follows the distribution by subject (accent- and case-insensitive)', () => {
		const bank = [...bankOf('Rumbo', 20), ...bankOf('Cálculos de navegación', 20)];
		const items = buildQuiz(seededRng(2), bank, [], { count: 10, distribution: { rumbo: 4, 'calculos de navegacion': 6 } });
		expect(items.filter((i) => i.topicId === 'Rumbo')).toHaveLength(4);
		expect(items.filter((i) => i.topicId === 'Cálculos de navegación')).toHaveLength(6);
	});

	it('takes the engine share in subjects that have an engine family', () => {
		const bank = bankOf('Luces y marcas', 20);
		const items = buildQuiz(seededRng(3), bank, engine, { count: 10, distribution: { 'Luces y marcas': 10 }, engineShare: 0.3 });
		expect(items.filter(fromEngine)).toHaveLength(3);
		expect(items.every((i) => i.topicId === 'luces' || i.topicId === 'Luces y marcas')).toBe(true);
	});

	it('uses the engine when the bank of a subject runs out', () => {
		const items = buildQuiz(seededRng(4), bankOf('Balizamiento', 2), engine, { count: 8, distribution: { Balizamiento: 8 } });
		expect(items).toHaveLength(8);
		expect(items.filter((i) => !fromEngine(i))).toHaveLength(2);
	});

	it('fills a short subject from the rest, unless fillRest is false', () => {
		const bank = [...bankOf('Rumbo', 2), ...bankOf('Cálculos', 20)];
		expect(buildQuiz(seededRng(5), bank, [], { count: 10, distribution: { Rumbo: 10 } })).toHaveLength(10);
		const only = buildQuiz(seededRng(5), bank, [], { count: 10, distribution: { Rumbo: 10 }, fillRest: false });
		expect(only).toHaveLength(2);
	});

	it('gives fewer questions when there are not enough (no engine, small bank)', () => {
		expect(buildQuiz(seededRng(6), bankOf('Rumbo', 3), [], { count: 10 })).toHaveLength(3);
	});

	it('works with the engine alone (empty bank)', () => {
		const items = buildQuiz(seededRng(7), [], engine, { count: 40 });
		expect(items).toHaveLength(40);
		expect(keysUnique(items)).toBe(true);
	});

	it('shuffles bank options and the order', () => {
		const bank = bankOf('Rumbo', 30);
		const a = buildQuiz(seededRng(8), bank, [], { count: 30 });
		expect(a.map((i) => i.prompt)).not.toEqual(bank.map((p) => p.item.prompt));
		expect(a.some((i) => i.correctIndex !== 0)).toBe(true);
		expect(a.every((i) => i.options![i.correctIndex!] === 'a')).toBe(true);
	});
});

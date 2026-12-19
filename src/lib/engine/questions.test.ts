import { describe, expect, it } from 'vitest';
import {
	buoyQuestion,
	familyOfItemKey,
	generateQuestion,
	lightQuestion,
	nightSignature,
	questionForItemKey,
	QUESTION_FAMILIES,
	seededRng,
	shuffle,
	soundQuestion,
	vesselKindQuestion,
	vesselViewQuestion,
	type GeneratedQuestion,
	type QuestionFamily
} from './questions';
import { describeLight, VESSEL_LABEL } from './labels';
import { buildScene } from './scene';
import { formatVisual } from './visual';

function expectWellFormed(q: GeneratedQuestion) {
	expect(q.options.length).toBeGreaterThanOrEqual(3);
	expect(q.options.length).toBeLessThanOrEqual(4);
	expect(new Set(q.options).size).toBe(q.options.length);
	expect(q.correctIndex).toBeGreaterThanOrEqual(0);
	expect(q.correctIndex).toBeLessThan(q.options.length);
	expect(q.itemKey.startsWith(formatVisual(q.visual))).toBe(true);
	expect(q.prompt.length).toBeGreaterThan(0);
	if (q.visual.kind !== 'sound') expect(() => buildScene(q.visual)).not.toThrow();
}

describe('generators', () => {
	const families: QuestionFamily[] = ['vessel', 'vessel_view', 'buoy', 'light', 'sound'];

	it.each(families)('%s: 200 questions, all well formed', (family) => {
		const rng = seededRng(42);
		for (let i = 0; i < 200; i++) expectWellFormed(generateQuestion(rng, family));
	});

	it('is reproducible with the same seed', () => {
		expect(generateQuestion(seededRng(7))).toEqual(generateQuestion(seededRng(7)));
	});

	it('vessel questions never offer an option that looks identical to the answer', () => {
		const rng = seededRng(1);
		for (let i = 0; i < 300; i++) {
			const q = vesselKindQuestion(rng, 'night');
			if (q.visual.kind !== 'vessel') throw new Error();
			const { view, vessel } = q.visual;
			const answerSig = nightSignature(vessel, view);
			const kindsByLabel = Object.entries(VESSEL_LABEL);
			q.options.forEach((label, idx) => {
				if (idx === q.correctIndex) return;
				const kind = kindsByLabel.find(([, l]) => l === label)![0] as typeof vessel;
				expect(nightSignature(kind, view)).not.toBe(answerSig);
			});
		}
	});

	it('day vessel questions only use vessels that show day shapes', () => {
		const rng = seededRng(3);
		for (let i = 0; i < 100; i++) {
			const q = vesselKindQuestion(rng, 'day');
			expect(q.prompt).toBe('¿Qué indica esta marca de día?');
		}
	});

	it('view questions use a distinct item key from kind questions', () => {
		const q = vesselViewQuestion(seededRng(5));
		expect(q.itemKey.endsWith(':view')).toBe(true);
		expect(q.options.every((o) => o.startsWith('Lo ves'))).toBe(true);
	});

	it('buoy, light and sound questions carry the right correct answer', () => {
		const b = buoyQuestion(seededRng(9), 'day');
		expect(b.explanation).toContain(b.options[b.correctIndex]);
		const l = lightQuestion(seededRng(9));
		expect(l.visual.kind).toBe('light');
		expect(l.explanation.startsWith(l.options[l.correctIndex])).toBe(true);
		const s = soundQuestion(seededRng(9));
		expect(s.itemKey).toMatch(/^sound:[SL]+:(maneuver|restricted_visibility)$/);
		expect(s.explanation).toContain(s.options[s.correctIndex]);
	});
});

describe('helpers', () => {
	it('shuffle keeps every element', () => {
		expect(shuffle(seededRng(1), [1, 2, 3, 4, 5]).sort()).toEqual([1, 2, 3, 4, 5]);
	});

	it('nightSignature groups lights in vertical columns', () => {
		expect(nightSignature('trawling', 'bow')).toBe('green green/white red');
		expect(nightSignature('power_lt50', 'stern')).toBe(nightSignature('sailing', 'stern'));
	});

	it('describeLight speaks Spanish', () => {
		expect(describeLight('Q(6)+LFl', 15, ['white'])).toBe('Centelleante (6) + destello largo, blanca, cada 15 s');
		expect(describeLight('Al', 3, ['blue', 'yellow'])).toBe('Alternativa, azul y amarilla, cada 3 s');
		expect(describeLight('F', 1, ['red'])).toBe('Fija, roja');
	});
});

describe('questionForItemKey', () => {
	it.each(QUESTION_FAMILIES)('%s: rebuilds the same target from the item key', (family) => {
		const rng = seededRng(11);
		for (let i = 0; i < 50; i++) {
			const q = generateQuestion(rng, family);
			const again = questionForItemKey(rng, q.itemKey);
			expect(again?.itemKey).toBe(q.itemKey);
			expect(again?.options[again.correctIndex]).toBe(q.options[q.correctIndex]);
			expect(familyOfItemKey(q.itemKey)).toBe(family);
		}
	});

	it.each(['q:123', 'vessel:submarine:bow:night', 'light:Fl:99:white', 'sound:SSSS:maneuver', 'vessel:anchored_lt50:bow:night:view', ''])(
		'returns null for %j',
		(key) => {
			expect(questionForItemKey(seededRng(1), key)).toBeNull();
		}
	);
});

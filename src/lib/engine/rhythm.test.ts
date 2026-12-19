import { describe, expect, it } from 'vitest';
import { lightAt, lightTimeline, parseRhythm, RhythmError, timelineKeyframes, type Segment } from './rhythm';

const total = (t: Segment[]) => t.reduce((s, x) => s + x.duration, 0);
const flashes = (t: Segment[]) => t.filter((s) => s.on).length;
const onTimes = (t: Segment[]) => t.filter((s) => s.on).map((s) => s.duration);

describe('parseRhythm', () => {
	it.each([
		['F', [{ type: 'F' }]],
		['Fl', [{ type: 'Fl', groups: [] }]],
		['Fl(3)', [{ type: 'Fl', groups: [3] }]],
		['Fl(2+1)', [{ type: 'Fl', groups: [2, 1] }]],
		['LFl', [{ type: 'LFl', groups: [] }]],
		['VQ(3)', [{ type: 'VQ', groups: [3] }]],
		['Q(6)+LFl', [{ type: 'Q', groups: [6] }, { type: 'LFl', groups: [] }]],
		['Iso', [{ type: 'Iso' }]],
		['Oc(2)', [{ type: 'Oc', groups: [2] }]],
		['Mo(A)', [{ type: 'Mo', letter: 'A' }]],
		['Al', [{ type: 'Al' }]]
	])('%s', (text, parsed) => {
		expect(parseRhythm(text)).toEqual(parsed);
	});

	it.each(['Blink', 'Fl(0)', 'Fl(x)', 'Mo()', 'Iso(2)', 'Fl+Iso', 'Q(6)+LFl+Fl'])('rejects %s', (text) => {
		expect(() => parseRhythm(text)).toThrow(RhythmError);
	});
});

describe('lightTimeline', () => {
	it('always fills exactly one period', () => {
		for (const [r, p] of [['Fl', 4], ['Fl(2+1)', 10], ['Q', 1], ['Q(9)', 15], ['VQ(3)', 5], ['Q(6)+LFl', 15], ['Iso', 4], ['Oc', 4], ['Oc(2)', 8], ['Mo(A)', 8], ['LFl', 10], ['F', 1]] as const) {
			expect(total(lightTimeline(r, p, ['white'])), `${r} ${p}`).toBeCloseTo(p, 6);
		}
	});

	it('cardinal north: continuous quick, one flash per second', () => {
		expect(flashes(lightTimeline('Q', 1, ['white']))).toBe(1);
		expect(flashes(lightTimeline('Q', 10, ['white']))).toBe(10);
	});

	it('cardinal east, south and west: 3, 6 + long flash, and 9 quick flashes', () => {
		expect(flashes(lightTimeline('Q(3)', 10, ['white']))).toBe(3);
		expect(flashes(lightTimeline('Q(9)', 15, ['white']))).toBe(9);
		const south = lightTimeline('Q(6)+LFl', 15, ['white']);
		expect(flashes(south)).toBe(7);
		expect(onTimes(south).at(-1)).toBe(2); // the long flash closes the group
	});

	it('very quick is twice as fast as quick', () => {
		expect(flashes(lightTimeline('VQ', 5, ['white']))).toBe(10);
	});

	it('composite group Fl(2+1): two flashes, a longer pause, one flash', () => {
		const t = lightTimeline('Fl(2+1)', 10, ['green']);
		expect(t.map((s) => [s.on, s.duration])).toEqual([[true, 0.5], [false, 1], [true, 0.5], [false, 2], [true, 0.5], [false, 5.5]]);
	});

	it('isophase: equal light and darkness; occulting: more light than darkness', () => {
		expect(lightTimeline('Iso', 4, ['white']).map((s) => s.duration)).toEqual([2, 2]);
		const oc = lightTimeline('Oc', 4, ['white']);
		expect(oc[0]).toMatchObject({ on: true, duration: 3 });
		const oc2 = lightTimeline('Oc(2)', 8, ['white']);
		expect(oc2.filter((s) => !s.on)).toHaveLength(2);
	});

	it('Morse A is a short then a long', () => {
		expect(onTimes(lightTimeline('Mo(A)', 8, ['white']))).toEqual([0.5, 1.5]);
	});

	it('alternating new-danger light switches blue and yellow', () => {
		const t = lightTimeline('Al', 3, ['blue', 'yellow']);
		expect(t.filter((s) => s.on).map((s) => s.color)).toEqual(['blue', 'yellow']);
	});

	it('rejects groups that do not fit the period, and wrong color counts', () => {
		expect(() => lightTimeline('Q(9)', 5, ['white'])).toThrow('no entra');
		expect(() => lightTimeline('Al', 3, ['blue'])).toThrow('dos colores');
		expect(() => lightTimeline('Fl', 3, ['red', 'green'])).toThrow('solo Al');
	});
});

describe('lightAt / timelineKeyframes', () => {
	const t = lightTimeline('Fl(2)', 5, ['white']); // on .5, off 1, on .5, off 3

	it('tells whether the light is on, looping over periods', () => {
		expect(lightAt(t, 0.2)).toBe('white');
		expect(lightAt(t, 1)).toBeNull();
		expect(lightAt(t, 1.6)).toBe('white');
		expect(lightAt(t, 4)).toBeNull();
		expect(lightAt(t, 5.2)).toBe('white');
	});

	it('produces keyframe offsets in percent', () => {
		expect(timelineKeyframes(t)).toEqual([
			{ offset: 0, on: true },
			{ offset: 10, on: false },
			{ offset: 30, on: true },
			{ offset: 40, on: false }
		]);
	});
});

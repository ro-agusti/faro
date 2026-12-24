import { describe, expect, it } from 'vitest';
import { BUOYS, buoyLightCode } from './buoys';
import { BUOY_MEANING, describeBuoy, soundNotation } from './labels';
import { lightTimeline } from './rhythm';
import { BUOY_KINDS, parseVisual } from './visual';

describe('IALA región B', () => {
	it('lateral marks: green can to port, red cone to starboard (entering port)', () => {
		expect(BUOYS.lateral_port).toMatchObject({ shape: 'can', paint: ['green'], topmark: 'can' });
		expect(BUOYS.lateral_port.light.colors).toEqual(['green']);
		expect(BUOYS.lateral_stbd).toMatchObject({ shape: 'cone', paint: ['red'], topmark: 'cone_up' });
		expect(BUOYS.lateral_stbd.light.colors).toEqual(['red']);
	});

	it('preferred channel marks are modified laterals with Fl(2+1)', () => {
		expect(BUOYS.preferred_channel_stbd).toMatchObject({ shape: 'can', paint: ['green', 'red', 'green'] });
		expect(BUOYS.preferred_channel_port).toMatchObject({ shape: 'cone', paint: ['red', 'green', 'red'] });
		expect(BUOYS.preferred_channel_stbd.light.rhythm).toBe('Fl(2+1)');
		expect(BUOYS.preferred_channel_port.light.rhythm).toBe('Fl(2+1)');
	});

	it.each([
		['cardinal_n', ['black', 'yellow'], 'cones_up', 'light:Q:1:white'],
		['cardinal_e', ['black', 'yellow', 'black'], 'cones_apart', 'light:Q(3):10:white'],
		['cardinal_s', ['yellow', 'black'], 'cones_down', 'light:Q(6)+LFl:15:white'],
		['cardinal_w', ['yellow', 'black', 'yellow'], 'cones_together', 'light:Q(9):15:white']
	] as const)('%s: black where the cones point, and its quick-flash group', (kind, paint, topmark, light) => {
		expect(BUOYS[kind].paint).toEqual(paint);
		expect(BUOYS[kind].topmark).toBe(topmark);
		expect(buoyLightCode(kind)).toBe(light);
	});

	it('isolated danger, safe water, special and new danger', () => {
		expect(BUOYS.isolated_danger).toMatchObject({ paint: ['black', 'red', 'black'], topmark: 'two_balls' });
		expect(BUOYS.isolated_danger.light.rhythm).toBe('Fl(2)');
		expect(BUOYS.safe_water).toMatchObject({ stripes: true, topmark: 'ball', topmarkPaint: 'red' });
		expect(BUOYS.special).toMatchObject({ paint: ['yellow'], topmark: 'x' });
		expect(BUOYS.special.light.colors).toEqual(['yellow']);
		expect(BUOYS.new_danger).toMatchObject({ stripes: true, topmark: 'cross', topmarkPaint: 'yellow' });
		expect(BUOYS.new_danger.light.colors).toEqual(['blue', 'yellow']);
	});

	it.each(BUOY_KINDS)('%s has a valid light code and rhythm', (kind) => {
		const spec = parseVisual(buoyLightCode(kind));
		expect(spec.kind).toBe('light');
		const { rhythm, periodSec, colors } = BUOYS[kind].light;
		expect(() => lightTimeline(rhythm, periodSec, colors)).not.toThrow();
	});

	it('cardinal lights are white; no two marks share a light', () => {
		for (const k of ['cardinal_n', 'cardinal_e', 'cardinal_s', 'cardinal_w'] as const) expect(BUOYS[k].light.colors).toEqual(['white']);
		const codes = BUOY_KINDS.map(buoyLightCode);
		expect(new Set(codes).size).toBe(codes.length);
	});
});

describe('describeBuoy', () => {
	it('describes shape, colors in order, topmark and light', () => {
		expect(describeBuoy('cardinal_e')).toEqual({
			shape: 'de castillete o espeque',
			colors: 'negra, amarilla y negra, en bandas horizontales de arriba hacia abajo',
			topmark: 'dos conos unidos por la base, negra',
			light: 'Centelleante (3), blanca, cada 10 s'
		});
		expect(describeBuoy('safe_water').colors).toBe('roja y blanca, en franjas verticales');
		expect(describeBuoy('lateral_stbd')).toMatchObject({ shape: 'cónica', colors: 'roja' });
	});

	it('has a meaning for every buoy; región B: red to starboard entering port', () => {
		for (const kind of BUOY_KINDS) expect(BUOY_MEANING[kind].length).toBeGreaterThan(10);
		expect(BUOY_MEANING.lateral_stbd).toContain('dejala por estribor');
		expect(BUOYS.lateral_stbd.paint).toEqual(['red']);
	});
});

describe('soundNotation', () => {
	it('writes short blasts as dots and long ones as dashes', () => {
		expect(soundNotation('LSS')).toBe('— · ·');
		expect(soundNotation('S')).toBe('·');
	});
});

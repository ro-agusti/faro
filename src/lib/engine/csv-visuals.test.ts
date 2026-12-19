/**
 * Every `visual` code in the base question banks is a test case (CLAUDE.md):
 * the engine must render exactly what the bank's correct answer says.
 * When the instructor adds a code to a CSV, add it here too.
 */
import { describe, expect, it } from 'vitest';
import { BUOYS } from './buoys';
import { lightTimeline } from './rhythm';
import { buildScene } from './scene';
import { soundSchedule, SOUND_MEANINGS } from './sound';
import { VESSELS, visibleLights } from './vessels';
import { parseVisual, type VisualSpec } from './visual';

const vessel = (code: string) => {
	const spec = parseVisual(code);
	if (spec.kind !== 'vessel') throw new Error(code);
	return spec;
};
/** All-round lights top to bottom. */
const allRoundColumn = (code: string) => {
	const { vessel: kind, view } = vessel(code);
	return visibleLights(kind, view).filter((l) => l.sector === 'all_round').sort((a, b) => b.h - a.h).map((l) => l.color);
};
const sidelightsVisible = (code: string) => {
	const { vessel: kind, view } = vessel(code);
	return visibleLights(kind, view).filter((l) => l.sector === 'side_stbd' || l.sector === 'side_port').map((l) => l.color).sort();
};
const shapes = (code: string) => VESSELS[vessel(code).vessel].shapes;

describe('preguntas_base.csv — luces y marcas', () => {
	it('LUZ-007 vessel:power_ge50:port:night → two masthead lights and the red sidelight', () => {
		const lights = visibleLights('power_ge50', 'port');
		expect(lights.filter((l) => l.sector === 'masthead')).toHaveLength(2);
		expect(sidelightsVisible('vessel:power_ge50:port:night')).toEqual(['red']);
	});

	it('LUZ-013 vessel:trawling:bow:night → green over white, both sidelights', () => {
		expect(allRoundColumn('vessel:trawling:bow:night')).toEqual(['green', 'white']);
		expect(sidelightsVisible('vessel:trawling:bow:night')).toEqual(['green', 'red']);
	});

	it.each([
		['LUZ-014', 'vessel:fishing:bow:night', ['red', 'white']],
		['LUZ-016', 'vessel:nuc:bow:night', ['red', 'red']],
		['LUZ-018', 'vessel:ram:bow:night', ['red', 'white', 'red']],
		['LUZ-020', 'vessel:cbd:bow:night', ['red', 'red', 'red']],
		['LUZ-022', 'vessel:pilot:bow:night', ['white', 'red']]
	])('%s %s → all-round %j', (_id, code, expected) => {
		expect(allRoundColumn(code)).toEqual(expected);
		expect(sidelightsVisible(code)).toEqual(['green', 'red']);
	});

	it.each([
		['LUZ-030', 'vessel:nuc:port:day', ['ball', 'ball']],
		['LUZ-031', 'vessel:ram:port:day', ['ball', 'diamond', 'ball']],
		['LUZ-032', 'vessel:anchored_lt50:port:day', ['ball']],
		['LUZ-033', 'vessel:aground:port:day', ['ball', 'ball', 'ball']],
		['LUZ-034', 'vessel:fishing:port:day', ['cone_down', 'cone_up']],
		['LUZ-035', 'vessel:cbd:port:day', ['cylinder']]
	])('%s %s → day shapes %j', (_id, code, expected) => {
		expect(shapes(code)).toEqual(expected);
	});
});

describe('preguntas_base.csv — balizamiento', () => {
	const flashes = (code: string) => {
		const spec = parseVisual(code);
		if (spec.kind !== 'light') throw new Error(code);
		return lightTimeline(spec.rhythm, spec.periodSec, spec.colors).filter((s) => s.on);
	};

	it('BAL-013 light:Q(6)+LFl:15:white → south cardinal (6 quick + 1 long)', () => {
		const f = flashes('light:Q(6)+LFl:15:white');
		expect(f).toHaveLength(7);
		expect(f.at(-1)!.duration).toBeGreaterThanOrEqual(2);
		expect(BUOYS.cardinal_s.light).toMatchObject({ rhythm: 'Q(6)+LFl', periodSec: 15 });
	});

	it('BAL-014 light:Q(9):15:white → west cardinal', () => {
		expect(flashes('light:Q(9):15:white')).toHaveLength(9);
		expect(BUOYS.cardinal_w.light).toMatchObject({ rhythm: 'Q(9)', periodSec: 15 });
	});

	it('BAL-027 light:Q(3):10:white → east cardinal', () => {
		expect(flashes('light:Q(3):10:white')).toHaveLength(3);
		expect(BUOYS.cardinal_e.light).toMatchObject({ rhythm: 'Q(3)', periodSec: 10 });
	});

	it.each([
		['BAL-018', 'buoy:special:day', { paint: ['yellow'], topmark: 'x' }],
		['BAL-019', 'buoy:new_danger:night', { topmark: 'cross' }],
		['BAL-021', 'buoy:cardinal_n:day', { paint: ['black', 'yellow'], topmark: 'cones_up' }],
		['BAL-022', 'buoy:cardinal_e:day', { paint: ['black', 'yellow', 'black'], topmark: 'cones_apart' }],
		['BAL-023', 'buoy:isolated_danger:day', { paint: ['black', 'red', 'black'], topmark: 'two_balls' }],
		['BAL-024', 'buoy:safe_water:day', { topmark: 'ball', stripes: true }],
		['BAL-025', 'buoy:lateral_stbd:day', { paint: ['red'], shape: 'cone' }],
		['BAL-026', 'buoy:lateral_port:day', { paint: ['green'], shape: 'can' }]
	])('%s %s', (_id, code, expected) => {
		const spec = parseVisual(code);
		if (spec.kind !== 'buoy') throw new Error(code);
		expect(BUOYS[spec.buoy]).toMatchObject(expected);
	});

	it('BAL-019 new danger at night alternates blue and yellow', () => {
		const night = buildScene(parseVisual('buoy:new_danger:night')).primitives.find((p) => p.type === 'light');
		expect(night?.type === 'light' && night.timeline?.filter((s) => s.on).map((s) => s.color)).toEqual(['blue', 'yellow']);
	});
});

describe('preguntas_base.csv — señales sonoras', () => {
	it.each([
		['SON-001', 'sound:S', 'maneuver', 'Caigo a estribor'],
		['SON-002', 'sound:SS', 'maneuver', 'Caigo a babor'],
		['SON-003', 'sound:SSS', 'maneuver', 'Estoy dando atrás'],
		['SON-004', 'sound:SSSSS', 'maneuver', 'No entiendo sus intenciones o dudo que maniobre a tiempo'],
		['SON-011', 'sound:LLS', 'maneuver', 'Pretendo alcanzarle por su estribor'],
		['SON-014', 'sound:LSS', 'restricted_visibility', 'Velero, pesquero, sin gobierno'],
		['SON-015', 'sound:L', 'restricted_visibility', 'Buque de propulsión mecánica con arrancada'],
		['SON-016', 'sound:LL', 'restricted_visibility', 'Buque de propulsión mecánica sin arrancada']
	] as const)('%s %s → %s', (_id, code, context, meaning) => {
		const spec = parseVisual(code) as Extract<VisualSpec, { kind: 'sound' }>;
		expect(soundSchedule(spec.pattern).map((b) => (b.long ? 'L' : 'S')).join('')).toBe(spec.pattern);
		const m = SOUND_MEANINGS.find((x) => x.pattern === spec.pattern && x.context === context);
		expect(m?.meaning).toContain(meaning);
	});
});

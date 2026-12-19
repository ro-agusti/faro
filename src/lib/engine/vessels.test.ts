import { describe, expect, it } from 'vitest';
import { arcWidth, isVisibleFrom } from './sectors';
import { VESSELS, visibleLights, type ProjectedLight } from './vessels';
import { VESSEL_KINDS, VIEWS, type VesselKind, type View } from './visual';

/** Colors top to bottom, then left to right: a compact picture of what is seen. */
const colors = (kind: VesselKind, view: View) => visibleLights(kind, view).map((l) => l.color).sort();
const allRound = (kind: VesselKind, view: View) =>
	visibleLights(kind, view)
		.filter((l) => l.sector === 'all_round')
		.sort((a, b) => b.h - a.h)
		.map((l) => l.color);
const bySector = (lights: ProjectedLight[], sector: string) => lights.filter((l) => l.sector === sector);

describe('sectors (regla 21)', () => {
	it('have the RIPA arcs', () => {
		expect(arcWidth('masthead')).toBe(225);
		expect(arcWidth('side_stbd')).toBe(112.5);
		expect(arcWidth('side_port')).toBe(112.5);
		expect(arcWidth('stern')).toBe(135);
		expect(arcWidth('all_round')).toBe(360);
	});

	it('masthead + stern cover the whole horizon without overlap', () => {
		expect(arcWidth('masthead') + arcWidth('stern')).toBe(360);
		expect(isVisibleFrom('masthead', 112.5) && isVisibleFrom('stern', 112.5)).toBe(true); // shared boundary
		expect(isVisibleFrom('masthead', 120)).toBe(false);
	});

	it.each([
		[0, ['masthead', 'side_stbd', 'side_port']],
		[90, ['masthead', 'side_stbd']],
		[180, ['stern']],
		[270, ['masthead', 'side_port']],
		[-90, ['masthead', 'side_port']]
	] as const)('from %i° you see %j', (bearing, expected) => {
		const seen = (['masthead', 'side_stbd', 'side_port', 'stern'] as const).filter((s) => isVisibleFrom(s, bearing));
		expect(seen).toEqual(expected);
	});
});

describe('power-driven vessels', () => {
	it('under 50 m, from the bow: masthead and both sidelights', () => {
		expect(colors('power_lt50', 'bow')).toEqual(['green', 'red', 'white']);
	});

	it('from the stern: only the stern light (LUZ-002)', () => {
		const lights = visibleLights('power_lt50', 'stern');
		expect(lights).toHaveLength(1);
		expect(lights[0]).toMatchObject({ color: 'white', sector: 'stern' });
	});

	it('50 m or more: two masthead lights, the aft one higher', () => {
		const masts = bySector(visibleLights('power_ge50', 'starboard'), 'masthead');
		expect(masts).toHaveLength(2);
		const [fwd, aft] = [...masts].sort((a, b) => b.x - a.x);
		expect(aft.h).toBeGreaterThan(fwd.h);
	});

	it('under 12 m: all-round white instead of masthead and stern', () => {
		expect(colors('power_lt12', 'stern')).toEqual(['white']);
		expect(visibleLights('power_lt12', 'stern')[0].sector).toBe('all_round');
	});

	it('hovercraft adds a flashing yellow all-round light', () => {
		for (const view of VIEWS) {
			expect(visibleLights('hovercraft', view).some((l) => l.color === 'yellow' && l.flashing)).toBe(true);
		}
	});
});

describe('screen projection', () => {
	it('from the bow, green (starboard) is on the left and red on the right', () => {
		const lights = visibleLights('power_lt50', 'bow');
		expect(lights.find((l) => l.color === 'green')!.sx).toBeLessThan(0);
		expect(lights.find((l) => l.color === 'red')!.sx).toBeGreaterThan(0);
	});

	it('from starboard the bow points right, from port it points left', () => {
		const mast = (v: View) => bySector(visibleLights('power_lt50', v), 'masthead')[0].sx;
		const side = (v: View) => visibleLights('power_lt50', v).find((l) => l.sector.startsWith('side'))!.sx;
		expect(mast('starboard')).toBeGreaterThan(side('starboard'));
		expect(mast('port')).toBeLessThan(side('port'));
	});
});

describe('towing', () => {
	it('two masthead lights in line for ≤200 m, three for >200 m', () => {
		expect(bySector(visibleLights('towing_le200', 'bow'), 'masthead')).toHaveLength(2);
		expect(bySector(visibleLights('towing_gt200', 'bow'), 'masthead')).toHaveLength(3);
	});

	it('yellow towing light above the stern light, seen only from astern', () => {
		const stern = visibleLights('towing_le200', 'stern');
		const towing = stern.find((l) => l.sector === 'towing')!;
		expect(towing.color).toBe('yellow');
		expect(towing.h).toBeGreaterThan(stern.find((l) => l.sector === 'stern')!.h);
		expect(visibleLights('towing_le200', 'bow').some((l) => l.sector === 'towing')).toBe(false);
	});

	it('diamond by day only when the tow exceeds 200 m', () => {
		expect(VESSELS.towing_le200.shapes).toEqual([]);
		expect(VESSELS.towing_gt200.shapes).toEqual(['diamond']);
	});
});

describe('sailing', () => {
	it('no masthead light; sidelights and stern only', () => {
		expect(visibleLights('sailing', 'bow').every((l) => l.sector.startsWith('side'))).toBe(true);
		expect(colors('sailing', 'stern')).toEqual(['white']);
	});

	it('tricolor: all lights at the top of the mast', () => {
		for (const view of VIEWS) expect(visibleLights('sailing_tricolor', view).every((l) => l.h === 1)).toBe(true);
	});

	it('motorsailing shows power-driven lights and a cone point down by day', () => {
		expect(colors('motorsailing', 'bow')).toEqual(colors('power_lt50', 'bow'));
		expect(VESSELS.motorsailing.shapes).toEqual(['cone_down']);
	});
});

describe('all-round signals (reglas 26–30)', () => {
	it.each([
		['trawling', ['green', 'white'], ['cone_down', 'cone_up']],
		['fishing', ['red', 'white'], ['cone_down', 'cone_up']],
		['nuc', ['red', 'red'], ['ball', 'ball']],
		['ram', ['red', 'white', 'red'], ['ball', 'diamond', 'ball']],
		['cbd', ['red', 'red', 'red'], ['cylinder']],
		['pilot', ['white', 'red'], []],
		['aground', ['red', 'red', 'white'], ['ball', 'ball', 'ball']] // two reds, plus the lower anchor light forward
	] as const)('%s: %j by night, %j by day', (kind, night, day) => {
		for (const view of VIEWS) expect(allRound(kind, view)).toEqual(night);
		expect(VESSELS[kind].shapes).toEqual(day);
	});

	it('anchored: one white light under 50 m, two from 50 m (forward one higher), one ball', () => {
		expect(colors('anchored_lt50', 'bow')).toEqual(['white']);
		const two = visibleLights('anchored_ge50', 'port');
		expect(two).toHaveLength(2);
		const [fwd, aft] = [...two].sort((a, b) => b.x - a.x);
		expect(fwd.h).toBeGreaterThan(aft.h);
		expect(VESSELS.anchored_ge50.shapes).toEqual(['ball']);
	});

	it('anchored and aground vessels show no sidelights', () => {
		for (const kind of ['anchored_lt50', 'anchored_ge50', 'aground'] as const) {
			for (const view of VIEWS) expect(visibleLights(kind, view).some((l) => l.sector.startsWith('side'))).toBe(false);
		}
	});
});

describe('every vessel', () => {
	it.each(VESSEL_KINDS)('%s shows at least one light from every side', (kind) => {
		for (const view of VIEWS) expect(visibleLights(kind, view).length).toBeGreaterThan(0);
	});
});

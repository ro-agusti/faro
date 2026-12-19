/**
 * Lights and day shapes of each vessel (RIPA, reglas 23–30), as data.
 * Assumption for every vessel under way: making way through the water (con arrancada),
 * so sidelights and stern light are shown; tows and the vessel lengths are noted per case.
 */
import { isVisibleFrom, VIEW_BEARING, type Sector } from './sectors';
import type { LightColor, VesselKind, View } from './visual';

export interface VesselLight {
	color: LightColor;
	sector: Sector;
	/** Along the hull: -1 = stern, 0 = midships, 1 = bow. */
	x: number;
	/** Across: + starboard, - port. */
	y: number;
	/** Height above the hull: 0–1. */
	h: number;
	flashing?: boolean;
}

export type DayShape = 'ball' | 'cone_up' | 'cone_down' | 'diamond' | 'cylinder';

export interface VesselDef {
	lights: VesselLight[];
	/** Top to bottom, on the forward mast. */
	shapes: DayShape[];
	hull: 'ship' | 'sail' | 'small' | 'hovercraft';
	/** Shows the tow behind (towing vessels). */
	tow?: boolean;
}

// Building blocks, reused across vessels
const masthead = (x: number, h: number): VesselLight => ({ color: 'white', sector: 'masthead', x, y: 0, h });
const allRound = (color: LightColor, x: number, h: number, flashing = false): VesselLight => ({
	color, sector: 'all_round', x, y: 0, h, ...(flashing ? { flashing } : {})
});
/** Lights stacked in a vertical line, top first. */
const vertical = (colors: LightColor[], x: number, top: number, step = 0.18) =>
	colors.map((c, i) => allRound(c, x, top - i * step));
const sidelights: VesselLight[] = [
	{ color: 'green', sector: 'side_stbd', x: 0.1, y: 0.35, h: 0.2 },
	{ color: 'red', sector: 'side_port', x: 0.1, y: -0.35, h: 0.2 }
];
const sternLight: VesselLight = { color: 'white', sector: 'stern', x: -0.95, y: 0, h: 0.12 };
const underway = [...sidelights, sternLight];
const powerLights = [masthead(0.45, 0.7), ...underway];
const anchorLight = allRound('white', 0.85, 0.45);

export const VESSELS: Record<VesselKind, VesselDef> = {
	power_lt12: { lights: [allRound('white', 0, 0.6), ...sidelights], shapes: [], hull: 'small' },
	power_lt50: { lights: powerLights, shapes: [], hull: 'ship' },
	power_ge50: { lights: [masthead(0.5, 0.55), masthead(-0.35, 0.85), ...underway], shapes: [], hull: 'ship' },
	hovercraft: { lights: [...powerLights, allRound('yellow', -0.3, 0.5, true)], shapes: [], hull: 'hovercraft' },
	towing_le200: {
		lights: [masthead(0.45, 0.85), masthead(0.45, 0.67), ...underway, { color: 'yellow', sector: 'towing', x: -0.95, y: 0, h: 0.3 }],
		shapes: [],
		hull: 'ship',
		tow: true
	},
	towing_gt200: {
		lights: [
			masthead(0.45, 0.95), masthead(0.45, 0.77), masthead(0.45, 0.59),
			...underway,
			{ color: 'yellow', sector: 'towing', x: -0.95, y: 0, h: 0.3 }
		],
		shapes: ['diamond'],
		hull: 'ship',
		tow: true
	},
	sailing: { lights: underway, shapes: [], hull: 'sail' },
	sailing_tricolor: {
		lights: [
			{ color: 'green', sector: 'side_stbd', x: 0, y: 0.04, h: 1 },
			{ color: 'red', sector: 'side_port', x: 0, y: -0.04, h: 1 },
			{ color: 'white', sector: 'stern', x: 0, y: 0, h: 1 }
		],
		shapes: [],
		hull: 'sail'
	},
	motorsailing: { lights: powerLights, shapes: ['cone_down'], hull: 'sail' },
	trawling: { lights: [...vertical(['green', 'white'], 0.2, 0.8), ...underway], shapes: ['cone_down', 'cone_up'], hull: 'ship' },
	fishing: { lights: [...vertical(['red', 'white'], 0.2, 0.8), ...underway], shapes: ['cone_down', 'cone_up'], hull: 'ship' },
	nuc: { lights: [...vertical(['red', 'red'], 0, 0.8), ...underway], shapes: ['ball', 'ball'], hull: 'ship' },
	ram: { lights: [...vertical(['red', 'white', 'red'], 0, 0.95), masthead(0.55, 0.55), ...underway], shapes: ['ball', 'diamond', 'ball'], hull: 'ship' },
	cbd: { lights: [...vertical(['red', 'red', 'red'], 0, 0.95), masthead(0.55, 0.55), ...underway], shapes: ['cylinder'], hull: 'ship' },
	pilot: { lights: [...vertical(['white', 'red'], 0, 0.8), ...underway], shapes: [], hull: 'small' },
	anchored_lt50: { lights: [anchorLight], shapes: ['ball'], hull: 'ship' },
	anchored_ge50: { lights: [anchorLight, allRound('white', -0.85, 0.25)], shapes: ['ball'], hull: 'ship' },
	aground: { lights: [anchorLight, ...vertical(['red', 'red'], 0, 0.8)], shapes: ['ball', 'ball', 'ball'], hull: 'ship' }
};

export interface ProjectedLight extends VesselLight {
	/** Horizontal position as the observer sees it: -1 = left, 1 = right. */
	sx: number;
}

/**
 * Horizontal screen position for a point of the vessel seen from `view`.
 * From the bow the vessel's starboard is on the observer's left; from the starboard side the bow points right.
 */
export function project(view: View, x: number, y: number): number {
	switch (view) {
		case 'bow':
			return -y;
		case 'stern':
			return y;
		case 'starboard':
			return x;
		case 'port':
			return -x;
	}
}

/** The lights an observer sees from `view`, positioned on their screen. */
export function visibleLights(kind: VesselKind, view: View): ProjectedLight[] {
	const bearing = VIEW_BEARING[view];
	return VESSELS[kind].lights
		.filter((l) => isVisibleFrom(l.sector, bearing))
		.map((l) => ({ ...l, sx: project(view, l.x, l.y) }));
}

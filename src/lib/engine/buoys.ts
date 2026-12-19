/**
 * Balizamiento IALA región B (Argentina): entrando a puerto, rojas a estribor y verdes a babor.
 */
import { formatVisual, type BuoyKind, type LightColor } from './visual';

export type BodyShape = 'can' | 'cone' | 'pillar' | 'sphere';
export type Paint = 'red' | 'green' | 'black' | 'yellow' | 'white' | 'blue';
export type Topmark =
	| 'can'
	| 'cone_up'
	| 'cones_up' // norte
	| 'cones_down' // sur
	| 'cones_apart' // este: bases juntas
	| 'cones_together' // oeste: vértices juntos
	| 'two_balls'
	| 'ball'
	| 'x'
	| 'cross';

export interface BuoyLight {
	rhythm: string;
	periodSec: number;
	colors: LightColor[];
}

export interface BuoyDef {
	shape: BodyShape;
	/** Horizontal bands, top to bottom; or vertical stripes when `stripes` is set. */
	paint: Paint[];
	stripes?: boolean;
	topmark: Topmark;
	topmarkPaint: Paint;
	light: BuoyLight;
}

const light = (rhythm: string, periodSec: number, ...colors: LightColor[]): BuoyLight => ({ rhythm, periodSec, colors });

export const BUOYS: Record<BuoyKind, BuoyDef> = {
	lateral_port: { shape: 'can', paint: ['green'], topmark: 'can', topmarkPaint: 'green', light: light('Fl', 4, 'green') },
	lateral_stbd: { shape: 'cone', paint: ['red'], topmark: 'cone_up', topmarkPaint: 'red', light: light('Fl', 4, 'red') },
	// canal principal a estribor: marca de babor modificada
	preferred_channel_stbd: {
		shape: 'can', paint: ['green', 'red', 'green'], topmark: 'can', topmarkPaint: 'green', light: light('Fl(2+1)', 10, 'green')
	},
	// canal principal a babor: marca de estribor modificada
	preferred_channel_port: {
		shape: 'cone', paint: ['red', 'green', 'red'], topmark: 'cone_up', topmarkPaint: 'red', light: light('Fl(2+1)', 10, 'red')
	},
	cardinal_n: { shape: 'pillar', paint: ['black', 'yellow'], topmark: 'cones_up', topmarkPaint: 'black', light: light('Q', 1, 'white') },
	cardinal_e: { shape: 'pillar', paint: ['black', 'yellow', 'black'], topmark: 'cones_apart', topmarkPaint: 'black', light: light('Q(3)', 10, 'white') },
	cardinal_s: { shape: 'pillar', paint: ['yellow', 'black'], topmark: 'cones_down', topmarkPaint: 'black', light: light('Q(6)+LFl', 15, 'white') },
	cardinal_w: { shape: 'pillar', paint: ['yellow', 'black', 'yellow'], topmark: 'cones_together', topmarkPaint: 'black', light: light('Q(9)', 15, 'white') },
	isolated_danger: { shape: 'pillar', paint: ['black', 'red', 'black'], topmark: 'two_balls', topmarkPaint: 'black', light: light('Fl(2)', 5, 'white') },
	safe_water: { shape: 'sphere', paint: ['red', 'white', 'red', 'white', 'red'], stripes: true, topmark: 'ball', topmarkPaint: 'red', light: light('LFl', 10, 'white') },
	special: { shape: 'pillar', paint: ['yellow'], topmark: 'x', topmarkPaint: 'yellow', light: light('Fl', 5, 'yellow') },
	new_danger: { shape: 'pillar', paint: ['blue', 'yellow', 'blue', 'yellow'], stripes: true, topmark: 'cross', topmarkPaint: 'yellow', light: light('Al', 3, 'blue', 'yellow') }
};

/** The visual code of a buoy's light, e.g. "light:Q(6)+LFl:15:white". */
export function buoyLightCode(kind: BuoyKind): string {
	return formatVisual({ kind: 'light', ...BUOYS[kind].light });
}

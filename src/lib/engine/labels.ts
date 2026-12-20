/** Spanish names shown to students (answers, captions, distractors). */
import { BUOYS, type BodyShape, type Paint, type Topmark } from './buoys';
import { parseRhythm } from './rhythm';
import type { BuoyKind, LightColor, TimeOfDay, VesselKind, View } from './visual';

export const VESSEL_LABEL: Record<VesselKind, string> = {
	power_lt12: 'Propulsión mecánica de menos de 12 m',
	power_lt50: 'Propulsión mecánica de menos de 50 m',
	power_ge50: 'Propulsión mecánica de 50 m o más',
	hovercraft: 'Aerodeslizador',
	towing_le200: 'Remolcando (remolque de 200 m o menos)',
	towing_gt200: 'Remolcando (remolque de más de 200 m)',
	sailing: 'Velero en navegación',
	sailing_tricolor: 'Velero con farol tricolor',
	motorsailing: 'Velero navegando a motor',
	trawling: 'Pescando al arrastre',
	fishing: 'Pescando, pero no al arrastre',
	nuc: 'Sin gobierno',
	ram: 'Con capacidad de maniobra restringida',
	cbd: 'Restringido por su calado',
	pilot: 'En servicio de practicaje',
	anchored_lt50: 'Fondeado (menos de 50 m)',
	anchored_ge50: 'Fondeado (50 m o más)',
	aground: 'Varado'
};

export const BUOY_LABEL: Record<BuoyKind, string> = {
	lateral_port: 'Lateral de babor',
	lateral_stbd: 'Lateral de estribor',
	preferred_channel_stbd: 'Canal preferido a estribor',
	preferred_channel_port: 'Canal preferido a babor',
	cardinal_n: 'Cardinal norte',
	cardinal_e: 'Cardinal este',
	cardinal_s: 'Cardinal sur',
	cardinal_w: 'Cardinal oeste',
	isolated_danger: 'Peligro aislado',
	safe_water: 'Aguas seguras',
	special: 'Especial',
	new_danger: 'Nuevo peligro'
};

export const VIEW_LABEL: Record<View, string> = { bow: 'de proa', stern: 'de popa', port: 'por babor', starboard: 'por estribor' };
export const TIME_LABEL: Record<TimeOfDay, string> = { night: 'de noche', day: 'de día' };

export const COLOR_LABEL: Record<LightColor, string> = {
	white: 'blanca',
	red: 'roja',
	green: 'verde',
	yellow: 'amarilla',
	blue: 'azul'
};

const RHYTHM_NAME = {
	F: 'Fija',
	Fl: 'Destellos',
	LFl: 'Destello largo',
	Q: 'Centelleante',
	VQ: 'Centelleante rápida',
	Oc: 'Ocultaciones',
	Iso: 'Isofase',
	Mo: 'Morse',
	Al: 'Alternativa'
} as const;

/** "Q(6)+LFl", 15, ["white"] → "Centelleante (6) + destello largo, blanca, cada 15 s" */
export function describeLight(rhythm: string, periodSec: number, colors: LightColor[]): string {
	const parts = parseRhythm(rhythm).map((p, i) => {
		const name = i === 0 ? RHYTHM_NAME[p.type] : RHYTHM_NAME[p.type].toLowerCase();
		if (p.type === 'Mo') return `${name} (${p.letter})`;
		if ('groups' in p && p.groups.length) return `${name} (${p.groups.join('+')})`;
		return name;
	});
	const color = colors.map((c) => COLOR_LABEL[c]).join(' y ');
	return parts[0] === RHYTHM_NAME.F ? `${parts[0]}, ${color}` : `${parts.join(' + ')}, ${color}, cada ${periodSec} s`;
}

// ---------- buoys (explorer) ----------

const BODY_LABEL: Record<BodyShape, string> = { can: 'cilíndrica', cone: 'cónica', pillar: 'de castillete o espeque', sphere: 'esférica' };
const PAINT_LABEL: Record<Paint, string> = { red: 'roja', green: 'verde', black: 'negra', yellow: 'amarilla', white: 'blanca', blue: 'azul' };
const TOPMARK_LABEL: Record<Topmark, string> = {
	can: 'un cilindro',
	cone_up: 'un cono con el vértice arriba',
	cones_up: 'dos conos con los vértices arriba',
	cones_down: 'dos conos con los vértices abajo',
	cones_apart: 'dos conos unidos por la base',
	cones_together: 'dos conos unidos por el vértice',
	two_balls: 'dos esferas',
	ball: 'una esfera',
	x: 'una cruz en forma de X',
	cross: 'una cruz vertical'
};

/** What each mark tells the navigator (IALA región B: entering port, red to starboard). */
export const BUOY_MEANING: Record<BuoyKind, string> = {
	lateral_port: 'Borde de babor del canal: entrando a puerto, dejala por babor.',
	lateral_stbd: 'Borde de estribor del canal: entrando a puerto, dejala por estribor.',
	preferred_channel_stbd: 'Bifurcación: el canal principal sigue a estribor. Entrando a puerto, dejala por babor.',
	preferred_channel_port: 'Bifurcación: el canal principal sigue a babor. Entrando a puerto, dejala por estribor.',
	cardinal_n: 'Las aguas navegables están al norte de la marca: pasala por el norte.',
	cardinal_e: 'Las aguas navegables están al este de la marca: pasala por el este.',
	cardinal_s: 'Las aguas navegables están al sur de la marca: pasala por el sur.',
	cardinal_w: 'Las aguas navegables están al oeste de la marca: pasala por el oeste.',
	isolated_danger: 'Peligro de poca extensión con aguas navegables alrededor: no te acerques.',
	safe_water: 'Aguas navegables alrededor: centro del canal o recalada.',
	special: 'Zona o elemento especial (cables, ejercicios, recreación…): consultá la carta.',
	new_danger: 'Peligro nuevo que todavía no figura en las cartas: evitalo como indiquen las otras marcas.'
};

/** "a, b y c" */
const listEs = (items: string[]) => (items.length > 1 ? `${items.slice(0, -1).join(', ')} y ${items.at(-1)}` : items[0]);

/** Shape, colors, topmark and light of a buoy, in Spanish. */
export function describeBuoy(kind: BuoyKind): { shape: string; colors: string; topmark: string; light: string } {
	const b = BUOYS[kind];
	const names = b.paint.map((p) => PAINT_LABEL[p]);
	const colors =
		names.length === 1
			? names[0]
			: b.stripes
				? `${listEs([...new Set(names)])}, en franjas verticales`
				: `${listEs(names)}, en bandas horizontales de arriba hacia abajo`;
	return {
		shape: BODY_LABEL[b.shape],
		colors,
		topmark: `${TOPMARK_LABEL[b.topmark]}, ${PAINT_LABEL[b.topmarkPaint]}`,
		light: describeLight(b.light.rhythm, b.light.periodSec, b.light.colors)
	};
}

// ---------- sounds ----------

/** "LSS" → "— · ·" (S = corta, L = larga), as charts and manuals write it. */
export const soundNotation = (pattern: string) => [...pattern].map((c) => (c === 'L' ? '—' : '·')).join(' ');

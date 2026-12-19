/** Spanish names shown to students (answers, captions, distractors). */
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

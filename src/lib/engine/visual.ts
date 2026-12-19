/**
 * What the engine must render for a question. Stored in questions.visual (jsonb)
 * and written in the CSV as a short code, e.g. "vessel:trawling:bow:night".
 * `parseVisual` / `formatVisual` convert between the two (the importer uses them).
 */
import { lightTimeline, RhythmError } from './rhythm';

export type TimeOfDay = 'night' | 'day';
export type View = 'bow' | 'stern' | 'port' | 'starboard';

export const VESSEL_KINDS = [
	'power_lt12',
	'power_lt50',
	'power_ge50',
	'hovercraft',
	'towing_le200',
	'towing_gt200',
	'sailing',
	'sailing_tricolor',
	'motorsailing',
	'trawling',
	'fishing',
	'nuc',
	'ram',
	'cbd',
	'pilot',
	'anchored_lt50',
	'anchored_ge50',
	'aground'
] as const;
export type VesselKind = (typeof VESSEL_KINDS)[number];

export const BUOY_KINDS = [
	'lateral_port',
	'lateral_stbd',
	'preferred_channel_stbd',
	'preferred_channel_port',
	'cardinal_n',
	'cardinal_e',
	'cardinal_s',
	'cardinal_w',
	'isolated_danger',
	'safe_water',
	'special',
	'new_danger'
] as const;
export type BuoyKind = (typeof BUOY_KINDS)[number];

export const VIEWS = ['bow', 'stern', 'port', 'starboard'] as const;
export const TIMES = ['night', 'day'] as const;

export const LIGHT_COLORS = ['white', 'red', 'green', 'yellow', 'blue'] as const;
export type LightColor = (typeof LIGHT_COLORS)[number];

export type VisualSpec =
	| { kind: 'vessel'; vessel: VesselKind; view: View; time: TimeOfDay }
	| { kind: 'buoy'; buoy: BuoyKind; time: TimeOfDay }
	/** colors has one entry, or several for alternating lights ("Al", e.g. blue+yellow). */
	| { kind: 'light'; rhythm: string; periodSec: number; colors: LightColor[] }
	| { kind: 'sound'; pattern: string }; // "S" = corta (~1 s), "L" = larga (4–6 s)

export class VisualCodeError extends Error {
	constructor(code: string, reason: string) {
		super(`Código visual inválido "${code}": ${reason}`);
		this.name = 'VisualCodeError';
	}
}

function oneOf<T extends string>(list: readonly T[], value: string, code: string, what: string): T {
	if (!(list as readonly string[]).includes(value)) {
		throw new VisualCodeError(code, `${what} desconocido "${value}"`);
	}
	return value as T;
}

/** "vessel:trawling:bow:night" → VisualSpec. Throws VisualCodeError (message in Spanish, shown in the importer). */
export function parseVisual(code: string): VisualSpec {
	const raw = code.trim();
	const [kind, ...parts] = raw.split(':');
	const expect = (n: number) => {
		if (parts.length !== n) throw new VisualCodeError(raw, `se esperaban ${n} partes después de "${kind}"`);
	};
	switch (kind) {
		case 'vessel':
			expect(3);
			return {
				kind,
				vessel: oneOf(VESSEL_KINDS, parts[0], raw, 'buque'),
				view: oneOf(VIEWS, parts[1], raw, 'vista'),
				time: oneOf(TIMES, parts[2], raw, 'momento')
			};
		case 'buoy':
			expect(2);
			return {
				kind,
				buoy: oneOf(BUOY_KINDS, parts[0], raw, 'boya'),
				time: oneOf(TIMES, parts[1], raw, 'momento')
			};
		case 'light': {
			expect(3);
			const periodSec = Number(parts[1]);
			if (!Number.isFinite(periodSec) || periodSec <= 0) {
				throw new VisualCodeError(raw, `período inválido "${parts[1]}"`);
			}
			const colors = parts[2].split('+').map((c) => oneOf(LIGHT_COLORS, c, raw, 'color'));
			try {
				lightTimeline(parts[0], periodSec, colors); // the rhythm must parse and fit in the period
			} catch (e) {
				if (e instanceof RhythmError) throw new VisualCodeError(raw, e.message);
				throw e;
			}
			return { kind, rhythm: parts[0], periodSec, colors };
		}
		case 'sound':
			expect(1);
			if (!/^[SL]+$/.test(parts[0])) throw new VisualCodeError(raw, 'el patrón solo admite S y L');
			return { kind, pattern: parts[0] };
		default:
			throw new VisualCodeError(raw, `tipo desconocido "${kind}"`);
	}
}

export function formatVisual(spec: VisualSpec): string {
	switch (spec.kind) {
		case 'vessel':
			return `vessel:${spec.vessel}:${spec.view}:${spec.time}`;
		case 'buoy':
			return `buoy:${spec.buoy}:${spec.time}`;
		case 'light':
			return `light:${spec.rhythm}:${spec.periodSec}:${spec.colors.join('+')}`;
		case 'sound':
			return `sound:${spec.pattern}`;
	}
}

/**
 * Sound signals (RIPA, reglas 34 y 35). "S" = corta (~1 s), "L" = larga (4–6 s).
 * soundSchedule → blasts in time (pure); audio.ts plays them with Web Audio.
 */

export const SOUND_TIMING = { short: 1, long: 5, gap: 1 } as const; // seconds

export interface Blast {
	start: number;
	duration: number;
	long: boolean;
}

export function soundSchedule(pattern: string): Blast[] {
	if (!/^[SL]+$/.test(pattern)) throw new Error(`Patrón de sonido inválido "${pattern}": solo S y L`);
	const blasts: Blast[] = [];
	let t = 0;
	for (const ch of pattern) {
		const long = ch === 'L';
		const duration = long ? SOUND_TIMING.long : SOUND_TIMING.short;
		blasts.push({ start: t, duration, long });
		t += duration + SOUND_TIMING.gap;
	}
	return blasts;
}

export function soundDuration(pattern: string): number {
	const last = soundSchedule(pattern).at(-1)!;
	return last.start + last.duration;
}

export type SoundContext = 'maneuver' | 'restricted_visibility';

export interface SoundMeaning {
	pattern: string;
	context: SoundContext;
	meaning: string;
}

/** What each pattern means. The same pattern can mean different things by context (e.g. "L"). */
export const SOUND_MEANINGS: SoundMeaning[] = [
	{ pattern: 'S', context: 'maneuver', meaning: 'Caigo a estribor' },
	{ pattern: 'SS', context: 'maneuver', meaning: 'Caigo a babor' },
	{ pattern: 'SSS', context: 'maneuver', meaning: 'Estoy dando atrás' },
	{ pattern: 'SSSSS', context: 'maneuver', meaning: 'No entiendo sus intenciones o dudo que maniobre a tiempo' },
	{ pattern: 'LLS', context: 'maneuver', meaning: 'Pretendo alcanzarle por su estribor' },
	{ pattern: 'LLSS', context: 'maneuver', meaning: 'Pretendo alcanzarle por su babor' },
	{ pattern: 'LSLS', context: 'maneuver', meaning: 'Conformidad del buque alcanzado' },
	{ pattern: 'L', context: 'maneuver', meaning: 'Me acerco a un recodo o zona sin visibilidad del canal' },
	{ pattern: 'L', context: 'restricted_visibility', meaning: 'Buque de propulsión mecánica con arrancada' },
	{ pattern: 'LL', context: 'restricted_visibility', meaning: 'Buque de propulsión mecánica sin arrancada' },
	{
		pattern: 'LSS',
		context: 'restricted_visibility',
		meaning: 'Velero, pesquero, sin gobierno, con maniobra restringida, restringido por su calado o remolcando'
	},
	{ pattern: 'LSSS', context: 'restricted_visibility', meaning: 'Buque remolcado con tripulación' }
];

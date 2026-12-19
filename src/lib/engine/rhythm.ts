/**
 * Light characteristics (ritmos): "Fl(2)", "Q(6)+LFl", "Mo(A)", "Al"…
 * parseRhythm → structure; lightTimeline → on/off segments that fill one period,
 * which the renderer turns into an animation.
 */
import type { LightColor } from './visual';

export type RhythmPart =
	| { type: 'F' }
	| { type: 'Fl' | 'LFl' | 'Q' | 'VQ'; groups: number[] } // [] = single/continuous, [2] = Fl(2), [2,1] = Fl(2+1)
	| { type: 'Oc'; groups: number[] }
	| { type: 'Iso' }
	| { type: 'Mo'; letter: string }
	| { type: 'Al' };

export type Rhythm = RhythmPart[]; // more than one part only for "Q(6)+LFl"

export interface Segment {
	on: boolean;
	duration: number; // seconds
	color?: LightColor; // set when on
}

export class RhythmError extends Error {
	constructor(rhythm: string, reason: string) {
		super(`Ritmo inválido "${rhythm}": ${reason}`);
		this.name = 'RhythmError';
	}
}

/** Durations in seconds, chosen so the animation reads like the real thing. */
export const TIMING = {
	flash: 0.5,
	flashGap: 1, // between flashes of a group
	groupGap: 2, // between groups of a composite group, Fl(2+1)
	longFlash: 2,
	quick: { on: 0.4, cycle: 1 }, // 60 per minute
	veryQuick: { on: 0.2, cycle: 0.5 }, // 120 per minute
	eclipse: 0.5, // Oc(n) eclipses
	morse: { dot: 0.5, dash: 1.5, gap: 0.5 }
} as const;

const MORSE: Record<string, string> = {
	A: '.-', B: '-...', C: '-.-.', D: '-..', E: '.', F: '..-.', G: '--.', H: '....', I: '..',
	J: '.---', K: '-.-', L: '.-..', M: '--', N: '-.', O: '---', P: '.--.', Q: '--.-', R: '.-.',
	S: '...', T: '-', U: '..-', V: '...-', W: '.--', X: '-..-', Y: '-.--', Z: '--..'
};

const PART = /^(F|Fl|LFl|Q|VQ|Oc|Iso|Al|Mo)(?:\(([^)]*)\))?$/;

export function parseRhythm(rhythm: string): Rhythm {
	const parts = rhythm.split('+').reduce<string[]>((acc, piece) => {
		// "Fl(2+1)" was split on its inner "+": glue it back together
		if (acc.length && (acc[acc.length - 1].match(/\(/g)?.length ?? 0) > (acc[acc.length - 1].match(/\)/g)?.length ?? 0)) {
			acc[acc.length - 1] += `+${piece}`;
		} else acc.push(piece);
		return acc;
	}, []);

	const parsed = parts.map((text): RhythmPart => {
		const m = PART.exec(text);
		if (!m) throw new RhythmError(rhythm, `no reconozco "${text}"`);
		const [, type, arg] = m;
		if (type === 'Mo') {
			const letter = (arg ?? '').toUpperCase();
			if (!MORSE[letter]) throw new RhythmError(rhythm, 'Mo necesita una letra, p. ej. Mo(A)');
			return { type, letter };
		}
		if (type === 'F' || type === 'Iso' || type === 'Al') {
			if (arg !== undefined) throw new RhythmError(rhythm, `${type} no lleva grupo`);
			return { type };
		}
		const groups = arg === undefined ? [] : arg.split('+').map(Number);
		if (groups.some((n) => !Number.isInteger(n) || n < 1)) throw new RhythmError(rhythm, `grupo inválido "${arg}"`);
		return { type: type as 'Fl' | 'LFl' | 'Q' | 'VQ' | 'Oc', groups };
	});

	if (parsed.length > 1) {
		const [first, second, ...rest] = parsed;
		const ok =
			rest.length === 0 &&
			(first.type === 'Q' || first.type === 'VQ') &&
			first.groups.length === 1 &&
			second.type === 'LFl' &&
			second.groups.length === 0;
		if (!ok) throw new RhythmError(rhythm, 'la única combinación admitida es Q(n)+LFl o VQ(n)+LFl');
	}
	return parsed;
}

/** One period of the light as on/off segments. Total duration === periodSec. */
export function lightTimeline(rhythm: string, periodSec: number, colors: LightColor[]): Segment[] {
	const parts = parseRhythm(rhythm);
	const [color] = colors;
	const segs: Segment[] = [];
	const on = (duration: number, c: LightColor = color) => segs.push({ on: true, duration, color: c });
	const off = (duration: number) => segs.push({ on: false, duration });
	const flashes = (n: number, flash: number, gap: number) => {
		for (let i = 0; i < n; i++) {
			if (i > 0) off(gap);
			on(flash);
		}
	};

	if (parts[0].type === 'Al' && colors.length < 2) throw new RhythmError(rhythm, 'Al necesita dos colores, p. ej. blue+yellow');
	if (parts[0].type !== 'Al' && colors.length !== 1) throw new RhythmError(rhythm, 'solo Al lleva más de un color');

	for (const [i, part] of parts.entries()) {
		if (i > 0) off(TIMING.flashGap);
		switch (part.type) {
			case 'F':
				on(periodSec);
				break;
			case 'Iso':
				on(periodSec / 2);
				off(periodSec / 2);
				break;
			case 'Al': {
				const slot = periodSec / colors.length;
				for (const c of colors) {
					on((slot * 2) / 3, c);
					off(slot / 3);
				}
				break;
			}
			case 'Mo': {
				const symbols = MORSE[part.letter].split('');
				symbols.forEach((s, j) => {
					if (j > 0) off(TIMING.morse.gap);
					on(s === '.' ? TIMING.morse.dot : TIMING.morse.dash);
				});
				break;
			}
			case 'Oc': {
				const n = part.groups[0] ?? 1;
				const eclipses = n * TIMING.eclipse + (n - 1) * TIMING.flashGap;
				const lit = periodSec - eclipses;
				if (lit <= 0) throw new RhythmError(rhythm, `no entra en ${periodSec} s`);
				if (n === 1) {
					// single occulting: light longer than darkness
					on(periodSec * 0.75);
					off(periodSec * 0.25);
				} else {
					on(lit);
					for (let k = 0; k < n; k++) {
						if (k > 0) on(TIMING.flashGap);
						off(TIMING.eclipse);
					}
				}
				break;
			}
			case 'Q':
			case 'VQ': {
				const t = part.type === 'Q' ? TIMING.quick : TIMING.veryQuick;
				// continuous: as many as fit in the period
				const n = part.groups[0] ?? Math.floor(periodSec / t.cycle);
				flashes(n, t.on, t.cycle - t.on);
				break;
			}
			case 'Fl':
			case 'LFl': {
				const flash = part.type === 'Fl' ? TIMING.flash : TIMING.longFlash;
				const groups = part.groups.length ? part.groups : [1];
				groups.forEach((n, j) => {
					if (j > 0) off(TIMING.groupGap);
					flashes(n, flash, TIMING.flashGap);
				});
				break;
			}
		}
	}

	const used = segs.reduce((s, x) => s + x.duration, 0);
	const rest = round(periodSec - used);
	if (rest < -1e-9) throw new RhythmError(rhythm, `no entra en ${periodSec} s (necesita ${round(used)} s)`);
	if (rest > 0) off(rest);
	return merge(segs);
}

/** Is the light on at time t (seconds, any value: it loops)? Returns the color or null. */
export function lightAt(timeline: Segment[], t: number): LightColor | null {
	const period = timeline.reduce((s, x) => s + x.duration, 0);
	let local = ((t % period) + period) % period;
	for (const seg of timeline) {
		if (local < seg.duration) return seg.on ? (seg.color ?? null) : null;
		local -= seg.duration;
	}
	return null;
}

/** CSS @keyframes steps (offset 0–100 %) for one color of the timeline. */
export function timelineKeyframes(timeline: Segment[], color?: LightColor): { offset: number; on: boolean }[] {
	const period = timeline.reduce((s, x) => s + x.duration, 0);
	const frames: { offset: number; on: boolean }[] = [];
	let t = 0;
	for (const seg of timeline) {
		const lit = seg.on && (color === undefined || seg.color === color);
		frames.push({ offset: round((t / period) * 100), on: lit });
		t += seg.duration;
	}
	return frames;
}

const round = (n: number) => Math.round(n * 1000) / 1000;

function merge(segs: Segment[]): Segment[] {
	const out: Segment[] = [];
	for (const s of segs) {
		const last = out[out.length - 1];
		if (last && last.on === s.on && last.color === s.color) last.duration = round(last.duration + s.duration);
		else out.push({ ...s, duration: round(s.duration) });
	}
	return out;
}

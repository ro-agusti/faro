/**
 * Generates multiple-choice questions from the engine data: infinite questions, from any angle.
 * Distractors never look the same as the answer (same "signature"), so no question is ambiguous.
 */
import { BUOYS, buoyLightCode } from './buoys';
import { BUOY_LABEL, COLOR_LABEL, VESSEL_LABEL, VIEW_LABEL } from './labels';
import { SOUND_MEANINGS, type SoundContext, type SoundMeaning } from './sound';
import { VESSELS, visibleLights, type ProjectedLight } from './vessels';
import { parseVisual, formatVisual, BUOY_KINDS, VESSEL_KINDS, VIEWS, TIMES, type BuoyKind, type VisualSpec, type VesselKind, type View, type TimeOfDay } from './visual';
import type { Sector } from './sectors';

export interface GeneratedQuestion {
	/** item_key for attempts and review_cards (see CLAUDE.md). */
	itemKey: string;
	visual: VisualSpec;
	prompt: string;
	options: string[];
	correctIndex: number;
	explanation: string;
}

export type Rng = () => number;

/** Deterministic RNG (mulberry32), for tests and reproducible exams. */
export function seededRng(seed: number): Rng {
	let a = seed >>> 0;
	return () => {
		a = (a + 0x6d2b79f5) >>> 0;
		let t = a;
		t = Math.imul(t ^ (t >>> 15), t | 1);
		t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

export const pick = <T>(rng: Rng, list: readonly T[]): T => list[Math.floor(rng() * list.length)];

export function shuffle<T>(rng: Rng, list: readonly T[]): T[] {
	const out = [...list];
	for (let i = out.length - 1; i > 0; i--) {
		const j = Math.floor(rng() * (i + 1));
		[out[i], out[j]] = [out[j], out[i]];
	}
	return out;
}

/**
 * Builds the question from an answer and the candidates. Candidates whose signature equals
 * the answer's are dropped (they would look identical). Returns null if fewer than 2 distractors remain.
 */
function choice<T>(
	rng: Rng,
	answer: T,
	candidates: readonly T[],
	signature: (x: T) => string,
	label: (x: T) => string,
	maxOptions = 4
): { options: string[]; correctIndex: number } | null {
	const sig = signature(answer);
	const seen = new Set([label(answer)]);
	const distractors = shuffle(rng, candidates).filter((c) => {
		const l = label(c);
		if (signature(c) === sig || seen.has(l)) return false;
		seen.add(l);
		return true;
	});
	if (distractors.length < 2) return null;
	const options = shuffle(rng, [label(answer), ...distractors.slice(0, maxOptions - 1).map(label)]);
	return { options, correctIndex: options.indexOf(label(answer)) };
}

// ---------- signatures: what the student actually sees ----------

/** Lights grouped in columns (left to right), each column top to bottom. */
export function nightSignature(kind: VesselKind, view: View): string {
	const columns = new Map<number, ProjectedLight[]>();
	for (const l of visibleLights(kind, view)) {
		const key = Math.round(l.sx * 10);
		columns.set(key, [...(columns.get(key) ?? []), l]);
	}
	return [...columns.values()]
		.map((col) => col.sort((a, b) => b.h - a.h).map((l) => l.color + (l.flashing ? '*' : '')).join('/'))
		.sort()
		.join(' ');
}

export function daySignature(kind: VesselKind): string {
	return VESSELS[kind].shapes.join('/');
}

export function vesselSignature(kind: VesselKind, view: View, time: TimeOfDay): string {
	return time === 'night' ? nightSignature(kind, view) : daySignature(kind);
}

// ---------- explanations ----------

const SECTOR_LABEL: Record<Sector, string> = {
	masthead: 'tope',
	side_stbd: 'costado',
	side_port: 'costado',
	stern: 'alcance',
	towing: 'remolque',
	all_round: 'todo horizonte'
};

const SHAPE_LABEL = { ball: 'esfera', cone_up: 'cono con el vértice arriba', cone_down: 'cono con el vértice abajo', diamond: 'bicono', cylinder: 'cilindro' } as const;

export function describeVessel(kind: VesselKind, view: View, time: TimeOfDay): string {
	if (time === 'day') {
		const shapes = VESSELS[kind].shapes.map((s) => SHAPE_LABEL[s]);
		return shapes.length ? `Marca de día (de arriba hacia abajo): ${shapes.join(', ')}.` : 'De día no muestra marcas.';
	}
	const lights = visibleLights(kind, view).map((l) => `${SECTOR_LABEL[l.sector]} ${COLOR_LABEL[l.color]}${l.flashing ? ' destellante' : ''}`);
	return `Visto ${VIEW_LABEL[view]} se ven: ${lights.join(', ')}.`;
}

// ---------- generators ----------

/** Kinds that show something by day (the others have no day signal to ask about). */
const DAY_KINDS = VESSEL_KINDS.filter((k) => VESSELS[k].shapes.length > 0);

// Builders: one question for a fixed target, or null when it would be ambiguous
// (no two distractors that look different). The random generators below retry.

export function buildVesselKindQuestion(rng: Rng, kind: VesselKind, view: View, time: TimeOfDay): GeneratedQuestion | null {
	if (time === 'day' && !DAY_KINDS.includes(kind)) return null;
	const pool = time === 'day' ? DAY_KINDS : VESSEL_KINDS;
	const built = choice(rng, kind, pool, (k) => vesselSignature(k, view, time), (k) => VESSEL_LABEL[k]);
	if (!built) return null;
	const visual: VisualSpec = { kind: 'vessel', vessel: kind, view, time };
	return {
		itemKey: formatVisual(visual),
		visual,
		prompt: time === 'day' ? '¿Qué indica esta marca de día?' : `De noche ves este buque ${VIEW_LABEL[view]}. ¿Qué indican sus luces?`,
		...built,
		explanation: `${VESSEL_LABEL[kind]}. ${describeVessel(kind, view, time)}`
	};
}

export function buildVesselViewQuestion(rng: Rng, kind: VesselKind, view: View): GeneratedQuestion | null {
	const built = choice(rng, view, VIEWS, (v) => nightSignature(kind, v), (v) => `Lo ves ${VIEW_LABEL[v]}`);
	if (!built) return null;
	const visual: VisualSpec = { kind: 'vessel', vessel: kind, view, time: 'night' };
	return {
		itemKey: `${formatVisual(visual)}:view`,
		visual,
		prompt: `Es un buque «${VESSEL_LABEL[kind].toLowerCase()}». ¿Desde dónde lo estás viendo?`,
		...built,
		explanation: describeVessel(kind, view, 'night')
	};
}

export function buildBuoyQuestion(rng: Rng, buoy: BuoyKind, time: TimeOfDay): GeneratedQuestion | null {
	const signature = (b: BuoyKind) => (time === 'night' ? buoyLightCode(b) : b);
	const built = choice(rng, buoy, BUOY_KINDS, signature, (b) => BUOY_LABEL[b]);
	if (!built) return null;
	const visual: VisualSpec = { kind: 'buoy', buoy, time };
	return {
		itemKey: formatVisual(visual),
		visual,
		prompt: time === 'day' ? '¿Qué marca es?' : '¿Qué marca muestra esta luz de noche?',
		...built,
		explanation: `${BUOY_LABEL[buoy]} (región B).`
	};
}

/** A rhythm alone ("light:Q(6)+LFl:15:white") → which mark shows it. */
export function buildLightQuestion(rng: Rng, buoy: BuoyKind): GeneratedQuestion | null {
	const built = choice(rng, buoy, BUOY_KINDS, buoyLightCode, (b) => BUOY_LABEL[b]);
	if (!built) return null;
	const visual = parseVisual(buoyLightCode(buoy));
	const l = BUOYS[buoy].light;
	return {
		itemKey: formatVisual(visual),
		visual,
		prompt: '¿A qué marca corresponde esta luz?',
		...built,
		explanation: `${BUOY_LABEL[buoy]}: ${l.rhythm} cada ${l.periodSec} s.`
	};
}

const SOUND_PROMPT: Record<SoundContext, string> = {
	maneuver: 'Escuchás esta señal de otro buque. ¿Qué significa?',
	restricted_visibility: 'Con visibilidad reducida escuchás esta señal cada 2 minutos. ¿Qué buque es?'
};

export function buildSoundQuestion(rng: Rng, answer: SoundMeaning): GeneratedQuestion | null {
	const pool = SOUND_MEANINGS.filter((m) => m.context === answer.context);
	const built = choice(rng, answer, pool, (m) => m.pattern, (m) => m.meaning);
	if (!built) return null;
	const visual: VisualSpec = { kind: 'sound', pattern: answer.pattern };
	return {
		itemKey: `${formatVisual(visual)}:${answer.context}`,
		visual,
		prompt: SOUND_PROMPT[answer.context],
		...built,
		explanation: `${answer.pattern.replace(/S/g, '·').replace(/L/g, '—')}: ${answer.meaning}.`
	};
}

// Random generators

/** Retries `build` until it gives a question (every family has many valid targets). */
function retry(build: () => GeneratedQuestion | null): GeneratedQuestion {
	for (let i = 0; i < 1000; i++) {
		const q = build();
		if (q) return q;
	}
	throw new Error('No se pudo generar una pregunta sin ambigüedad');
}

export function vesselKindQuestion(rng: Rng, time: TimeOfDay = pick(rng, TIMES)): GeneratedQuestion {
	return retry(() =>
		buildVesselKindQuestion(rng, pick(rng, time === 'day' ? DAY_KINDS : VESSEL_KINDS), time === 'day' ? 'port' : pick(rng, VIEWS), time)
	);
}

/** "¿Desde dónde lo estás viendo?" — the same vessel at night, from different sides. */
export function vesselViewQuestion(rng: Rng): GeneratedQuestion {
	return retry(() => buildVesselViewQuestion(rng, pick(rng, VESSEL_KINDS), pick(rng, VIEWS)));
}

export function buoyQuestion(rng: Rng, time: TimeOfDay = pick(rng, TIMES)): GeneratedQuestion {
	return retry(() => buildBuoyQuestion(rng, pick(rng, BUOY_KINDS), time));
}

export function lightQuestion(rng: Rng): GeneratedQuestion {
	return retry(() => buildLightQuestion(rng, pick(rng, BUOY_KINDS)));
}

export function soundQuestion(rng: Rng): GeneratedQuestion {
	return retry(() => buildSoundQuestion(rng, pick(rng, SOUND_MEANINGS)));
}

export const QUESTION_FAMILIES = ['vessel', 'vessel_view', 'buoy', 'light', 'sound'] as const;
export type QuestionFamily = (typeof QUESTION_FAMILIES)[number];

const GENERATORS: Record<QuestionFamily, (rng: Rng) => GeneratedQuestion> = {
	vessel: (rng) => vesselKindQuestion(rng),
	vessel_view: vesselViewQuestion,
	buoy: (rng) => buoyQuestion(rng),
	light: lightQuestion,
	sound: soundQuestion
};

export function generateQuestion(rng: Rng, family: QuestionFamily = pick(rng, QUESTION_FAMILIES)): GeneratedQuestion {
	return GENERATORS[family](rng);
}

/** Which family an engine item key belongs to ("vessel:nuc:bow:night:view" → vessel_view). */
export function familyOfItemKey(itemKey: string): QuestionFamily | null {
	const [kind] = itemKey.split(':');
	if (kind === 'vessel') return itemKey.endsWith(':view') ? 'vessel_view' : 'vessel';
	if (kind === 'buoy' || kind === 'light' || kind === 'sound') return kind;
	return null;
}

/**
 * Rebuilds a question from its item key (for spaced repetition and "repaso de errores").
 * Options are reshuffled; the target is the same. Null if the key is not an engine key or no longer valid.
 */
export function questionForItemKey(rng: Rng, itemKey: string): GeneratedQuestion | null {
	const family = familyOfItemKey(itemKey);
	try {
		switch (family) {
			case 'vessel':
			case 'vessel_view': {
				const spec = parseVisual(family === 'vessel_view' ? itemKey.slice(0, -':view'.length) : itemKey);
				if (spec.kind !== 'vessel') return null;
				return family === 'vessel'
					? buildVesselKindQuestion(rng, spec.vessel, spec.view, spec.time)
					: buildVesselViewQuestion(rng, spec.vessel, spec.view);
			}
			case 'buoy': {
				const spec = parseVisual(itemKey);
				return spec.kind === 'buoy' ? buildBuoyQuestion(rng, spec.buoy, spec.time) : null;
			}
			case 'light': {
				const buoy = BUOY_KINDS.find((b) => buoyLightCode(b) === itemKey);
				return buoy ? buildLightQuestion(rng, buoy) : null;
			}
			case 'sound': {
				const [, pattern, context] = itemKey.split(':');
				const meaning = SOUND_MEANINGS.find((m) => m.pattern === pattern && m.context === context);
				return meaning ? buildSoundQuestion(rng, meaning) : null;
			}
			default:
				return null;
		}
	} catch {
		return null; // malformed key
	}
}

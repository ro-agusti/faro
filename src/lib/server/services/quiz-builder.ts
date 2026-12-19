/**
 * Picks the questions of an exam or practice: per subject (exam_configs.distribution), mixing
 * bank questions and engine-generated ones, without repeats, in random order, options shuffled.
 * Pure: quiz-pool.ts loads the inputs from the database.
 */
import { generateQuestion, pick, seededRng, shuffle, type QuestionFamily, type Rng } from '$lib/engine/questions';
import { itemFromGenerated, shuffleOptions, type QuizItem } from '$lib/quiz/item';
import { slugify } from './question-csv';

/** A bank question ready to show, with the subject (materia) of its topic. */
export interface PoolItem {
	item: QuizItem;
	subject: string | null;
}

/** An engine family and the topic its questions belong to (null topic: not in the topics table yet). */
export interface EngineSource {
	family: QuestionFamily;
	topicId: string | null;
	subject: string | null;
}

export interface QuizSpec {
	count: number;
	/** subject → number of questions. Empty: any subject. Keys match subjects case- and accent-insensitively. */
	distribution?: Record<string, number>;
	/** Share of each subject that comes from the engine when the subject has an engine family. */
	engineShare?: number;
	/** Fill up to `count` from any subject when the distribution falls short (default true). */
	fillRest?: boolean;
}

export const DEFAULT_ENGINE_SHARE = 0.5;
const ENGINE_TRIES = 30; // per question, to find one not used yet

export function randomRng(): Rng {
	return seededRng(crypto.getRandomValues(new Uint32Array(1))[0]);
}

const subjectKey = (s: string | null) => (s ? slugify(s) : '');

export function buildQuiz(rng: Rng, bank: PoolItem[], engine: EngineSource[], spec: QuizSpec): QuizItem[] {
	const share = spec.engineShare ?? DEFAULT_ENGINE_SHARE;
	const used = new Set<string>();
	const out: QuizItem[] = [];
	const shuffledBank = shuffle(rng, bank);

	const bankIn = (key: string | null) =>
		shuffledBank.filter((p) => !used.has(p.item.itemKey) && (key === null || subjectKey(p.subject) === key));
	const enginesIn = (key: string | null) => (key === null ? engine : engine.filter((e) => subjectKey(e.subject) === key));

	function takeBank(key: string | null, n: number): number {
		const taken = bankIn(key).slice(0, Math.max(0, n));
		for (const p of taken) {
			used.add(p.item.itemKey);
			out.push(shuffleOptions(rng, p.item));
		}
		return taken.length;
	}

	function takeEngine(sources: EngineSource[], n: number): number {
		let taken = 0;
		for (let i = 0; i < n && sources.length; i++) {
			for (let t = 0; t < ENGINE_TRIES; t++) {
				const src = pick(rng, sources);
				const q = generateQuestion(rng, src.family);
				if (used.has(q.itemKey)) continue;
				used.add(q.itemKey);
				out.push(itemFromGenerated(q, src.topicId));
				taken++;
				break;
			}
		}
		return taken;
	}

	/** Up to n questions of a subject (null = any): the engine share first, the bank, then the engine again if the bank ran out. */
	function fill(key: string | null, n: number) {
		const sources = enginesIn(key);
		const fromEngine = sources.length ? Math.round(n * share) : 0;
		let got = takeEngine(sources, fromEngine);
		got += takeBank(key, n - got);
		got += takeEngine(sources, n - got);
	}

	for (const [subject, n] of Object.entries(spec.distribution ?? {})) {
		const room = spec.count - out.length;
		if (n > 0 && room > 0) fill(slugify(subject), Math.min(n, room));
	}
	if (out.length < spec.count && (spec.fillRest ?? true)) fill(null, spec.count - out.length);

	return shuffle(rng, out);
}

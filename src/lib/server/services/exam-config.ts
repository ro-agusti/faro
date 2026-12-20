import { eq } from 'drizzle-orm';
import type { Db } from '$lib/server/db';
import { examConfigs, type Category } from '$lib/server/db/schema';

export type ExamConfig = typeof examConfigs.$inferSelect;

/** Test values until the school confirms the real format (CLAUDE.md, "Simulacro"). */
export const DEFAULT_EXAM: Omit<ExamConfig, 'category'> = {
	questionCount: 40,
	timeLimitMin: 60,
	passPercent: 70,
	distribution: {}
};

export async function getExamConfig(db: Db, category: Category): Promise<ExamConfig> {
	const row = await db.query.examConfigs.findFirst({ where: eq(examConfigs.category, category) });
	return row ?? { category, ...DEFAULT_EXAM };
}

export class ExamConfigError extends Error {}

export const LIMITS = {
	questionCount: [1, 200],
	timeLimitMin: [1, 300],
	passPercent: [1, 100]
} as const;

const LIMIT_LABEL = { questionCount: 'La cantidad de preguntas', timeLimitMin: 'El tiempo', passPercent: 'El porcentaje para aprobar' };

/**
 * Form → config. Distribution comes as "dist:<subject>" fields; empty or 0 means "not fixed".
 * The distribution may add up to less than the question count (the rest is drawn from any subject), not more.
 */
export function parseExamConfigForm(category: Category, form: FormData): ExamConfig {
	const int = (key: keyof typeof LIMITS) => {
		const n = Number(form.get(key));
		const [min, max] = LIMITS[key];
		if (!Number.isInteger(n) || n < min || n > max) throw new ExamConfigError(`${LIMIT_LABEL[key]} tiene que ser un número entero entre ${min} y ${max}.`);
		return n;
	};
	const questionCount = int('questionCount');
	const distribution: Record<string, number> = {};
	for (const [key, value] of form.entries()) {
		if (!key.startsWith('dist:') || String(value).trim() === '') continue;
		const n = Number(value);
		const subject = key.slice('dist:'.length);
		if (!Number.isInteger(n) || n < 0) throw new ExamConfigError(`La cantidad de "${subject}" tiene que ser un número entero.`);
		if (n > 0) distribution[subject] = n;
	}
	const sum = Object.values(distribution).reduce((a, b) => a + b, 0);
	if (sum > questionCount) throw new ExamConfigError(`La distribución suma ${sum} preguntas y el examen tiene ${questionCount}.`);
	return { category, questionCount, timeLimitMin: int('timeLimitMin'), passPercent: int('passPercent'), distribution };
}

export async function saveExamConfig(db: Db, config: ExamConfig): Promise<void> {
	await db.insert(examConfigs).values(config).onConflictDoUpdate({ target: examConfigs.category, set: config });
}

/** Whether the category uses a saved config or the test defaults. */
export async function hasSavedConfig(db: Db, category: Category): Promise<boolean> {
	return !!(await db.query.examConfigs.findFirst({ where: eq(examConfigs.category, category) }));
}

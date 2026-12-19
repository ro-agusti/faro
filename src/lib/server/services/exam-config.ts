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

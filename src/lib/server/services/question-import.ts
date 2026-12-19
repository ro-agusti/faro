/**
 * Question CSV import: preview, import, archive a whole load.
 * The plan is computed by question-csv.ts; here we only read and write the database.
 */
import { and, count, desc, eq, inArray, isNull, sql } from 'drizzle-orm';
import type { Db } from '$lib/server/db';
import { importBatches, profiles, questions, topics } from '$lib/server/db/schema';
import {
	parseQuestionCsv,
	planImport,
	slugify,
	type ExistingQuestion,
	type ImportPlan,
	type QuestionDraft
} from './question-csv';

type Tx = Parameters<Parameters<Db['transaction']>[0]>[0];
type Reader = Db | Tx;

async function loadExisting(db: Reader, externalIds: string[]): Promise<ExistingQuestion[]> {
	if (externalIds.length === 0) return [];
	const rows = await db
		.select()
		.from(questions)
		.where(inArray(questions.externalId, externalIds));
	return rows.map((q) => ({
		id: q.id,
		topicId: q.topicId,
		archived: q.archivedAt !== null,
		externalId: q.externalId!,
		type: q.type,
		prompt: q.prompt,
		options: q.options,
		correctIndex: q.correctIndex,
		answerValue: q.answerValue,
		tolerance: q.tolerance,
		unit: q.unit,
		explanation: q.explanation,
		visual: q.visual
	}));
}

async function plan(db: Reader, text: string): Promise<ImportPlan> {
	const parsed = parseQuestionCsv(text);
	const ids = parsed.rows.map((r) => r.externalId).filter(Boolean);
	const [existing, allTopics] = await Promise.all([
		loadExisting(db, ids),
		db.select({ id: topics.id, name: topics.name, slug: topics.slug }).from(topics)
	]);
	return planImport(parsed, existing, allTopics);
}

/** What the import would do, without writing anything. */
export function previewImport(db: Db, text: string): Promise<ImportPlan> {
	return plan(db, text);
}

export interface ImportResult {
	batchId: string | null;
	plan: ImportPlan;
}

const draftColumns = (d: QuestionDraft) => ({
	type: d.type,
	prompt: d.prompt,
	options: d.options,
	correctIndex: d.correctIndex,
	answerValue: d.answerValue,
	tolerance: d.tolerance,
	unit: d.unit,
	explanation: d.explanation,
	visual: d.visual
});

/**
 * Imports the valid rows (rows with errors are skipped) in one transaction.
 * The plan is recomputed here, so what was previewed can't be tampered with or go stale.
 * Creates missing topics; updates (and un-archives) questions whose codigo already exists.
 */
export function commitImport(db: Db, input: { text: string; filename: string; userId: string }): Promise<ImportResult> {
	return db.transaction(async (tx) => {
		const result = await plan(tx, input.text);
		const toWrite = result.rows.filter((r) => r.status === 'create' || r.status === 'update');
		if (result.fileErrors.length || toWrite.length === 0) return { batchId: null, plan: result };

		// topics: create the missing ones, then map every key to an id
		if (result.newTopics.length) {
			await tx
				.insert(topics)
				.values(result.newTopics.map((name) => ({ name, slug: slugify(name), subject: name })))
				.onConflictDoNothing({ target: topics.slug });
		}
		const topicIdByKey = new Map<string, string>();
		for (const t of await tx.select({ id: topics.id, name: topics.name, slug: topics.slug }).from(topics)) {
			topicIdByKey.set(slugify(t.name), t.id);
			topicIdByKey.set(t.slug, t.id);
		}

		const [batch] = await tx
			.insert(importBatches)
			.values({ filename: input.filename, importedBy: input.userId, rowCount: toWrite.length })
			.returning({ id: importBatches.id });

		const creates = toWrite.filter((r) => r.status === 'create');
		if (creates.length) {
			await tx.insert(questions).values(
				creates.map((r) => ({
					...draftColumns(r.draft!),
					topicId: topicIdByKey.get(r.topicKey!)!,
					externalId: r.externalId,
					source: 'csv' as const,
					importBatchId: batch.id
				}))
			);
		}
		for (const r of toWrite.filter((r) => r.status === 'update')) {
			await tx
				.update(questions)
				.set({
					...draftColumns(r.draft!),
					topicId: topicIdByKey.get(r.topicKey!)!,
					importBatchId: batch.id,
					archivedAt: null
				})
				.where(eq(questions.id, r.existingId!));
		}
		return { batchId: batch.id, plan: result };
	});
}

/** Archives every active question of a load (they stay in the students' history). */
export async function archiveBatch(db: Db, batchId: string): Promise<number> {
	const archived = await db
		.update(questions)
		.set({ archivedAt: new Date() })
		.where(and(eq(questions.importBatchId, batchId), isNull(questions.archivedAt)))
		.returning({ id: questions.id });
	return archived.length;
}

export interface BatchSummary {
	id: string;
	filename: string;
	createdAt: Date;
	rowCount: number;
	/** Questions of this load that are still active (not archived, not moved to a later load). */
	activeCount: number;
	importedBy: string | null;
}

export async function listBatches(db: Db, limit = 20): Promise<BatchSummary[]> {
	return db
		.select({
			id: importBatches.id,
			filename: importBatches.filename,
			createdAt: importBatches.createdAt,
			rowCount: importBatches.rowCount,
			activeCount: sql<number>`(
				select ${count()} from ${questions}
				where ${questions.importBatchId} = ${importBatches.id} and ${questions.archivedAt} is null
			)`.mapWith(Number),
			importedBy: profiles.email
		})
		.from(importBatches)
		.leftJoin(profiles, eq(profiles.id, importBatches.importedBy))
		.orderBy(desc(importBatches.createdAt))
		.limit(limit);
}

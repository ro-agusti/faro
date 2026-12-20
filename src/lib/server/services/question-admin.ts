/**
 * Question management in the instructor panel: list, create, edit, archive.
 * The form uses the CSV column names, so validation is the same as the importer's.
 * Questions are never deleted (archived_at), to keep the students' history.
 */
import { and, asc, count, desc, eq, ilike, isNotNull, isNull, ne, or, type SQL } from 'drizzle-orm';
import { formatVisual } from '$lib/engine/visual';
import type { Db } from '$lib/server/db';
import { questions, topics } from '$lib/server/db/schema';
import { CSV_COLUMNS, validateQuestionFields, type CsvColumn, type QuestionType } from './question-csv';

export type QuestionRow = typeof questions.$inferSelect;
export type QuestionFields = Record<CsvColumn, string>;

export const PAGE_SIZE = 50;
const LETTERS = ['A', 'B', 'C', 'D'];

export interface QuestionFilter {
	topicId?: string | null;
	type?: QuestionType | null;
	status?: 'active' | 'archived';
	search?: string | null;
	page?: number; // 1-based
}

export async function listQuestions(db: Db, filter: QuestionFilter) {
	const where: SQL[] = [filter.status === 'archived' ? isNotNull(questions.archivedAt) : isNull(questions.archivedAt)];
	if (filter.topicId) where.push(eq(questions.topicId, filter.topicId));
	if (filter.type) where.push(eq(questions.type, filter.type));
	const q = filter.search?.trim();
	if (q) {
		const like = `%${q.replace(/[%_\\]/g, (c) => `\\${c}`)}%`;
		where.push(or(ilike(questions.prompt, like), ilike(questions.externalId, like))!);
	}
	const page = Math.max(1, filter.page ?? 1);
	const [rows, [{ total }]] = await Promise.all([
		db
			.select({
				id: questions.id,
				externalId: questions.externalId,
				prompt: questions.prompt,
				type: questions.type,
				visual: questions.visual,
				source: questions.source,
				archivedAt: questions.archivedAt,
				topicName: topics.name
			})
			.from(questions)
			.innerJoin(topics, eq(topics.id, questions.topicId))
			.where(and(...where))
			.orderBy(asc(topics.name), asc(questions.externalId), desc(questions.createdAt))
			.limit(PAGE_SIZE)
			.offset((page - 1) * PAGE_SIZE),
		db.select({ total: count() }).from(questions).where(and(...where))
	]);
	return { rows, total, page, pages: Math.max(1, Math.ceil(total / PAGE_SIZE)) };
}

export function getQuestion(db: Db, id: string) {
	return db.query.questions.findFirst({ where: eq(questions.id, id) });
}

/** A stored question as form values (the inverse of validateQuestionFields). */
export function questionToFields(q: QuestionRow, topicName: string): QuestionFields {
	const opts = q.options ?? [];
	const fields = Object.fromEntries(CSV_COLUMNS.map((c) => [c, ''])) as QuestionFields;
	return {
		...fields,
		codigo: q.externalId ?? '',
		pregunta: q.prompt,
		opcion_a: opts[0] ?? '',
		opcion_b: opts[1] ?? '',
		opcion_c: opts[2] ?? '',
		opcion_d: opts[3] ?? '',
		correcta: q.correctIndex !== null ? (LETTERS[q.correctIndex] ?? '') : '',
		tema: topicName,
		tipo: q.type,
		respuesta: q.answerValue !== null ? String(Number(q.answerValue)) : '',
		tolerancia: q.tolerance !== null ? String(Number(q.tolerance)) : '',
		unidad: q.unit ?? '',
		explicacion: q.explanation ?? '',
		visual: q.visual ? formatVisual(q.visual) : ''
	};
}

/** Form → fields: the topic comes as an id (select), validation wants its name. */
export function fieldsFromForm(form: FormData, topicName: string): QuestionFields {
	const fields = Object.fromEntries(CSV_COLUMNS.map((c) => [c, String(form.get(c) ?? '')])) as QuestionFields;
	return { ...fields, tema: topicName };
}

export type SaveResult = { ok: true; id: string } | { ok: false; errors: string[] };

/** Creates (no id) or updates a question. Manual questions may have no code. */
export async function saveQuestion(db: Db, input: { id?: string; topicId: string; fields: QuestionFields }): Promise<SaveResult> {
	const topic = await db.query.topics.findFirst({ where: eq(topics.id, input.topicId) });
	if (!topic) return { ok: false, errors: ['Elegí un tema.'] };
	const row = validateQuestionFields({ ...input.fields, tema: topic.name });
	if (!row.draft) return { ok: false, errors: row.errors };
	const d = row.draft;

	const externalId = d.externalId || null;
	if (externalId) {
		const clash = await db.query.questions.findFirst({
			where: and(eq(questions.externalId, externalId), input.id ? ne(questions.id, input.id) : undefined)
		});
		if (clash) return { ok: false, errors: [`Ya hay otra pregunta con el código ${externalId}.`] };
	}

	const values = {
		topicId: topic.id,
		externalId,
		type: d.type,
		prompt: d.prompt,
		options: d.options,
		correctIndex: d.correctIndex,
		answerValue: d.answerValue,
		tolerance: d.tolerance,
		unit: d.unit,
		explanation: d.explanation,
		visual: d.visual
	};
	if (input.id) {
		await db.update(questions).set(values).where(eq(questions.id, input.id));
		return { ok: true, id: input.id };
	}
	const [created] = await db.insert(questions).values({ ...values, source: 'manual' }).returning({ id: questions.id });
	return { ok: true, id: created.id };
}

export async function setArchived(db: Db, id: string, archived: boolean): Promise<void> {
	await db.update(questions).set({ archivedAt: archived ? new Date() : null }).where(eq(questions.id, id));
}

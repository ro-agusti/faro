/**
 * Question CSV → validated drafts → import plan (create / update / unchanged / error).
 * Pure functions (no DB): question-import.ts loads what exists and writes the plan.
 * Format: see "CSV de preguntas" in CLAUDE.md.
 */
import { formatVisual, parseVisual, VisualCodeError, type VisualSpec } from '$lib/engine/visual';
import { parseDecimal } from '$lib/numbers';
import { CsvError, parseCsv } from './csv';

export const CSV_COLUMNS = [
	'codigo', 'pregunta', 'opcion_a', 'opcion_b', 'opcion_c', 'opcion_d', 'correcta',
	'tema', 'tipo', 'respuesta', 'tolerancia', 'unidad', 'explicacion', 'visual'
] as const;
export type CsvColumn = (typeof CSV_COLUMNS)[number];
type Column = CsvColumn;
const REQUIRED: Column[] = ['codigo', 'pregunta', 'tema'];
const OPTION_COLUMNS = ['opcion_a', 'opcion_b', 'opcion_c', 'opcion_d'] as const;
const LETTERS = ['A', 'B', 'C', 'D'];
const QUESTION_TYPES = ['choice', 'numeric', 'paper'] as const;

export const MAX_ROWS = 2000;

export type QuestionType = (typeof QUESTION_TYPES)[number];

/** What a CSV row writes to `questions` (topic still by name). */
export interface QuestionDraft {
	externalId: string;
	topicName: string;
	type: QuestionType;
	prompt: string;
	options: string[] | null;
	correctIndex: number | null;
	answerValue: string | null;
	tolerance: string | null;
	unit: string | null;
	explanation: string | null;
	visual: VisualSpec | null;
}

export interface CsvRow {
	line: number;
	externalId: string;
	draft: QuestionDraft | null; // null when the row has errors
	errors: string[];
	warnings: string[];
}

export interface ParsedQuestionCsv {
	fileErrors: string[];
	rows: CsvRow[];
}

/** "1,5" or "1.5" → "1.5" (as stored in numeric columns); null if not a number. */
export function parseNumber(raw: string): string | null {
	const n = parseDecimal(raw);
	return n === null ? null : String(n);
}

const clean = (s: string | undefined) => (s ?? '').trim();
const orNull = (s: string) => (s === '' ? null : s);

export function parseQuestionCsv(text: string): ParsedQuestionCsv {
	let records;
	try {
		records = parseCsv(text);
	} catch (e) {
		if (e instanceof CsvError) return { fileErrors: [e.message], rows: [] };
		throw e;
	}
	if (records.length === 0) return { fileErrors: ['El archivo está vacío.'], rows: [] };

	const [header, ...body] = records;
	const names = header.cells.map((h) => h.trim().toLowerCase());
	const fileErrors: string[] = [];
	const missing = REQUIRED.filter((c) => !names.includes(c));
	if (missing.length) fileErrors.push(`Faltan columnas: ${missing.join(', ')}.`);
	const unknown = names.filter((n) => n && !(CSV_COLUMNS as readonly string[]).includes(n));
	if (unknown.length) fileErrors.push(`Columnas desconocidas: ${unknown.join(', ')}. Revisá que se llamen como en la plantilla.`);
	if (body.length > MAX_ROWS) fileErrors.push(`El archivo tiene ${body.length} filas: el máximo es ${MAX_ROWS}. Dividilo en partes.`);
	if (fileErrors.length) return { fileErrors, rows: [] };

	const index = new Map(names.map((n, i) => [n, i]));
	const seen = new Map<string, number>(); // codigo → first line
	const rows = body.map((rec) => {
		const get = (c: Column) => clean(rec.cells[index.get(c) ?? -1]);
		const row = parseRow(get, rec.line);
		if (row.externalId) {
			const first = seen.get(row.externalId);
			if (first !== undefined) {
				row.errors.push(`El código ${row.externalId} ya aparece en la línea ${first}.`);
				row.draft = null;
			} else seen.set(row.externalId, rec.line);
		}
		return row;
	});
	return { fileErrors: [], rows };
}

function parseRow(get: (c: Column) => string, line: number, requireCode = true): CsvRow {
	const errors: string[] = [];
	const warnings: string[] = [];
	const externalId = get('codigo');
	const prompt = get('pregunta');
	const topicName = get('tema');
	const typeRaw = get('tipo').toLowerCase() || 'choice';

	if (!externalId && requireCode) errors.push('Falta el código.');
	if (!prompt) errors.push('Falta la pregunta.');
	if (!topicName) errors.push('Falta el tema.');
	const type = (QUESTION_TYPES as readonly string[]).includes(typeRaw) ? (typeRaw as QuestionType) : null;
	if (!type) errors.push(`Tipo desconocido "${get('tipo')}": usá choice, numeric o paper (o dejalo vacío).`);

	let visual: VisualSpec | null = null;
	if (get('visual')) {
		try {
			visual = parseVisual(get('visual'));
		} catch (e) {
			if (!(e instanceof VisualCodeError)) throw e;
			errors.push(e.message + '.');
		}
	}

	const cells = OPTION_COLUMNS.map(get);
	const filled = cells.filter(Boolean);
	let options: string[] | null = null;
	let correctIndex: number | null = null;
	let answerValue: string | null = null;
	let tolerance: string | null = null;
	const unit = orNull(get('unidad'));

	if (type === 'choice') {
		const lastFilled = cells.findLastIndex(Boolean);
		if (filled.length < 2) errors.push('Una pregunta choice necesita al menos dos opciones.');
		else if (cells.slice(0, lastFilled).some((c) => !c)) errors.push('Hay una opción vacía en el medio: completalas en orden desde la A.');
		else options = filled;
		const letter = get('correcta').toUpperCase();
		const idx = LETTERS.indexOf(letter);
		if (!letter) errors.push('Falta la respuesta correcta (columna correcta: A, B, C o D).');
		else if (idx === -1) errors.push(`Respuesta correcta inválida "${get('correcta')}": usá A, B, C o D.`);
		else if (options && idx >= options.length) errors.push(`La correcta es ${letter} pero la opción ${letter} está vacía.`);
		else correctIndex = idx;
		if (get('respuesta')) warnings.push('Es choice: se ignora la columna respuesta.');
	} else if (type) {
		if (filled.length) warnings.push(`Es ${type}: se ignoran las opciones.`);
		if (get('correcta')) warnings.push(`Es ${type}: se ignora la columna correcta.`);
	}

	if (type === 'numeric') {
		answerValue = parseNumber(get('respuesta'));
		if (!get('respuesta')) errors.push('Una pregunta numeric necesita la respuesta (columna respuesta).');
		else if (answerValue === null) errors.push(`La respuesta "${get('respuesta')}" no es un número.`);
		if (get('tolerancia')) {
			tolerance = parseNumber(get('tolerancia'));
			if (tolerance === null || Number(tolerance) < 0) {
				errors.push(`La tolerancia "${get('tolerancia')}" tiene que ser un número mayor o igual a 0.`);
				tolerance = null;
			}
		} else tolerance = '0';
	} else if (type && get('tolerancia')) warnings.push(`Es ${type}: se ignora la tolerancia.`);

	if (type === 'paper' && get('respuesta')) warnings.push('Es paper: la respuesta no se muestra ni se corrige.');

	const ok = errors.length === 0;
	return {
		line,
		externalId,
		errors,
		warnings,
		draft: ok
			? {
					externalId,
					topicName,
					type: type!,
					prompt,
					options,
					correctIndex,
					answerValue,
					tolerance,
					unit: type === 'choice' ? null : unit,
					explanation: orNull(get('explicacion')),
					visual
				}
			: null
	};
}

/**
 * The same validation for a question typed in the instructor panel (fields named like the CSV columns).
 * The code is optional there: manual questions don't need one.
 */
export function validateQuestionFields(fields: Partial<Record<Column, string>>): CsvRow {
	return parseRow((c) => clean(fields[c]), 0, false);
}

// ---------------------------------------------------------------------------
// Plan: compare drafts with what is already in the database
// ---------------------------------------------------------------------------

/** "Señales sonoras" → "senales-sonoras". Topics match by this key. */
export function slugify(name: string): string {
	return name
		.normalize('NFD')
		.replace(/[̀-ͯ]/g, '')
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-|-$/g, '');
}

export interface ExistingQuestion extends Omit<QuestionDraft, 'topicName'> {
	id: string;
	topicId: string;
	archived: boolean;
}

export interface ExistingTopic {
	id: string;
	name: string;
	slug: string;
}

export type RowStatus = 'create' | 'update' | 'unchanged' | 'error';

export interface PlannedRow extends CsvRow {
	status: RowStatus;
	/** Fields that change, in Spanish (for the preview). */
	changes: string[];
	/** The question was archived and the import brings it back. */
	restores: boolean;
	existingId: string | null;
	topicKey: string | null;
}

export interface ImportPlan {
	fileErrors: string[];
	rows: PlannedRow[];
	/** Topics the import will create (names as written in the CSV). */
	newTopics: string[];
	counts: Record<RowStatus, number>;
}

const FIELD_LABEL: Record<keyof Omit<QuestionDraft, 'externalId' | 'topicName'> | 'topic', string> = {
	topic: 'tema',
	type: 'tipo',
	prompt: 'pregunta',
	options: 'opciones',
	correctIndex: 'correcta',
	answerValue: 'respuesta',
	tolerance: 'tolerancia',
	unit: 'unidad',
	explanation: 'explicación',
	visual: 'visual'
};

const same = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
const sameNumber = (a: string | null, b: string | null) => (a === null || b === null ? a === b : Number(a) === Number(b));

/** Which fields differ between the stored question and the draft. */
export function diffQuestion(existing: ExistingQuestion, draft: QuestionDraft, topicId: string | null): string[] {
	const changes: string[] = [];
	if (existing.topicId !== topicId) changes.push(FIELD_LABEL.topic);
	for (const key of ['type', 'prompt', 'options', 'correctIndex', 'unit', 'explanation'] as const) {
		if (!same(existing[key], draft[key])) changes.push(FIELD_LABEL[key]);
	}
	// jsonb does not keep key order: compare the canonical code
	const code = (v: VisualSpec | null) => (v ? formatVisual(v) : null);
	if (code(existing.visual) !== code(draft.visual)) changes.push(FIELD_LABEL.visual);
	for (const key of ['answerValue', 'tolerance'] as const) {
		if (!sameNumber(existing[key], draft[key])) changes.push(FIELD_LABEL[key]);
	}
	return changes;
}

export function planImport(parsed: ParsedQuestionCsv, existing: ExistingQuestion[], topics: ExistingTopic[]): ImportPlan {
	const byExternalId = new Map(existing.map((q) => [q.externalId, q]));
	const topicByKey = new Map<string, ExistingTopic>();
	for (const t of topics) {
		topicByKey.set(slugify(t.name), t);
		topicByKey.set(t.slug, t);
	}
	const newTopics = new Map<string, string>(); // key → name as first written

	const rows = parsed.rows.map((row): PlannedRow => {
		const base = { ...row, changes: [], restores: false, existingId: null, topicKey: null };
		if (!row.draft) return { ...base, status: 'error' };
		const topicKey = slugify(row.draft.topicName);
		if (!topicKey) return { ...base, status: 'error', errors: ['El tema no tiene letras ni números.'], draft: null };
		const topic = topicByKey.get(topicKey);
		if (!topic && !newTopics.has(topicKey)) newTopics.set(topicKey, row.draft.topicName);

		const current = byExternalId.get(row.externalId);
		if (!current) return { ...base, topicKey, status: 'create' };
		const changes = diffQuestion(current, row.draft, topic?.id ?? null);
		const restores = current.archived;
		return {
			...base,
			topicKey,
			existingId: current.id,
			changes,
			restores,
			status: changes.length || restores ? 'update' : 'unchanged'
		};
	});

	const counts: Record<RowStatus, number> = { create: 0, update: 0, unchanged: 0, error: 0 };
	for (const r of rows) counts[r.status]++;
	return { fileErrors: parsed.fileErrors, rows, newTopics: [...newTopics.values()], counts };
}

// ---------------------------------------------------------------------------
// Template for instructors (downloadable from the import page)
// ---------------------------------------------------------------------------

const quote = (cell: string) => (/[",\n;]/.test(cell) ? `"${cell.replace(/"/g, '""')}"` : cell);

const TEMPLATE_ROWS: Record<Column, string>[] = [
	{
		codigo: 'LUZ-100', pregunta: '¿Qué indican estas luces?', opcion_a: 'Sin gobierno', opcion_b: 'Pescando al arrastre',
		opcion_c: 'Fondeado', opcion_d: 'Varado', correcta: 'B', tema: 'Luces y marcas', tipo: '', respuesta: '', tolerancia: '',
		unidad: '', explicacion: 'Verde sobre blanca, todo horizonte: pesca de arrastre.', visual: 'vessel:trawling:bow:night'
	},
	{
		codigo: 'NAV-100', pregunta: 'Navegás 2 horas a 6 nudos. ¿Qué distancia recorrés?', opcion_a: '', opcion_b: '', opcion_c: '',
		opcion_d: '', correcta: '', tema: 'Cálculos de navegación', tipo: 'numeric', respuesta: '12', tolerancia: '0,5', unidad: 'mn',
		explicacion: 'Distancia = velocidad × tiempo.', visual: ''
	},
	{
		codigo: 'CAR-100', pregunta: 'Trazá en la carta el rumbo de A a B y medí la distancia.', opcion_a: '', opcion_b: '', opcion_c: '',
		opcion_d: '', correcta: '', tema: 'Carta náutica', tipo: 'paper', respuesta: '', tolerancia: '', unidad: '', explicacion: '', visual: ''
	}
];

/** CSV with the header and one example per question type (UTF-8 with BOM, so Excel shows the accents). */
export const TEMPLATE_CSV =
	'﻿' + [CSV_COLUMNS.join(','), ...TEMPLATE_ROWS.map((r) => CSV_COLUMNS.map((c) => quote(r[c])).join(','))].join('\r\n') + '\r\n';

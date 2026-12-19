import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { decodeCsv } from './csv';
import {
	diffQuestion,
	parseNumber,
	parseQuestionCsv,
	planImport,
	slugify,
	TEMPLATE_CSV,
	type ExistingQuestion,
	type QuestionDraft
} from './question-csv';

const HEADER = 'codigo,pregunta,opcion_a,opcion_b,opcion_c,opcion_d,correcta,tema,tipo,respuesta,tolerancia,unidad,explicacion,visual';
const csv = (...rows: string[]) => [HEADER, ...rows].join('\n');
const one = (row: string) => parseQuestionCsv(csv(row)).rows[0];
const bank = (name: string) => decodeCsv(readFileSync(new URL(`../../../../${name}`, import.meta.url)));

describe('parseQuestionCsv — the base banks', () => {
	it.each([
		['preguntas_base.csv', 78],
		['preguntas_rumbo_y_navegacion.csv', 44]
	])('%s: every row is valid', (file, count) => {
		const parsed = parseQuestionCsv(bank(file));
		expect(parsed.fileErrors).toEqual([]);
		expect(parsed.rows).toHaveLength(count);
		const invalid = parsed.rows.filter((r) => r.errors.length).map((r) => `${r.line} ${r.externalId}: ${r.errors.join(' ')}`);
		expect(invalid).toEqual([]);
	});

	it('maps the letter to correct_index and keeps the visual (LUZ-013)', () => {
		const row = parseQuestionCsv(bank('preguntas_base.csv')).rows.find((r) => r.externalId === 'LUZ-013')!;
		expect(row.draft).toMatchObject({
			type: 'choice',
			topicName: 'Luces y marcas',
			correctIndex: 2,
			visual: { kind: 'vessel', vessel: 'trawling', view: 'bow', time: 'night' }
		});
		expect(row.draft!.options).toHaveLength(4);
	});

	it('reads numeric questions (NAV-012: 1852 m)', () => {
		const row = parseQuestionCsv(bank('preguntas_rumbo_y_navegacion.csv')).rows.find((r) => r.externalId === 'NAV-012')!;
		expect(row.draft).toMatchObject({ type: 'numeric', answerValue: '1852', tolerance: '0', unit: 'm', options: null, correctIndex: null });
	});
});

describe('parseQuestionCsv — file errors', () => {
	it('empty file', () => {
		expect(parseQuestionCsv('').fileErrors).toEqual(['El archivo está vacío.']);
	});

	it('missing and unknown columns', () => {
		const { fileErrors } = parseQuestionCsv('codigo,question,tema\n1,a,b');
		expect(fileErrors).toEqual([
			'Faltan columnas: pregunta.',
			'Columnas desconocidas: question. Revisá que se llamen como en la plantilla.'
		]);
	});

	it('accepts headers in any order and case, and optional columns missing', () => {
		const parsed = parseQuestionCsv('Tema;Pregunta;Codigo;Tipo;Respuesta\nCálculos;¿1+1?;X-1;numeric;2');
		expect(parsed.fileErrors).toEqual([]);
		expect(parsed.rows[0].draft).toMatchObject({ externalId: 'X-1', type: 'numeric', answerValue: '2' });
	});

	it('unclosed quote', () => {
		expect(parseQuestionCsv(csv('A-1,"sin cerrar')).fileErrors[0]).toContain('comillas sin cerrar');
	});
});

describe('parseQuestionCsv — rows', () => {
	it('choice: empty type means choice, empty options are dropped, letter is case-insensitive', () => {
		const r = one('A-1,¿Pregunta?,Sí,No,,,b,Tema,,,,,Porque sí,');
		expect(r.errors).toEqual([]);
		expect(r.draft).toMatchObject({ type: 'choice', options: ['Sí', 'No'], correctIndex: 1, explanation: 'Porque sí', visual: null });
	});

	it.each([
		['A-1,¿P?,Sí,,,,A,Tema,,,,,,', 'al menos dos opciones'],
		['A-1,¿P?,Sí,,No,,A,Tema,,,,,,', 'opción vacía en el medio'],
		['A-1,¿P?,Sí,No,,,,Tema,,,,,,', 'Falta la respuesta correcta'],
		['A-1,¿P?,Sí,No,,,E,Tema,,,,,,', 'Respuesta correcta inválida "E"'],
		['A-1,¿P?,Sí,No,,,C,Tema,,,,,,', 'la opción C está vacía'],
		[',¿P?,Sí,No,,,A,Tema,,,,,,', 'Falta el código'],
		['A-1,,Sí,No,,,A,Tema,,,,,,', 'Falta la pregunta'],
		['A-1,¿P?,Sí,No,,,A,,,,,,,', 'Falta el tema'],
		['A-1,¿P?,Sí,No,,,A,Tema,multiple,,,,,', 'Tipo desconocido "multiple"'],
		['A-1,¿P?,Sí,No,,,A,Tema,,,,,,vessel:submarine:bow:night', 'buque desconocido "submarine"'],
		['A-1,¿P?,Sí,No,,,A,Tema,,,,,,light:Q(9):5:white', 'no entra en 5 s'],
		['A-1,¿P?,,,,,,Tema,numeric,,,,,', 'necesita la respuesta'],
		['A-1,¿P?,,,,,,Tema,numeric,veinte,,,,', 'no es un número'],
		['A-1,¿P?,,,,,,Tema,numeric,20,-1,,,', 'mayor o igual a 0']
	])('%s → %s', (row, message) => {
		const r = one(row);
		expect(r.draft).toBeNull();
		expect(r.errors.join(' ')).toContain(message);
	});

	it('numeric: comma decimals, default tolerance 0, unit kept', () => {
		expect(one('N-1,¿Velocidad?,,,,,,Cálculos,numeric,"7,5","0,5",nudos,,').draft).toMatchObject({ answerValue: '7.5', tolerance: '0.5', unit: 'nudos' });
		expect(one('N-1,¿P?,,,,,,Cálculos,numeric,3,,,,').draft).toMatchObject({ tolerance: '0' });
	});

	it('numeric and paper ignore options with a warning', () => {
		const r = one('N-1,¿P?,a,b,,,A,Cálculos,numeric,3,,,,');
		expect(r.draft).toMatchObject({ options: null, correctIndex: null });
		expect(r.warnings).toEqual(['Es numeric: se ignoran las opciones.', 'Es numeric: se ignora la columna correcta.']);
	});

	it('paper needs no answer', () => {
		expect(one('P-1,Trazá el rumbo,,,,,,Carta,paper,,,,,').draft).toMatchObject({ type: 'paper', answerValue: null, options: null });
	});

	it('a repeated codigo is an error on the second row', () => {
		const { rows } = parseQuestionCsv(csv('A-1,¿P?,Sí,No,,,A,Tema,,,,,,', 'A-1,¿Otra?,Sí,No,,,A,Tema,,,,,,'));
		expect(rows[0].errors).toEqual([]);
		expect(rows[1].errors).toEqual(['El código A-1 ya aparece en la línea 2.']);
	});
});

describe('helpers', () => {
	it('parseNumber', () => {
		expect(parseNumber('1852')).toBe('1852');
		expect(parseNumber('1,5')).toBe('1.5');
		expect(parseNumber('-3.25')).toBe('-3.25');
		expect(parseNumber('1.852,5')).toBeNull();
		expect(parseNumber('')).toBeNull();
	});

	it('slugify', () => {
		expect(slugify('Señales sonoras')).toBe('senales-sonoras');
		expect(slugify('  Cálculos de navegación ')).toBe('calculos-de-navegacion');
	});
});

describe('planImport', () => {
	const draft: QuestionDraft = {
		externalId: 'A-1', topicName: 'Luces y marcas', type: 'choice', prompt: '¿P?', options: ['Sí', 'No'], correctIndex: 0,
		answerValue: null, tolerance: null, unit: null, explanation: null, visual: null
	};
	const existing = (over: Partial<ExistingQuestion> = {}): ExistingQuestion => {
		const { topicName: _, ...rest } = draft;
		return { ...rest, id: 'q1', topicId: 't1', archived: false, ...over };
	};
	const topic = { id: 't1', name: 'Luces y marcas', slug: 'luces-y-marcas' };

	it('create, unchanged, update and error rows', () => {
		const parsed = parseQuestionCsv(
			csv(
				'A-1,¿P?,Sí,No,,,A,Luces y marcas,,,,,,',
				'A-2,¿P2?,Sí,No,,,A,luces y MARCAS,,,,,,',
				'A-3,¿Cambiada?,Sí,No,,,B,Luces y marcas,,,,,,',
				'A-4,,Sí,No,,,A,Luces y marcas,,,,,,'
			)
		);
		const plan = planImport(parsed, [existing(), existing({ id: 'q3', externalId: 'A-3' })], [topic]);
		expect(plan.rows.map((r) => r.status)).toEqual(['unchanged', 'create', 'update', 'error']);
		expect(plan.rows[2].changes).toEqual(['pregunta', 'correcta']);
		expect(plan.counts).toEqual({ create: 1, update: 1, unchanged: 1, error: 1 });
		expect(plan.newTopics).toEqual([]); // "luces y MARCAS" matches the existing topic
	});

	it('lists new topics once, as first written', () => {
		const parsed = parseQuestionCsv(csv('A-1,¿P?,Sí,No,,,A,Señales sonoras,,,,,,', 'A-2,¿P?,Sí,No,,,A,señales sonoras,,,,,,'));
		expect(planImport(parsed, [], []).newTopics).toEqual(['Señales sonoras']);
	});

	it('an archived question comes back as an update even if nothing changed', () => {
		const plan = planImport(parseQuestionCsv(csv('A-1,¿P?,Sí,No,,,A,Luces y marcas,,,,,,')), [existing({ archived: true })], [topic]);
		expect(plan.rows[0]).toMatchObject({ status: 'update', restores: true, changes: [] });
	});

	it('diffQuestion compares numbers by value and detects topic changes', () => {
		const num = existing({ type: 'numeric', options: null, correctIndex: null, answerValue: '1852.00', tolerance: '0' });
		expect(diffQuestion(num, { ...draft, type: 'numeric', options: null, correctIndex: null, answerValue: '1852', tolerance: '0' }, 't1')).toEqual([]);
		expect(diffQuestion(existing(), draft, 't2')).toEqual(['tema']);
	});

	it('diffQuestion ignores key order in visual (jsonb reorders keys)', () => {
		const visual = { kind: 'vessel', vessel: 'nuc', view: 'bow', time: 'night' } as const;
		const reordered = { time: 'night', view: 'bow', kind: 'vessel', vessel: 'nuc' } as const;
		expect(diffQuestion(existing({ visual: reordered }), { ...draft, visual }, 't1')).toEqual([]);
	});
});

describe('TEMPLATE_CSV', () => {
	it('is valid: one row per question type, no warnings', () => {
		const parsed = parseQuestionCsv(decodeCsv(new TextEncoder().encode(TEMPLATE_CSV)));
		expect(parsed.fileErrors).toEqual([]);
		expect(parsed.rows.map((r) => r.draft?.type)).toEqual(['choice', 'numeric', 'paper']);
		expect(parsed.rows.flatMap((r) => [...r.errors, ...r.warnings])).toEqual([]);
	});
});

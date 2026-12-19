import { readFileSync } from 'node:fs';
import { eq, isNull } from 'drizzle-orm';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { Db } from '$lib/server/db';
import { importBatches, questions, topics, type Profile } from '$lib/server/db/schema';
import { createTestDb, createTestProfile } from '$lib/server/db/test-db';
import { decodeCsv } from './csv';
import { archiveBatch, commitImport, listBatches, previewImport } from './question-import';

const HEADER = 'codigo,pregunta,opcion_a,opcion_b,opcion_c,opcion_d,correcta,tema,tipo,respuesta,tolerancia,unidad,explicacion,visual';
const csv = (...rows: string[]) => [HEADER, ...rows].join('\n');
const bank = (name: string) => decodeCsv(readFileSync(new URL(`../../../../${name}`, import.meta.url)));

let db: Db;
let close: () => Promise<void>;
let user: Profile;

beforeEach(async () => {
	({ db, close } = await createTestDb());
	user = await createTestProfile(db);
});
afterEach(() => close());

const importText = (text: string, filename = 'test.csv') => commitImport(db, { text, filename, userId: user.id });
const byCode = async (code: string) => (await db.select().from(questions).where(eq(questions.externalId, code)))[0];

describe('commitImport', () => {
	it('imports both base banks and creates their topics', async () => {
		const a = await importText(bank('preguntas_base.csv'), 'preguntas_base.csv');
		const b = await importText(bank('preguntas_rumbo_y_navegacion.csv'), 'preguntas_rumbo_y_navegacion.csv');
		expect(a.plan.counts).toMatchObject({ create: 78, error: 0 });
		expect(b.plan.counts).toMatchObject({ create: 44, error: 0 });

		expect(await db.select().from(questions)).toHaveLength(122);
		const names = (await db.select({ name: topics.name }).from(topics)).map((t) => t.name).sort();
		expect(names).toEqual(['Balizamiento', 'Cálculos de navegación', 'Luces y marcas', 'Rumbo y gobierno', 'Señales sonoras']);

		const luz013 = await byCode('LUZ-013');
		expect(luz013).toMatchObject({ source: 'csv', correctIndex: 2, importBatchId: a.batchId });
		expect(luz013.visual).toEqual({ kind: 'vessel', vessel: 'trawling', view: 'bow', time: 'night' });
		expect(Number((await byCode('NAV-012')).answerValue)).toBe(1852);
	});

	it('re-importing the same file changes nothing and creates no batch', async () => {
		await importText(bank('preguntas_base.csv'));
		const again = await importText(bank('preguntas_base.csv'));
		expect(again.batchId).toBeNull();
		expect(again.plan.counts).toMatchObject({ create: 0, update: 0, unchanged: 78 });
		expect(await db.select().from(importBatches)).toHaveLength(1);
	});

	it('an existing codigo updates the question (same id) and moves it to the new batch', async () => {
		const first = await importText(csv('A-1,¿Vieja?,Sí,No,,,A,Tema,,,,,,'));
		const { id } = await byCode('A-1');
		const second = await importText(csv('A-1,¿Nueva?,Sí,No,Tal vez,,C,Otro tema,,,,,,'));
		expect(second.plan.rows[0].changes).toEqual(['tema', 'pregunta', 'opciones', 'correcta']);
		const q = await byCode('A-1');
		expect(q).toMatchObject({ id, prompt: '¿Nueva?', options: ['Sí', 'No', 'Tal vez'], correctIndex: 2, importBatchId: second.batchId });
		expect(second.batchId).not.toBe(first.batchId);
	});

	it('changing the type clears the fields of the old type', async () => {
		await importText(csv('A-1,¿P?,Sí,No,,,A,Tema,,,,,,'));
		await importText(csv('A-1,¿P?,,,,,,Tema,numeric,"2,5",,mn,,'));
		expect(await byCode('A-1')).toMatchObject({ type: 'numeric', options: null, correctIndex: null, unit: 'mn' });
	});

	it('skips rows with errors and imports the rest', async () => {
		const r = await importText(csv('A-1,¿P?,Sí,No,,,A,Tema,,,,,,', 'A-2,,Sí,No,,,A,Tema,,,,,,'));
		expect(r.plan.counts).toMatchObject({ create: 1, error: 1 });
		expect(await db.select().from(questions)).toHaveLength(1);
		const [batch] = await db.select().from(importBatches);
		expect(batch).toMatchObject({ rowCount: 1, importedBy: user.id });
	});

	it('writes nothing when the file has file-level errors', async () => {
		const r = await importText('codigo,pregunta\nA-1,¿P?');
		expect(r.batchId).toBeNull();
		expect(r.plan.fileErrors).toHaveLength(1);
		expect(await db.select().from(questions)).toHaveLength(0);
	});
});

describe('previewImport', () => {
	it('reports without writing', async () => {
		const plan = await previewImport(db, bank('preguntas_rumbo_y_navegacion.csv'));
		expect(plan.counts.create).toBe(44);
		expect(plan.newTopics.sort()).toEqual(['Cálculos de navegación', 'Rumbo y gobierno']);
		expect(await db.select().from(questions)).toHaveLength(0);
		expect(await db.select().from(topics)).toHaveLength(0);
	});
});

describe('archiveBatch / listBatches', () => {
	it('archives the active questions of a load, and a re-import brings them back', async () => {
		const { batchId } = await importText(csv('A-1,¿P?,Sí,No,,,A,Tema,,,,,,', 'A-2,¿P?,Sí,No,,,A,Tema,,,,,,'), 'banco.csv');
		expect(await archiveBatch(db, batchId!)).toBe(2);
		expect(await db.select().from(questions).where(isNull(questions.archivedAt))).toHaveLength(0);
		expect(await archiveBatch(db, batchId!)).toBe(0);

		let [summary] = await listBatches(db);
		expect(summary).toMatchObject({ id: batchId, filename: 'banco.csv', rowCount: 2, activeCount: 0, importedBy: user.email });

		const again = await importText(csv('A-1,¿P?,Sí,No,,,A,Tema,,,,,,'));
		expect(again.plan.rows[0]).toMatchObject({ status: 'update', restores: true });
		expect((await byCode('A-1')).archivedAt).toBeNull();
		expect((await byCode('A-2')).archivedAt).not.toBeNull();

		[summary] = await listBatches(db);
		expect(summary).toMatchObject({ id: again.batchId, activeCount: 1 });
	});
});

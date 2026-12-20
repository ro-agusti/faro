/** Groups, stats, topics, questions and exam configs (the rest of the instructor panel). */
import { eq } from 'drizzle-orm';
import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { seededRng } from '$lib/engine/questions';
import type { Db } from '$lib/server/db';
import { profiles, questions, topics, type Profile } from '$lib/server/db/schema';
import { createTestDb, createTestProfile } from '$lib/server/db/test-db';
import { answerItem, getAttempt, startExam, startPractice } from './attempts';
import { decodeCsv } from './csv';
import { getExamConfig, ExamConfigError, parseExamConfigForm, saveExamConfig } from './exam-config';
import { createGroup, deleteGroup, GroupError, listGroups, parseGroupForm } from './groups';
import { fieldsFromForm, getQuestion, listQuestions, questionToFields, saveQuestion, setArchived } from './question-admin';
import { commitImport } from './question-import';
import { studentStats, weakTopics } from './stats';
import { createTopic, listTopicsWithCounts, parseTopicForm, TopicError, updateTopic } from './topics';

let db: Db;
let close: () => Promise<void>;
let staff: Profile;
const form = (values: Record<string, string | string[]>) => {
	const f = new FormData();
	for (const [k, v] of Object.entries(values)) for (const x of [v].flat()) f.append(k, x);
	return f;
};
const bank = (name: string) => decodeCsv(readFileSync(new URL(`../../../../${name}`, import.meta.url)));

beforeEach(async () => {
	({ db, close } = await createTestDb());
	staff = await createTestProfile(db, 'instructor');
});
afterEach(() => close());

describe('groups', () => {
	it('parses the form', () => {
		expect(parseGroupForm(form({ name: ' Sábados ', examDate: '2027-03-15', instructorId: '' }))).toEqual({
			name: 'Sábados',
			examDate: '2027-03-15',
			instructorId: null
		});
		expect(() => parseGroupForm(form({ name: '' }))).toThrow(GroupError);
		expect(() => parseGroupForm(form({ name: 'A', examDate: '15/03/2027' }))).toThrow('fecha');
	});

	it('counts students, and deleting a group keeps its students', async () => {
		const g = await createGroup(db, { name: 'Sábados', examDate: null, instructorId: staff.id });
		const s = await createTestProfile(db, 'student');
		await db.update(profiles).set({ groupId: g.id }).where(eq(profiles.id, s.id));
		expect((await listGroups(db))[0]).toMatchObject({ name: 'Sábados', students: 1 });
		await deleteGroup(db, g.id);
		expect((await db.query.profiles.findFirst({ where: eq(profiles.id, s.id) }))?.groupId).toBeNull();
	});
});

describe('stats', () => {
	it('per student and weak topics, limited to the group', async () => {
		await commitImport(db, { text: bank('preguntas_base.csv'), filename: 'b.csv', userId: staff.id });
		const g = await createGroup(db, { name: 'G', examDate: null, instructorId: null });
		const [ana, beto] = [await createTestProfile(db, 'student'), await createTestProfile(db, 'student')];
		await db.update(profiles).set({ groupId: g.id }).where(eq(profiles.id, ana.id));
		const now = new Date();

		// Ana: three practices of Luces y marcas, all wrong (30 answers in one topic)
		for (const seed of [1, 2, 3]) {
			const p = await startPractice(db, ana.id, { mode: 'subject', subject: 'Luces y marcas' }, now, seededRng(seed));
			for (const a of (await getAttempt(db, ana.id, p, now))!.answers) {
				const i = a.item;
				await answerItem(db, ana.id, p, a.position, i.type === 'choice' ? { selectedIndex: (i.correctIndex! + 1) % i.options!.length } : i.type === 'numeric' ? { enteredValue: -1 } : {}, now);
			}
		}

		const rows = await studentStats(db, { now });
		const anaRow = rows.find((r) => r.id === ana.id)!;
		expect(anaRow).toMatchObject({ accuracy: 0, exams: 0, lastExamScore: null });
		expect(anaRow.answered).toBeGreaterThan(0);
		expect(rows.find((r) => r.id === beto.id)).toMatchObject({ answered: 0, accuracy: null, lastActivity: null });
		expect(await studentStats(db, { groupId: g.id, now })).toHaveLength(1);

		const weak = await weakTopics(db, { now });
		expect(weak).toEqual([expect.objectContaining({ name: 'Luces y marcas', slug: 'luces-y-marcas', accuracy: 0, answered: 30 })]);
		expect(await weakTopics(db, { groupId: g.id, now })).toHaveLength(1);
		expect(await weakTopics(db, { groupId: crypto.randomUUID(), now })).toEqual([]);
	});
});

describe('topics', () => {
	it('parses the form: slug and subject default to the name; only known categories', () => {
		expect(parseTopicForm(form({ name: 'Señales sonoras', categories: ['timonel', 'otro'], content: 'a\r\nb' }))).toEqual({
			name: 'Señales sonoras',
			slug: 'senales-sonoras',
			subject: 'Señales sonoras',
			categories: ['timonel'],
			content: 'a\nb',
			sortOrder: 0
		});
		expect(() => parseTopicForm(form({ name: '' }))).toThrow(TopicError);
	});

	it('refuses a slug already in use, and counts active questions', async () => {
		const t = await createTopic(db, parseTopicForm(form({ name: 'Luces' })));
		await expect(createTopic(db, parseTopicForm(form({ name: 'Otro', slug: 'luces' })))).rejects.toThrow('Ya hay un tema');
		await updateTopic(db, t.id, parseTopicForm(form({ name: 'Luces y marcas', slug: 'luces' }))); // its own slug is fine
		await db.insert(questions).values([
			{ topicId: t.id, prompt: 'a', options: ['x', 'y'], correctIndex: 0 },
			{ topicId: t.id, prompt: 'b', options: ['x', 'y'], correctIndex: 0, archivedAt: new Date() }
		]);
		expect((await listTopicsWithCounts(db))[0]).toMatchObject({ name: 'Luces y marcas', questions: 1, hasContent: false });
	});
});

describe('question admin', () => {
	it('every imported question round-trips through the edit form unchanged', async () => {
		await commitImport(db, { text: bank('preguntas_base.csv'), filename: 'b.csv', userId: staff.id });
		await commitImport(db, { text: bank('preguntas_rumbo_y_navegacion.csv'), filename: 'r.csv', userId: staff.id });
		const all = await db.select({ q: questions, t: topics }).from(questions).innerJoin(topics, eq(topics.id, questions.topicId));
		for (const { q, t } of all) {
			const fields = questionToFields(q, t.name);
			const r = await saveQuestion(db, { id: q.id, topicId: t.id, fields });
			expect(r, q.externalId!).toEqual({ ok: true, id: q.id });
			const after = (await getQuestion(db, q.id))!;
			expect(questionToFields(after, t.name)).toEqual(fields);
		}
	});

	it('creates a manual question (no code needed) and validates like the CSV', async () => {
		const t = await createTopic(db, parseTopicForm(form({ name: 'Carta' })));
		const f = (v: Record<string, string>) => fieldsFromForm(form(v), t.name);
		const created = await saveQuestion(db, { topicId: t.id, fields: f({ pregunta: '¿1 mn en metros?', tipo: 'numeric', respuesta: '1852', unidad: 'm' }) });
		expect(created.ok).toBe(true);
		const q = await getQuestion(db, (created as { id: string }).id);
		expect(q).toMatchObject({ source: 'manual', externalId: null, answerValue: '1852' });

		const bad = await saveQuestion(db, { topicId: t.id, fields: f({ pregunta: '¿?', opcion_a: 'x', correcta: 'A' }) });
		expect(bad).toEqual({ ok: false, errors: ['Una pregunta choice necesita al menos dos opciones.'] });
		expect(await saveQuestion(db, { topicId: crypto.randomUUID(), fields: f({ pregunta: 'x' }) })).toEqual({ ok: false, errors: ['Elegí un tema.'] });
	});

	it('refuses a code used by another question', async () => {
		const t = await createTopic(db, parseTopicForm(form({ name: 'Carta' })));
		const f = (codigo: string) => fieldsFromForm(form({ codigo, pregunta: '¿?', opcion_a: 'x', opcion_b: 'y', correcta: 'A' }), t.name);
		const a = await saveQuestion(db, { topicId: t.id, fields: f('C-1') });
		await saveQuestion(db, { topicId: t.id, fields: f('C-2') });
		expect(await saveQuestion(db, { topicId: t.id, fields: f('C-2') })).toEqual({ ok: false, errors: ['Ya hay otra pregunta con el código C-2.'] });
		expect(await saveQuestion(db, { id: (a as { id: string }).id, topicId: t.id, fields: f('C-1') })).toMatchObject({ ok: true });
	});

	it('lists with filters, search and archive', async () => {
		await commitImport(db, { text: bank('preguntas_base.csv'), filename: 'b.csv', userId: staff.id });
		expect((await listQuestions(db, {})).total).toBe(78);
		expect((await listQuestions(db, { type: 'numeric' })).total).toBe(2);
		const found = await listQuestions(db, { search: 'luz-013' });
		expect(found.rows.map((r) => r.externalId)).toEqual(['LUZ-013']);
		expect((await listQuestions(db, { search: '100%_' })).total).toBe(0); // wildcards are literal
		await setArchived(db, (await db.query.questions.findFirst({ where: eq(questions.externalId, 'LUZ-013') }))!.id, true);
		expect((await listQuestions(db, {})).total).toBe(77);
		expect((await listQuestions(db, { status: 'archived' })).rows.map((r) => r.externalId)).toEqual(['LUZ-013']);
	});
});

describe('exam configs', () => {
	it('parses the form with distribution', () => {
		const c = parseExamConfigForm('timonel', form({ questionCount: '30', timeLimitMin: '45', passPercent: '60', 'dist:Luces y marcas': '10', 'dist:Rumbo': '', 'dist:Balizamiento': '0' }));
		expect(c).toEqual({ category: 'timonel', questionCount: 30, timeLimitMin: 45, passPercent: 60, distribution: { 'Luces y marcas': 10 } });
	});

	it.each([
		[{ questionCount: '0', timeLimitMin: '45', passPercent: '60' }, 'cantidad de preguntas'],
		[{ questionCount: '10', timeLimitMin: '4.5', passPercent: '60' }, 'tiempo'],
		[{ questionCount: '10', timeLimitMin: '45', passPercent: '101' }, 'porcentaje'],
		[{ questionCount: '10', timeLimitMin: '45', passPercent: '60', 'dist:A': '8', 'dist:B': '5' }, 'suma 13'],
		[{ questionCount: '10', timeLimitMin: '45', passPercent: '60', 'dist:A': '-1' }, '"A"']
	])('rejects %j', (values, message) => {
		expect(() => parseExamConfigForm('timonel', form(values))).toThrow(ExamConfigError);
		expect(() => parseExamConfigForm('timonel', form(values))).toThrow(message);
	});

	it('saved config is used by the next exam', async () => {
		await saveExamConfig(db, { category: 'patron', questionCount: 5, timeLimitMin: 10, passPercent: 80, distribution: {} });
		await saveExamConfig(db, { category: 'patron', questionCount: 6, timeLimitMin: 10, passPercent: 80, distribution: {} });
		expect((await getExamConfig(db, 'patron')).questionCount).toBe(6);
		const s = await createTestProfile(db, 'student');
		const id = await startExam(db, s.id, 'patron', new Date(), seededRng(1));
		expect((await getAttempt(db, s.id, id))!.answers).toHaveLength(6);
	});
});

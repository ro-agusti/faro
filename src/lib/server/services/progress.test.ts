import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { seededRng } from '$lib/engine/questions';
import type { Db } from '$lib/server/db';
import type { Profile } from '$lib/server/db/schema';
import { createTestDb, createTestProfile } from '$lib/server/db/test-db';
import type { QuizItem } from '$lib/quiz/item';
import { answerItem, finishAttempt, getAttempt, startExam, startPractice } from './attempts';
import { decodeCsv } from './csv';
import { studentProgress } from './progress';
import { commitImport } from './question-import';
import { dailyActivity } from './stats';

let db: Db;
let close: () => Promise<void>;
let ana: Profile;
const DAY = 86_400_000;

beforeEach(async () => {
	({ db, close } = await createTestDb());
	const staff = await createTestProfile(db, 'instructor');
	const text = decodeCsv(readFileSync(new URL('../../../../preguntas_base.csv', import.meta.url)));
	await commitImport(db, { text, filename: 'b.csv', userId: staff.id });
	ana = await createTestProfile(db, 'student');
});
afterEach(() => close());

const right = (i: QuizItem) => (i.type === 'choice' ? { selectedIndex: i.correctIndex! } : i.type === 'numeric' ? { enteredValue: i.answerValue! } : {});
const wrong = (i: QuizItem) => (i.type === 'choice' ? { selectedIndex: (i.correctIndex! + 1) % i.options!.length } : i.type === 'numeric' ? { enteredValue: -1 } : {});

/** A subject practice, answering the first `count` questions (all of them by default). */
async function practice(user: Profile, subject: string, answer: typeof right, at: Date, count = Infinity, seed = 1) {
	const id = await startPractice(db, user.id, { mode: 'subject', subject }, at, seededRng(seed));
	const { answers } = (await getAttempt(db, user.id, id, at))!;
	for (const a of answers.slice(0, count)) await answerItem(db, user.id, id, a.position, answer(a.item), at);
}

describe('studentProgress', () => {
	it('ranks topics worst first, then the ones with too little data; counts mistakes', async () => {
		const now = new Date();
		await practice(ana, 'Luces y marcas', right, now);
		await practice(ana, 'Balizamiento', wrong, now);
		await practice(ana, 'Señales sonoras', wrong, now, 2);

		const p = await studentProgress(db, ana, now);
		expect(p.topics.map((t) => [t.name, t.enough])).toEqual([
			['Balizamiento', true],
			['Luces y marcas', true],
			['Señales sonoras', false]
		]);
		expect(p.topics[0]).toMatchObject({ accuracy: 0, subject: 'Balizamiento', slug: 'balizamiento' });
		expect(p.topics[1].accuracy).toBe(100);
		expect(p.mistakes).toBe(p.topics[0].answered + 2);
		expect(p.accuracy).toBe(Math.round((p.topics[1].answered / p.answered) * 100));
		expect(p.due).toBe(0); // FSRS brings a wrong answer back after a few minutes, not right away
		expect((await studentProgress(db, ana, new Date(now.getTime() + DAY))).due).toBeGreaterThan(0);
	});

	it("only counts the student's own answers", async () => {
		const beto = await createTestProfile(db, 'student');
		await practice(beto, 'Luces y marcas', wrong, new Date());
		const p = await studentProgress(db, ana);
		expect(p).toMatchObject({ answered: 0, accuracy: null, topics: [], mistakes: 0, due: 0, activeDays: 0, exams: [] });
	});

	it('works for staff looking at their own progress', async () => {
		const staff = await createTestProfile(db, 'instructor');
		await practice(staff, 'Luces y marcas', right, new Date());
		expect((await studentProgress(db, staff)).accuracy).toBe(100);
	});

	it('lists finished exams, newest first', async () => {
		const t0 = new Date(Date.now() - 2 * DAY);
		for (const [i, at] of [t0, new Date(t0.getTime() + DAY)].entries()) {
			const id = await startExam(db, ana.id, 'timonel', at, seededRng(i + 1));
			await finishAttempt(db, ana.id, id, at);
		}
		const { exams } = await studentProgress(db, ana);
		expect(exams).toHaveLength(2);
		expect(exams[0].startedAt.getTime()).toBeGreaterThan(exams[1].startedAt.getTime());
		expect(exams[0]).toMatchObject({ category: 'timonel', score: 0, passed: false });
	});
});

describe('dailyActivity', () => {
	it('counts answers per Argentine day, with empty days, today last', async () => {
		// 2026-12-10 02:00 UTC is still December 9 in Buenos Aires (UTC-3)
		const now = new Date('2026-12-12T15:00:00Z');
		await practice(ana, 'Luces y marcas', right, new Date('2026-12-10T02:00:00Z'), 3);
		await practice(ana, 'Balizamiento', wrong, new Date('2026-12-12T12:00:00Z'), 2, 2);

		const days = await dailyActivity(db, ana.id, { days: 5, now });
		expect(days).toEqual([
			{ day: '2026-12-08', answered: 0 },
			{ day: '2026-12-09', answered: 3 },
			{ day: '2026-12-10', answered: 0 },
			{ day: '2026-12-11', answered: 0 },
			{ day: '2026-12-12', answered: 2 }
		]);
	});
});

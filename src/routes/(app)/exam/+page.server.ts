import { fail, redirect } from '@sveltejs/kit';
import { CATEGORIES, type CategoryName } from '$lib/quiz/labels';
import { requireProfile } from '$lib/server/guards';
import { AttemptError, listAttempts, passed, startExam } from '$lib/server/services/attempts';
import { getExamConfig } from '$lib/server/services/exam-config';
import type { Actions, PageServerLoad } from './$types';

const isCategory = (c: string | null): c is CategoryName => (CATEGORIES as readonly string[]).includes(c ?? '');

export const load: PageServerLoad = async ({ locals, url }) => {
	const profile = await requireProfile(locals);
	const q = url.searchParams.get('category');
	const category = isCategory(q) ? q : (profile.targetCategory ?? 'timonel');
	const [config, past] = await Promise.all([
		getExamConfig(locals.db, category),
		listAttempts(locals.db, profile.id, { mode: 'exam', limit: 10 })
	]);
	return {
		category,
		config: { questionCount: config.questionCount, timeLimitMin: config.timeLimitMin, passPercent: config.passPercent },
		past: past.map((a) => ({ id: a.id, category: a.category, startedAt: a.startedAt, score: a.score, passed: passed(a) }))
	};
};

export const actions: Actions = {
	start: async ({ locals, request }) => {
		const profile = await requireProfile(locals);
		const category = String((await request.formData()).get('category'));
		if (!isCategory(category)) return fail(400, { error: 'Elegí una categoría.' });
		let id: string;
		try {
			id = await startExam(locals.db, profile.id, category);
		} catch (e) {
			if (e instanceof AttemptError) return fail(400, { error: e.message });
			throw e;
		}
		redirect(303, `/exam/${id}`);
	}
};

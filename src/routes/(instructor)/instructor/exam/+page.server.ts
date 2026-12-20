import { fail } from '@sveltejs/kit';
import { requireStaff } from '$lib/server/staff';
import { ExamConfigError, getExamConfig, hasSavedConfig, LIMITS, parseExamConfigForm, saveExamConfig } from '$lib/server/services/exam-config';
import { practiceSubjects } from '$lib/server/services/quiz-pool';
import { CATEGORIES, type CategoryName } from '$lib/quiz/labels';
import type { Actions, PageServerLoad } from './$types';

const categoryOf = (value: string | null): CategoryName =>
	CATEGORIES.includes(value as CategoryName) ? (value as CategoryName) : CATEGORIES[0];

export const load: PageServerLoad = async ({ locals, url }) => {
	await requireStaff(locals);
	const category = categoryOf(url.searchParams.get('category'));
	const [config, saved, available] = await Promise.all([
		getExamConfig(locals.db, category),
		hasSavedConfig(locals.db, category),
		practiceSubjects(locals.db, category)
	]);
	// Subjects of the bank and the engine, plus any in the saved distribution that no longer have questions
	const subjects = [...new Set([...available, ...Object.keys(config.distribution)])].map((name) => ({
		name,
		count: config.distribution[name] ?? null,
		available: available.includes(name)
	}));
	return { category, config, saved, subjects, limits: LIMITS };
};

export const actions: Actions = {
	default: async ({ locals, request, url }) => {
		await requireStaff(locals);
		const form = await request.formData();
		try {
			await saveExamConfig(locals.db, parseExamConfigForm(categoryOf(url.searchParams.get('category')), form));
		} catch (e) {
			if (e instanceof ExamConfigError) return fail(400, { error: e.message });
			throw e;
		}
		return { saved: true };
	}
};

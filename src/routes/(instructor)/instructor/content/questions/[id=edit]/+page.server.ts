import { error, fail, redirect } from '@sveltejs/kit';
import { requireStaff } from '$lib/server/staff';
import { fieldsFromForm, getQuestion, questionToFields, saveQuestion, setArchived } from '$lib/server/services/question-admin';
import { listTopicsWithCounts } from '$lib/server/services/topics';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, params }) => {
	await requireStaff(locals);
	const topics = await listTopicsWithCounts(locals.db);
	const options = topics.map((t) => ({ value: t.id, label: t.name }));
	if (params.id === 'new') return { question: null, fields: null, topicId: null, topics: options };
	const q = await getQuestion(locals.db, params.id);
	if (!q) error(404, 'No encontramos esa pregunta');
	const topic = topics.find((t) => t.id === q.topicId)!;
	return {
		question: { id: q.id, source: q.source, archived: q.archivedAt !== null },
		fields: questionToFields(q, topic.name),
		topicId: q.topicId,
		topics: options
	};
};

export const actions: Actions = {
	save: async ({ locals, request, params }) => {
		await requireStaff(locals);
		const form = await request.formData();
		const topicId = String(form.get('topicId') ?? '');
		const fields = fieldsFromForm(form, '');
		const result = await saveQuestion(locals.db, { id: params.id === 'new' ? undefined : params.id, topicId, fields });
		if (!result.ok) return fail(400, { errors: result.errors, fields, topicId });
		if (params.id === 'new') redirect(303, `/instructor/content/questions/${result.id}?saved=1`);
		return { saved: true };
	},
	archive: async ({ locals, params }) => {
		await requireStaff(locals);
		await setArchived(locals.db, params.id, true);
		return { saved: true };
	},
	restore: async ({ locals, params }) => {
		await requireStaff(locals);
		await setArchived(locals.db, params.id, false);
		return { saved: true };
	}
};

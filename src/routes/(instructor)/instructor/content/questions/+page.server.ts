import { requireStaff } from '$lib/server/staff';
import { isUuid } from '$lib/uuid';
import { listQuestions, type QuestionFilter } from '$lib/server/services/question-admin';
import type { QuestionType } from '$lib/server/services/question-csv';
import { listTopicsWithCounts } from '$lib/server/services/topics';
import type { PageServerLoad } from './$types';

const TYPES: QuestionType[] = ['choice', 'numeric', 'paper'];

export const load: PageServerLoad = async ({ locals, url }) => {
	await requireStaff(locals);
	const p = url.searchParams;
	const type = p.get('type');
	const filter: QuestionFilter = {
		topicId: isUuid(p.get('topic')) ? p.get('topic') : null,
		type: TYPES.includes(type as QuestionType) ? (type as QuestionType) : null,
		status: p.get('status') === 'archived' ? 'archived' : 'active',
		search: p.get('q'),
		page: Number(p.get('page')) || 1
	};
	const [result, topics] = await Promise.all([listQuestions(locals.db, filter), listTopicsWithCounts(locals.db)]);
	return { ...result, filter, topics: topics.map((t) => ({ value: t.id, label: t.name })) };
};

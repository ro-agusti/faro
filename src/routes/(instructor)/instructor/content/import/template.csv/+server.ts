import { requireRole, STAFF_ROLES } from '$lib/server/guards';
import { TEMPLATE_CSV } from '$lib/server/services/question-csv';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ locals }) => {
	await requireRole(locals, STAFF_ROLES);
	return new Response(TEMPLATE_CSV, {
		headers: {
			'content-type': 'text/csv; charset=utf-8',
			'content-disposition': 'attachment; filename="plantilla_preguntas.csv"'
		}
	});
};

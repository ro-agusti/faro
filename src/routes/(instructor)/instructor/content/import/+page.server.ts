import { fail } from '@sveltejs/kit';
import { requireRole, STAFF_ROLES } from '$lib/server/guards';
import { CsvError, decodeCsv } from '$lib/server/services/csv';
import { archiveBatch, commitImport, listBatches, previewImport } from '$lib/server/services/question-import';
import type { Actions, PageServerLoad } from './$types';

const MAX_BYTES = 1_000_000;

export const load: PageServerLoad = async ({ locals }) => {
	await requireRole(locals, STAFF_ROLES);
	return { batches: await listBatches(locals.db) };
};

// Layout guards don't run for form actions: every action checks the role itself.
export const actions: Actions = {
	preview: async ({ locals, request }) => {
		await requireRole(locals, STAFF_ROLES);
		const file = (await request.formData()).get('file');
		if (!(file instanceof File) || file.size === 0) return fail(400, { error: 'Elegí un archivo CSV.' });
		if (!/\.csv$/i.test(file.name)) return fail(400, { error: 'El archivo tiene que ser .csv (en Excel: Guardar como → CSV UTF-8).' });
		if (file.size > MAX_BYTES) return fail(400, { error: 'El archivo pesa más de 1 MB: dividilo en partes.' });

		let text: string;
		try {
			text = decodeCsv(await file.arrayBuffer());
		} catch (e) {
			if (e instanceof CsvError) return fail(400, { error: e.message });
			throw e;
		}
		return { step: 'preview' as const, plan: await previewImport(locals.db, text), csv: text, filename: file.name };
	},

	commit: async ({ locals, request }) => {
		const profile = await requireRole(locals, STAFF_ROLES);
		const form = await request.formData();
		const text = String(form.get('csv') ?? '');
		const filename = String(form.get('filename') ?? 'preguntas.csv').slice(0, 200);
		if (!text || text.length > MAX_BYTES) return fail(400, { error: 'Volvé a subir el archivo.' });

		const { batchId, plan } = await commitImport(locals.db, { text, filename, userId: profile.id });
		if (plan.fileErrors.length) return fail(400, { error: plan.fileErrors.join(' ') });
		if (!batchId) return fail(400, { error: 'No había preguntas nuevas ni cambios para importar.' });
		return { step: 'done' as const, counts: plan.counts, newTopics: plan.newTopics, filename };
	},

	archive: async ({ locals, request }) => {
		await requireRole(locals, STAFF_ROLES);
		const batchId = String((await request.formData()).get('batchId') ?? '');
		if (!/^[0-9a-f-]{36}$/i.test(batchId)) return fail(400, { error: 'Carga inválida.' });
		return { step: 'archived' as const, archived: await archiveBatch(locals.db, batchId) };
	}
};

import { redirect } from '@sveltejs/kit';
import { answerAction, finishAction, loadAttemptPage } from '$lib/server/attempt-page';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async (event) => {
	const data = await loadAttemptPage(event);
	if (data.attempt.mode !== 'exam') redirect(303, `/practice/${data.attempt.id}`);
	if (data.attempt.finished) redirect(303, `/exam/${data.attempt.id}/result`);
	return data;
};

export const actions: Actions = { answer: answerAction, finish: finishAction };

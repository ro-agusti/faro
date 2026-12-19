/**
 * Shared by the attempt routes (/exam/[attemptId], /practice/[attemptId], /review): load the
 * attempt for the signed-in student, and the answer / finish / start actions. Every action
 * checks the profile itself (layout guards don't run for actions).
 */
import { error, fail, redirect, type RequestEvent } from '@sveltejs/kit';
import { parseDecimal } from '$lib/numbers';
import { requireProfile } from '$lib/server/guards';
import { answerItem, AttemptError, finishAttempt, getAttempt, startPractice, type PracticeMode } from './services/attempts';
import { navEntries, nextPosition, positionFromQuery, shownItem, summarize } from './services/attempt-view';

export const attemptPath = (mode: string, id: string) => (mode === 'exam' ? `/exam/${id}` : `/practice/${id}`);

export async function loadAttemptOr404(event: Pick<RequestEvent, 'locals' | 'params'>) {
	const profile = await requireProfile(event.locals);
	const view = await getAttempt(event.locals.db, profile.id, event.params.attemptId ?? '');
	if (!view) error(404, 'No encontramos ese intento');
	return view;
}

/** Data for the question pages: the attempt, the navigation and the current question. */
export async function loadAttemptPage(event: Pick<RequestEvent, 'locals' | 'params' | 'url'>) {
	const view = await loadAttemptOr404(event);
	const position = positionFromQuery(view, event.url.searchParams.get('q'));
	return {
		attempt: summarize(view),
		nav: navEntries(view),
		current: shownItem(view, view.answers[position])
	};
}

function readAnswer(form: FormData) {
	const choice = form.get('choice');
	const value = form.get('value');
	return {
		selectedIndex: choice === null ? null : Number(choice),
		enteredValue: value === null ? null : parseDecimal(String(value))
	};
}

/**
 * Saves an answer. Exam: goes to the next unanswered question. Practice: stays on the same
 * question, which now shows the solution.
 */
export async function answerAction(event: RequestEvent) {
	const profile = await requireProfile(event.locals);
	const form = await event.request.formData();
	const position = Number(form.get('position'));
	const id = event.params.attemptId ?? '';
	try {
		await answerItem(event.locals.db, profile.id, id, position, readAnswer(form));
	} catch (e) {
		if (!(e instanceof AttemptError)) throw e;
		if (e.code === 'expired' || e.code === 'finished') redirect(303, `${event.url.pathname.replace(/\/$/, '')}`);
		return fail(400, { error: e.message, position });
	}
	const view = await loadAttemptOr404(event);
	const next = view.attempt.mode === 'exam' ? nextPosition(view, position) : position;
	redirect(303, `${event.url.pathname}?q=${next + 1}`);
}

export async function finishAction(event: RequestEvent) {
	const profile = await requireProfile(event.locals);
	const id = event.params.attemptId ?? '';
	try {
		await finishAttempt(event.locals.db, profile.id, id);
	} catch (e) {
		if (e instanceof AttemptError) error(404, e.message);
		throw e;
	}
	redirect(303, event.url.pathname);
}

/** Starts a practice of `mode` and opens it. Subject comes from the form for mode "subject". */
export async function startPracticeAction(event: RequestEvent, mode: PracticeMode) {
	const profile = await requireProfile(event.locals);
	const subject = mode === 'subject' ? String((await event.request.formData()).get('subject') ?? '') : null;
	let id: string;
	try {
		id = await startPractice(event.locals.db, profile.id, { mode, subject, category: profile.targetCategory });
	} catch (e) {
		if (e instanceof AttemptError) return fail(400, { error: e.message });
		throw e;
	}
	redirect(303, attemptPath(mode, id));
}

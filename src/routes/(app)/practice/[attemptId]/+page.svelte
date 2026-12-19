<script lang="ts">
	import AttemptNav from '$lib/components/quiz/AttemptNav.svelte';
	import QuestionView from '$lib/components/quiz/QuestionView.svelte';
	import Alert from '$lib/components/ui/Alert.svelte';
	import Button from '$lib/components/ui/Button.svelte';
	import { MODE_LABEL } from '$lib/quiz/labels';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	const a = $derived(data.attempt);
	const current = $derived(data.current);
	const base = $derived(`/practice/${a.id}`);
	const nextUnanswered = $derived(data.nav.find((n) => !n.answered && n.position !== current.position));
	const correct = $derived(data.nav.filter((n) => n.isCorrect === true).length);
</script>

<main class="stack">
	<header class="head">
		<h1>{MODE_LABEL[a.mode]}{a.subject ? ` · ${a.subject}` : ''}</h1>
		<span>{a.answeredCount} de {a.total}</span>
	</header>
	<AttemptNav entries={data.nav} current={current.position} basePath={base} />

	<form method="POST" action="?/answer" class="stack">
		<input type="hidden" name="position" value={current.position} />
		<QuestionView item={current.item} answer={current.answer} reveal={current.reveal} number={current.position + 1} />
		<Alert message={form?.error} />
		{#if !current.reveal}
			<Button>{current.item.type === 'paper' ? 'Listo, siguiente' : 'Responder'}</Button>
		{/if}
	</form>

	{#if current.reveal}
		{#if nextUnanswered && !a.finished}
			<a class="next" href="{base}?q={nextUnanswered.position + 1}">Siguiente pregunta →</a>
		{:else}
			<section class="summary stack" aria-live="polite">
				<h2>Terminaste</h2>
				<p>
					{correct} de {data.nav.filter((n) => n.isCorrect !== null).length} bien{a.score !== null ? ` (${a.score} %)` : ''}. Lo que
					erraste vuelve en el repaso del día.
				</p>
				<div class="actions">
					<a href="/practice">Otra práctica</a>
					<a href="/review">Ir al repaso</a>
				</div>
			</section>
		{/if}
	{/if}

	{#if !a.finished && a.answeredCount > 0}
		<form method="POST" action="?/finish" class="end">
			<button class="link">Terminar acá</button>
		</form>
	{/if}
</main>

<style>
	.head {
		display: flex;
		justify-content: space-between;
		align-items: baseline;
		gap: 1rem;
	}
	h1 {
		margin: 0;
		font-size: 1.3rem;
	}
	.next {
		align-self: flex-end;
		font-weight: 600;
	}
	.summary {
		padding: 1rem;
		border-radius: var(--radius, 0.5rem);
		background: #e8f1f8;
	}
	.summary h2,
	.summary p {
		margin: 0;
	}
	.actions {
		display: flex;
		gap: 1.5rem;
	}
	.end {
		text-align: right;
	}
	.link {
		background: none;
		border: 0;
		padding: 0;
		color: inherit;
		opacity: 0.7;
		text-decoration: underline;
		cursor: pointer;
		font: inherit;
	}
</style>

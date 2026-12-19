<script lang="ts">
	import AttemptNav from '$lib/components/quiz/AttemptNav.svelte';
	import Countdown from '$lib/components/quiz/Countdown.svelte';
	import QuestionView from '$lib/components/quiz/QuestionView.svelte';
	import Alert from '$lib/components/ui/Alert.svelte';
	import Button from '$lib/components/ui/Button.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	const a = $derived(data.attempt);
	const current = $derived(data.current);
	const base = $derived(`/exam/${a.id}`);
	const pending = $derived(a.total - a.answeredCount);
	const isLast = $derived(current.position === a.total - 1);

	let finishForm: HTMLFormElement | undefined = $state();
	let expired = false;

	function confirmFinish(e: SubmitEvent) {
		if (expired) return;
		const msg = pending
			? `Te ${pending === 1 ? 'queda 1 pregunta' : `quedan ${pending} preguntas`} sin responder (cuentan como mal). ¿Entregás igual?`
			: '¿Entregás el simulacro?';
		if (!confirm(msg)) e.preventDefault();
	}

	function onexpire() {
		expired = true;
		finishForm?.requestSubmit();
	}
</script>

<main class="stack">
	<header class="head">
		<h1>Simulacro</h1>
		<span>{a.answeredCount} de {a.total} respondidas</span>
		{#if a.deadlineAt}<Countdown deadline={a.deadlineAt} {onexpire} />{/if}
	</header>
	<AttemptNav entries={data.nav} current={current.position} basePath={base} />

	<!-- the key resets the inputs when moving to another question -->
	{#key current.position}
		<form method="POST" action="?/answer" class="stack">
			<input type="hidden" name="position" value={current.position} />
			<QuestionView item={current.item} answer={current.answer} number={current.position + 1} />
			<Alert message={form?.error} />
			<div class="row">
				{#if current.position > 0}
					<a href="{base}?q={current.position}">← Anterior</a>
				{/if}
				<span class="spacer"></span>
				{#if !isLast}
					<a href="{base}?q={current.position + 2}">Saltear</a>
				{/if}
				<Button>{current.answered ? 'Cambiar respuesta' : 'Guardar'}{isLast ? '' : ' y seguir'}</Button>
			</div>
		</form>
	{/key}

	<form method="POST" action="?/finish" bind:this={finishForm} onsubmit={confirmFinish} class="finish">
		<Button variant="secondary">Entregar simulacro</Button>
	</form>
</main>

<style>
	.head {
		display: flex;
		align-items: baseline;
		gap: 1rem;
		position: sticky;
		top: 0;
		padding: 0.5rem 0;
		background: #fff;
		z-index: 1;
	}
	.head span {
		flex: 1;
		opacity: 0.7;
	}
	h1 {
		margin: 0;
		font-size: 1.3rem;
	}
	.row {
		display: flex;
		gap: 1rem;
		align-items: center;
	}
	.row :global(.btn) {
		width: auto;
	}
	.spacer {
		flex: 1;
	}
	.finish {
		margin-top: 1.5rem;
	}
</style>

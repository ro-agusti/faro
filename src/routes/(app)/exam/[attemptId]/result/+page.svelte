<script lang="ts">
	import QuestionView from '$lib/components/quiz/QuestionView.svelte';
	import { CATEGORY_LABEL, type CategoryName } from '$lib/quiz/labels';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const a = $derived(data.attempt);
	const graded = $derived(data.items.filter((i) => i.item.type !== 'paper'));
	const right = $derived(graded.filter((i) => i.reveal?.isCorrect === true).length);
	const misses = $derived(data.items.filter((i) => i.reveal?.isCorrect !== true && i.item.type !== 'paper'));

	let showAll = $state(false);
	const shown = $derived(showAll ? data.items : misses);
</script>

<main class="stack">
	<section class="verdict" class:ok={a.passed} class:ko={!a.passed}>
		<h1>{a.passed ? '¡Aprobado!' : 'No aprobado'}</h1>
		<p class="score">{a.score ?? 0} %</p>
		<p>
			{right} de {graded.length} bien{a.passPercent !== null ? ` · se aprueba con ${a.passPercent} %` : ''}{a.category
				? ` · ${CATEGORY_LABEL[a.category as CategoryName]}`
				: ''}
		</p>
	</section>

	<div class="row">
		<h2>{showAll ? 'Todas las preguntas' : misses.length ? 'Repasá tus errores' : 'No tuviste errores'}</h2>
		<label><input type="checkbox" bind:checked={showAll} /> Ver todas</label>
	</div>

	{#each shown as i (i.position)}
		<article class="stack">
			<QuestionView item={i.item} answer={i.answer} reveal={i.reveal} number={i.position + 1} />
			{#if i.topicId && data.topics[i.topicId]}
				<a href="/study/{data.topics[i.topicId].slug}">Repasar la ficha: {data.topics[i.topicId].name}</a>
			{/if}
		</article>
	{/each}

	<div class="row">
		<a href="/exam">Otro simulacro</a>
		<a href="/review">Ir al repaso</a>
	</div>
</main>

<style>
	.verdict {
		text-align: center;
		padding: 1.5rem 1rem;
		border-radius: var(--radius, 0.5rem);
	}
	.verdict.ok {
		background: #e3f4e8;
		color: #1d5e33;
	}
	.verdict.ko {
		background: #fdecea;
		color: #8a1c13;
	}
	.verdict h1,
	.verdict p {
		margin: 0;
	}
	.score {
		font-size: 3rem;
		font-weight: 800;
	}
	.row {
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: 1rem;
	}
	h2 {
		margin: 0;
		font-size: 1.1rem;
	}
	article {
		padding-bottom: 1.25rem;
		border-bottom: 1px solid var(--color-border, #c8d2da);
	}
</style>

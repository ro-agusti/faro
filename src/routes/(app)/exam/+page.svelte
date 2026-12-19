<script lang="ts">
	import Alert from '$lib/components/ui/Alert.svelte';
	import Button from '$lib/components/ui/Button.svelte';
	import { CATEGORIES, CATEGORY_LABEL, type CategoryName } from '$lib/quiz/labels';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	const dateFmt = new Intl.DateTimeFormat('es-AR', { dateStyle: 'short', timeStyle: 'short' });
</script>

<main class="stack">
	<h1>Simulacro de examen</h1>

	<nav class="tabs" aria-label="Categoría">
		{#each CATEGORIES as c (c)}
			<a href="?category={c}" aria-current={data.category === c ? 'page' : undefined}>{CATEGORY_LABEL[c]}</a>
		{/each}
	</nav>

	<ul class="facts">
		<li><strong>{data.config.questionCount}</strong> preguntas</li>
		<li><strong>{data.config.timeLimitMin}</strong> minutos</li>
		<li>Aprobás con <strong>{data.config.passPercent} %</strong></li>
	</ul>
	<p>
		Las preguntas y las opciones salen en orden al azar. Podés ir y volver entre preguntas y cambiar respuestas; las
		correctas se ven recién al terminar. Si se acaba el tiempo, el examen se entrega solo.
	</p>

	<Alert message={form?.error} />
	<form method="POST" action="?/start">
		<input type="hidden" name="category" value={data.category} />
		<Button>Empezar simulacro de {CATEGORY_LABEL[data.category as CategoryName]}</Button>
	</form>

	{#if data.past.length}
		<section class="stack">
			<h2>Tus simulacros</h2>
			<table>
				<tbody>
					{#each data.past as p (p.id)}
						<tr>
							<td>{dateFmt.format(new Date(p.startedAt))}</td>
							<td>{p.category ? CATEGORY_LABEL[p.category] : ''}</td>
							<td>{p.score ?? 0} %</td>
							<td class:ok={p.passed} class:ko={!p.passed}>{p.passed ? 'Aprobado' : 'No aprobado'}</td>
							<td><a href="/exam/{p.id}/result">Ver</a></td>
						</tr>
					{/each}
				</tbody>
			</table>
		</section>
	{/if}
</main>

<style>
	.tabs {
		display: flex;
		gap: 0.5rem;
		flex-wrap: wrap;
	}
	.tabs a {
		padding: 0.35rem 0.85rem;
		border: 1px solid var(--color-border, #c8d2da);
		border-radius: 999px;
		color: inherit;
		text-decoration: none;
	}
	.tabs a[aria-current='page'] {
		background: var(--color-primary, #0b3d5c);
		border-color: var(--color-primary, #0b3d5c);
		color: var(--color-on-primary, #fff);
	}
	.facts {
		display: flex;
		gap: 1.5rem;
		margin: 0;
		padding: 0;
		list-style: none;
		flex-wrap: wrap;
	}
	h2 {
		margin: 0;
		font-size: 1.05rem;
	}
	table {
		border-collapse: collapse;
		width: 100%;
	}
	td {
		padding: 0.4rem 0.5rem 0.4rem 0;
		border-bottom: 1px solid var(--color-border, #c8d2da);
	}
	.ok {
		color: #1d5e33;
		font-weight: 600;
	}
	.ko {
		color: #8a1c13;
	}
</style>

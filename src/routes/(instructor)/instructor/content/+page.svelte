<script lang="ts">
	import Badge from '$lib/components/ui/Badge.svelte';
	import { CATEGORY_LABEL } from '$lib/quiz/labels';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<main class="stack">
	<h1>Contenido</h1>
	<p class="row">
		<a href="/instructor/content/questions">Preguntas</a>
		<a href="/instructor/content/import">Importar CSV</a>
		<a href="/instructor/content/topics/new">Nuevo tema</a>
	</p>

	<h2>Temas y fichas</h2>
	{#if data.topics.length}
		<div class="table-wrap">
			<table class="table">
				<thead><tr><th>Materia</th><th>Tema</th><th>Categorías</th><th>Ficha</th><th class="num">Preguntas</th></tr></thead>
				<tbody>
					{#each data.topics as t (t.id)}
						<tr>
							<td>{t.subject}</td>
							<td><a href="/instructor/content/topics/{t.id}">{t.name}</a></td>
							<td>{t.categories.length ? t.categories.map((c) => CATEGORY_LABEL[c]).join(', ') : 'Todas'}</td>
							<td>{#if t.hasContent}<Badge tone="success">Cargada</Badge>{:else}<Badge>Falta</Badge>{/if}</td>
							<td class="num"><a href="/instructor/content/questions?topic={t.id}">{t.questions}</a></td>
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
	{:else}
		<p class="hint">Todavía no hay temas. Se crean solos al importar un CSV, o podés crearlos a mano.</p>
	{/if}
</main>

<style>
	h2 {
		margin: 0;
		font-size: 1.1rem;
	}
</style>

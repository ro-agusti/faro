<script lang="ts">
	import { page } from '$app/state';
	import Badge from '$lib/components/ui/Badge.svelte';
	import Button from '$lib/components/ui/Button.svelte';
	import SelectField from '$lib/components/ui/SelectField.svelte';
	import TextField from '$lib/components/ui/TextField.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const TYPE_LABEL = { choice: 'Opciones', numeric: 'Número', paper: 'En papel' } as const;
	const typeOptions = Object.entries(TYPE_LABEL).map(([value, label]) => ({ value, label }));
	const statusOptions = [
		{ value: 'active', label: 'Activas' },
		{ value: 'archived', label: 'Archivadas' }
	];

	const pageHref = (n: number) => {
		const p = new URLSearchParams(page.url.searchParams);
		p.set('page', String(n));
		return `?${p}`;
	};
</script>

<main class="stack">
	<p class="hint"><a href="/instructor/content">← Contenido</a></p>
	<div class="row between">
		<h1>Preguntas ({data.total})</h1>
		<a href="/instructor/content/questions/new">Nueva pregunta</a>
	</div>

	<form method="GET" class="row filters">
		<TextField label="Buscar" name="q" value={data.filter.search ?? ''} placeholder="Texto o código" />
		<SelectField label="Tema" name="topic" options={data.topics} empty="Todos" value={data.filter.topicId} />
		<SelectField label="Tipo" name="type" options={typeOptions} empty="Todos" value={data.filter.type} />
		<SelectField label="Estado" name="status" options={statusOptions} value={data.filter.status} />
		<Button inline variant="secondary">Filtrar</Button>
	</form>

	{#if data.rows.length}
		<div class="table-wrap">
			<table class="table">
				<thead><tr><th>Código</th><th>Pregunta</th><th>Tema</th><th>Tipo</th><th></th></tr></thead>
				<tbody>
					{#each data.rows as q (q.id)}
						<tr>
							<td><code>{q.externalId ?? '—'}</code></td>
							<td><a href="/instructor/content/questions/{q.id}">{q.prompt}</a></td>
							<td>{q.topicName}</td>
							<td>{TYPE_LABEL[q.type]}</td>
							<td class="badges">
								{#if q.visual}<Badge tone="info">Visual</Badge>{/if}
								{#if q.source === 'manual'}<Badge>Manual</Badge>{/if}
							</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
		{#if data.pages > 1}
			<nav class="row" aria-label="Páginas">
				{#if data.page > 1}<a href={pageHref(data.page - 1)}>← Anterior</a>{/if}
				<span class="hint">Página {data.page} de {data.pages}</span>
				{#if data.page < data.pages}<a href={pageHref(data.page + 1)}>Siguiente →</a>{/if}
			</nav>
		{/if}
	{:else}
		<p class="hint">No hay preguntas con esos filtros.</p>
	{/if}
</main>

<style>
	.between {
		justify-content: space-between;
	}
	h1 {
		margin: 0;
	}
	.filters {
		align-items: end;
	}
	code {
		white-space: nowrap;
	}
	.badges {
		white-space: nowrap;
	}
</style>

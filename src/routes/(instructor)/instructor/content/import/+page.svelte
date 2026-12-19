<script lang="ts">
	import Visual from '$lib/components/engine/Visual.svelte';
	import Alert from '$lib/components/ui/Alert.svelte';
	import Badge from '$lib/components/ui/Badge.svelte';
	import Button from '$lib/components/ui/Button.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	type Status = 'create' | 'update' | 'unchanged' | 'error';
	const STATUS: Record<Status, { label: string; tone: 'success' | 'info' | 'neutral' | 'error' }> = {
		error: { label: 'Con errores', tone: 'error' },
		create: { label: 'Nueva', tone: 'success' },
		update: { label: 'Actualiza', tone: 'info' },
		unchanged: { label: 'Sin cambios', tone: 'neutral' }
	};
	const ORDER: Status[] = ['error', 'create', 'update', 'unchanged'];

	const preview = $derived(form?.step === 'preview' ? form : null);
	const toImport = $derived(preview ? preview.plan.counts.create + preview.plan.counts.update : 0);

	let filter = $state<Status | 'all'>('all');
	const rows = $derived(
		(preview?.plan.rows ?? [])
			.filter((r) => filter === 'all' || r.status === filter)
			.toSorted((a, b) => ORDER.indexOf(a.status) - ORDER.indexOf(b.status) || a.line - b.line)
	);

	const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
	const dateFmt = new Intl.DateTimeFormat('es-AR', { dateStyle: 'short', timeStyle: 'short' });

	function confirmArchive(e: SubmitEvent, filename: string, active: number) {
		const msg = `¿Archivar ${plural(active, 'pregunta', 'preguntas')} de "${filename}"? Dejan de aparecer en la práctica y el simulacro, pero quedan en el historial de los alumnos.`;
		if (!confirm(msg)) e.preventDefault();
	}
</script>

<main class="stack page">
	<h1>Importar preguntas</h1>

	<section class="stack">
		<p>
			Subí un CSV con las columnas de la <a href="/instructor/content/import/template.csv">plantilla</a>. Si un
			<code>codigo</code> ya existe, la pregunta se actualiza en vez de duplicarse. Antes de importar vas a ver una vista previa.
		</p>
		<form method="POST" action="?/preview" enctype="multipart/form-data" class="upload">
			<input type="file" name="file" accept=".csv,text/csv" required />
			<Button>Ver vista previa</Button>
		</form>
		<Alert message={form && 'error' in form ? form.error : null} />
		{#if form?.step === 'done'}
			<Alert
				tone="info"
				message={`Listo: se importó "${form.filename}" (${plural(form.counts.create, 'nueva', 'nuevas')}, ${plural(form.counts.update, 'actualizada', 'actualizadas')}${form.counts.error ? `, ${form.counts.error} con errores salteadas` : ''}).${form.newTopics.length ? ` Temas nuevos: ${form.newTopics.join(', ')}.` : ''}`}
			/>
		{:else if form?.step === 'archived'}
			<Alert tone="info" message={`Se archivaron ${plural(form.archived, 'pregunta', 'preguntas')}.`} />
		{/if}
	</section>

	{#if preview}
		<section class="stack">
			<h2>Vista previa de {preview.filename}</h2>

			{#if preview.plan.fileErrors.length}
				{#each preview.plan.fileErrors as message (message)}
					<Alert {message} />
				{/each}
			{:else}
				<div class="filters" role="group" aria-label="Filtrar filas">
					<button type="button" class:active={filter === 'all'} onclick={() => (filter = 'all')}>
						Todas ({preview.plan.rows.length})
					</button>
					{#each ORDER as status (status)}
						{#if preview.plan.counts[status]}
							<button type="button" class:active={filter === status} onclick={() => (filter = status)}>
								{STATUS[status].label} ({preview.plan.counts[status]})
							</button>
						{/if}
					{/each}
				</div>

				{#if preview.plan.newTopics.length}
					<Alert tone="info" message={`Se van a crear estos temas: ${preview.plan.newTopics.join(', ')}.`} />
				{/if}

				<div class="table-wrap">
					<table>
						<thead>
							<tr><th>Línea</th><th>Código</th><th>Estado</th><th>Pregunta</th><th>Tema</th><th>Visual</th></tr>
						</thead>
						<tbody>
							{#each rows as row (row.line)}
								<tr>
									<td>{row.line}</td>
									<td><code>{row.externalId || '—'}</code></td>
									<td><Badge tone={STATUS[row.status].tone}>{STATUS[row.status].label}</Badge></td>
									<td class="prompt">
										{row.draft?.prompt ?? ''}
										{#if row.errors.length}
											<ul class="notes error">{#each row.errors as e (e)}<li>{e}</li>{/each}</ul>
										{/if}
										{#if row.warnings.length}
											<ul class="notes">{#each row.warnings as w (w)}<li>{w}</li>{/each}</ul>
										{/if}
										{#if row.status === 'update'}
											<ul class="notes">
												{#if row.changes.length}<li>Cambia: {row.changes.join(', ')}</li>{/if}
												{#if row.restores}<li>Estaba archivada: se vuelve a activar</li>{/if}
											</ul>
										{/if}
									</td>
									<td>{row.draft?.topicName ?? ''}</td>
									<td class="visual">
										{#if row.draft?.visual}<Visual spec={row.draft.visual} />{/if}
									</td>
								</tr>
							{/each}
						</tbody>
					</table>
				</div>

				<form method="POST" action="?/commit" class="stack">
					<input type="hidden" name="filename" value={preview.filename} />
					<textarea name="csv" hidden readonly value={preview.csv}></textarea>
					<Button disabled={toImport === 0}>
						{toImport === 0 ? 'No hay nada nuevo para importar' : `Importar ${plural(toImport, 'pregunta', 'preguntas')}`}
					</Button>
					{#if preview.plan.counts.error}
						<p class="hint">
							{plural(preview.plan.counts.error, 'fila con errores se saltea', 'filas con errores se saltean')}: corregilas en el CSV y volvé a subirlo.
						</p>
					{/if}
				</form>
			{/if}
		</section>
	{/if}

	<section class="stack">
		<h2>Cargas anteriores</h2>
		{#if data.batches.length === 0}
			<p class="hint">Todavía no se importó ningún archivo.</p>
		{:else}
			<div class="table-wrap">
				<table>
					<thead>
						<tr><th>Archivo</th><th>Fecha</th><th>Por</th><th>Preguntas</th><th>Activas</th><th></th></tr>
					</thead>
					<tbody>
						{#each data.batches as batch (batch.id)}
							<tr>
								<td>{batch.filename}</td>
								<td>{dateFmt.format(new Date(batch.createdAt))}</td>
								<td>{batch.importedBy ?? '—'}</td>
								<td>{batch.rowCount}</td>
								<td>{batch.activeCount}</td>
								<td>
									{#if batch.activeCount > 0}
										<form method="POST" action="?/archive" onsubmit={(e) => confirmArchive(e, batch.filename, batch.activeCount)}>
											<input type="hidden" name="batchId" value={batch.id} />
											<Button variant="secondary">Archivar</Button>
										</form>
									{/if}
								</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
			<p class="hint">"Activas" cuenta las preguntas de esa carga que no están archivadas ni fueron actualizadas por una carga posterior.</p>
		{/if}
	</section>
</main>

<style>
	.page {
		max-width: 72rem;
		margin: 0 auto;
		padding: 1.5rem 1rem 3rem;
	}
	.upload {
		display: flex;
		flex-wrap: wrap;
		gap: 0.75rem;
		align-items: center;
	}
	.upload :global(.btn) {
		width: auto;
	}
	.filters {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
	}
	.filters button {
		padding: 0.35rem 0.75rem;
		border: 1px solid var(--color-border, #c8d2da);
		border-radius: 999px;
		background: transparent;
		font: inherit;
		font-size: 0.9rem;
		cursor: pointer;
	}
	.filters button.active {
		background: var(--color-primary, #0b3d5c);
		border-color: var(--color-primary, #0b3d5c);
		color: var(--color-on-primary, #fff);
	}
	.table-wrap {
		overflow-x: auto;
	}
	table {
		width: 100%;
		border-collapse: collapse;
		font-size: 0.9rem;
	}
	th,
	td {
		padding: 0.5rem;
		border-bottom: 1px solid var(--color-border, #c8d2da);
		text-align: left;
		vertical-align: top;
	}
	td :global(.btn) {
		width: auto;
		padding: 0.35rem 0.75rem;
	}
	.prompt {
		min-width: 18rem;
	}
	td code {
		white-space: nowrap;
	}
	.visual {
		width: 8rem;
	}
	.notes {
		margin: 0.35rem 0 0;
		padding-left: 1.1rem;
		font-size: 0.85rem;
		opacity: 0.8;
	}
	.notes.error {
		color: #8a1c13;
		opacity: 1;
	}
	.hint {
		margin: 0;
		font-size: 0.85rem;
		opacity: 0.7;
	}
</style>

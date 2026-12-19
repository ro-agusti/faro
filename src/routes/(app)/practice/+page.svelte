<script lang="ts">
	import Alert from '$lib/components/ui/Alert.svelte';
	import Button from '$lib/components/ui/Button.svelte';
	import { MODE_LABEL } from '$lib/quiz/labels';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	const dateFmt = new Intl.DateTimeFormat('es-AR', { dateStyle: 'short' });
</script>

<main class="stack">
	<h1>Practicar</h1>
	<p>Respondés de a una y ves enseguida si está bien, con la explicación.</p>
	<Alert message={form?.error} />

	<section class="stack">
		<h2>Rápida</h2>
		<form method="POST" action="?/quick">
			<Button>10 preguntas al azar</Button>
		</form>
	</section>

	<section class="stack">
		<h2>Por materia</h2>
		{#if data.subjects.length}
			<form method="POST" action="?/subject" class="row">
				<select name="subject" required aria-label="Materia">
					{#each data.subjects as s (s)}<option value={s}>{s}</option>{/each}
				</select>
				<Button>Empezar</Button>
			</form>
		{:else}
			<p class="hint">Todavía no hay materias cargadas.</p>
		{/if}
	</section>

	<section class="stack">
		<h2>Tus errores</h2>
		{#if data.mistakes > 0}
			<form method="POST" action="?/mistakes">
				<Button variant="secondary">Repasar {data.mistakes} {data.mistakes === 1 ? 'pregunta' : 'preguntas'} que erraste</Button>
			</form>
		{:else}
			<p class="hint">No tenés errores pendientes.</p>
		{/if}
	</section>

	{#if data.recent.length}
		<section class="stack">
			<h2>Últimas prácticas</h2>
			<ul class="recent">
				{#each data.recent as a (a.id)}
					<li>
						<a href="/practice/{a.id}">{MODE_LABEL[a.mode]}{a.subject ? ` · ${a.subject}` : ''}</a>
						<span>{dateFmt.format(new Date(a.startedAt))} · {a.score ?? '—'} %</span>
					</li>
				{/each}
			</ul>
		</section>
	{/if}
</main>

<style>
	h2 {
		margin: 0;
		font-size: 1.05rem;
	}
	.row {
		display: flex;
		gap: 0.5rem;
	}
	.row :global(.btn) {
		width: auto;
	}
	select {
		flex: 1;
		padding: 0.65rem 0.75rem;
		border: 1px solid var(--color-border, #c8d2da);
		border-radius: var(--radius, 0.5rem);
		font: inherit;
	}
	.hint {
		margin: 0;
		opacity: 0.7;
	}
	.recent {
		margin: 0;
		padding: 0;
		list-style: none;
		display: grid;
		gap: 0.35rem;
	}
	.recent li {
		display: flex;
		justify-content: space-between;
		gap: 1rem;
	}
	.recent span {
		opacity: 0.7;
	}
</style>

<script lang="ts">
	import PageHeader from '$lib/components/layout/PageHeader.svelte';
	import ExploreCards from '$lib/components/engine/ExploreCards.svelte';
	import ActionCard from '$lib/components/ui/ActionCard.svelte';
	import Alert from '$lib/components/ui/Alert.svelte';
	import Button from '$lib/components/ui/Button.svelte';
	import Icon from '$lib/components/ui/Icon.svelte';
	import { MODE_LABEL } from '$lib/quiz/labels';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	const dateFmt = new Intl.DateTimeFormat('es-AR', { dateStyle: 'short' });
</script>

<main class="page">
	<PageHeader title="Practicar" hint="Respondés de a una y ves enseguida si está bien, con la explicación." />
	<Alert message={form?.error} />

	<div class="actions">
		<ActionCard action="?/quick" icon="shuffle" title="Práctica rápida" description="10 preguntas al azar de todas las materias." featured />
		{#if data.mistakes > 0}
			<ActionCard
				action="?/mistakes"
				icon="mistake"
				title="Tus errores"
				description={`Volvé a las ${data.mistakes} ${data.mistakes === 1 ? 'pregunta' : 'preguntas'} que erraste.`}
			/>
		{:else}
			<ActionCard href="/progress" icon="mistake" title="Tus errores" description="No tenés errores pendientes. Mirá tu progreso." />
		{/if}
	</div>

	<section class="card stack">
		<div class="title">
			<span class="icon-circle"><Icon name="layers" /></span>
			<div>
				<h2>Por materia</h2>
				<p class="hint">Elegí una materia y respondé 10 preguntas de esa.</p>
			</div>
		</div>
		{#if data.subjects.length}
			<form method="POST" action="?/subject" class="row">
				<select name="subject" required aria-label="Materia">
					{#each data.subjects as s (s)}<option value={s}>{s}</option>{/each}
				</select>
				<Button inline icon="arrow">Empezar</Button>
			</form>
		{:else}
			<p class="hint">Todavía no hay materias cargadas.</p>
		{/if}
	</section>

	<section class="stack">
		<h2>Explorar sin preguntas</h2>
		<p class="hint">Mirá cada caso las veces que quieras.</p>
		<ExploreCards />
	</section>

	{#if data.recent.length}
		<section class="stack">
			<h2>Últimas prácticas</h2>
			<ul class="recent card">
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
		font-size: 1.1rem;
	}
	.title {
		display: flex;
		align-items: center;
		gap: 0.9rem;
	}
	select {
		flex: 1;
		min-width: 12rem;
	}
	.recent {
		margin: 0;
		list-style: none;
		display: grid;
		gap: 0.5rem;
	}
	.recent li {
		display: flex;
		justify-content: space-between;
		gap: 1rem;
	}
	.recent span {
		color: var(--color-muted);
	}
</style>

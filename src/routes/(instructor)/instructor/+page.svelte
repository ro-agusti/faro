<script lang="ts">
	import WeakTopics from '$lib/components/instructor/WeakTopics.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const dateFmt = new Intl.DateTimeFormat('es-AR', { dateStyle: 'medium', timeZone: 'UTC' });
</script>

<main class="stack">
	<h1>Panel del instructor</h1>

	<ul class="tiles">
		<li><a href="/instructor/students"><strong>{data.totals.students}</strong> alumnos</a></li>
		<li><a href="/instructor/students"><strong>{data.totals.inactive}</strong> sin practicar en {data.inactiveDays} días</a></li>
		<li><a href="/instructor/students"><strong>{data.totals.neverSignedIn}</strong> con la contraseña temporal sin cambiar</a></li>
		{#if data.google}
			<li><a href="/instructor/students#pendientes"><strong>{data.totals.pending}</strong> emails habilitados sin entrar</a></li>
		{/if}
	</ul>

	<section class="stack">
		<h2>Temas con más errores</h2>
		<WeakTopics topics={data.weak} windowDays={data.windowDays} />
	</section>

	<section class="stack">
		<div class="row"><h2>Grupos</h2><a href="/instructor/groups">Administrar</a></div>
		{#if data.groups.length}
			<table class="table">
				<thead><tr><th>Grupo</th><th class="num">Alumnos</th><th>Examen</th></tr></thead>
				<tbody>
					{#each data.groups as g (g.id)}
						<tr>
							<td><a href="/instructor/groups/{g.id}">{g.name}</a></td>
							<td class="num">{g.students}</td>
							<td>{g.examDate ? dateFmt.format(new Date(g.examDate)) : '—'}</td>
						</tr>
					{/each}
				</tbody>
			</table>
		{:else}
			<p class="hint">Todavía no hay grupos. <a href="/instructor/groups">Creá el primero</a>.</p>
		{/if}
	</section>

	<section class="stack">
		<h2>Contenido</h2>
		<p class="row">
			<a href="/instructor/content">Fichas y preguntas</a>
			<a href="/instructor/content/import">Importar CSV</a>
			<a href="/instructor/exam">Formato del simulacro</a>
		</p>
	</section>
</main>

<style>
	h2 {
		margin: 0;
		font-size: 1.15rem;
	}
	.tiles {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(12rem, 1fr));
		gap: 0.75rem;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.tiles a {
		display: block;
		padding: 1rem;
		border: 1px solid var(--color-border, #c8d2da);
		border-radius: var(--radius, 0.5rem);
		color: inherit;
		text-decoration: none;
	}
	.tiles strong {
		display: block;
		font-size: 1.8rem;
	}
	.row {
		justify-content: space-between;
	}
</style>

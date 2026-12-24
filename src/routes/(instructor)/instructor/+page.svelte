<script lang="ts">
	import PageHeader from '$lib/components/layout/PageHeader.svelte';
	import WeakTopics from '$lib/components/instructor/WeakTopics.svelte';
	import ActionCard from '$lib/components/ui/ActionCard.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const dateFmt = new Intl.DateTimeFormat('es-AR', { dateStyle: 'medium', timeZone: 'UTC' });
</script>

<main class="page">
	<PageHeader title="Panel del instructor" hint="Cómo vienen tus alumnos y qué podés hacer desde acá." />

	<ul class="tiles">
		<li><a href="/instructor/students"><strong>{data.totals.students}</strong> alumnos</a></li>
		<li><a href="/instructor/students"><strong>{data.totals.inactive}</strong> sin practicar en {data.inactiveDays} días</a></li>
		<li><a href="/instructor/students"><strong>{data.totals.neverSignedIn}</strong> con la contraseña temporal sin cambiar</a></li>
		{#if data.google}
			<li><a href="/instructor/students#pendientes"><strong>{data.totals.pending}</strong> emails habilitados sin entrar</a></li>
		{/if}
	</ul>

	<section class="stack">
		<h2>Qué querés hacer</h2>
		<div class="actions two">
			<ActionCard href="/instructor/students" icon="user" title="Crear cuentas" description="Pegá una lista de emails y repartí las contraseñas temporales." featured />
			<ActionCard href="/instructor/content" icon="book" title="Fichas y preguntas" description="Escribí la teoría de cada tema y editá las preguntas." />
			<ActionCard href="/instructor/content/import" icon="upload" title="Importar CSV" description="Subí un banco de preguntas desde una planilla." />
			<ActionCard href="/instructor/exam" icon="clipboard" title="Formato del simulacro" description="Cantidad de preguntas, tiempo y % para aprobar." />
		</div>
	</section>

	<section class="stack">
		<h2>Temas con más errores</h2>
		<div class="card"><WeakTopics topics={data.weak} windowDays={data.windowDays} /></div>
	</section>

	<section class="stack">
		<div class="row"><h2>Grupos</h2><a href="/instructor/groups">Administrar</a></div>
		{#if data.groups.length}
			<div class="table-wrap">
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
			</div>
		{:else}
			<p class="hint">Todavía no hay grupos. <a href="/instructor/groups">Creá el primero</a>.</p>
		{/if}
	</section>

</main>

<style>
	h2 {
		margin: 0;
		font-size: 1.15rem;
	}
	.two {
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 22rem), 1fr));
	}

	.row {
		justify-content: space-between;
	}
</style>

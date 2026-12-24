<script lang="ts">
	import GroupFields from '$lib/components/instructor/GroupFields.svelte';
	import Alert from '$lib/components/ui/Alert.svelte';
	import Button from '$lib/components/ui/Button.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	const dateFmt = new Intl.DateTimeFormat('es-AR', { dateStyle: 'medium', timeZone: 'UTC' });
	const staffName = $derived(Object.fromEntries(data.staff.map((s) => [s.id, s.fullName ?? s.email])));
</script>

<main class="stack">
	<h1>Grupos</h1>

	{#if data.groups.length}
		<div class="table-wrap">
			<table class="table">
				<thead><tr><th>Grupo</th><th class="num">Alumnos</th><th>Examen</th><th>Instructor</th></tr></thead>
				<tbody>
					{#each data.groups as g (g.id)}
						<tr>
							<td><a href="/instructor/groups/{g.id}">{g.name}</a></td>
							<td class="num">{g.students}</td>
							<td>{g.examDate ? dateFmt.format(new Date(g.examDate)) : '—'}</td>
							<td>{g.instructorId ? (staffName[g.instructorId] ?? '—') : '—'}</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
	{:else}
		<p class="hint">Todavía no hay grupos.</p>
	{/if}

	<section class="stack">
		<h2>Nuevo grupo</h2>
		<form method="POST" action="?/create" class="stack">
			<GroupFields staff={data.staff} />
			<Alert message={form?.error} />
			<Button inline>Crear grupo</Button>
		</form>
	</section>
</main>

<style>
	h2 {
		margin: 0;
		font-size: 1.1rem;
	}
</style>

<script lang="ts">
	import GroupFields from '$lib/components/instructor/GroupFields.svelte';
	import WeakTopics from '$lib/components/instructor/WeakTopics.svelte';
	import Alert from '$lib/components/ui/Alert.svelte';
	import Badge from '$lib/components/ui/Badge.svelte';
	import Button from '$lib/components/ui/Button.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	const dateFmt = new Intl.DateTimeFormat('es-AR', { dateStyle: 'short' });
	const daysToExam = $derived(
		data.group.examDate ? Math.ceil((new Date(`${data.group.examDate}T00:00:00Z`).getTime() - Date.now()) / 86_400_000) : null
	);
</script>

<main class="stack">
	<p class="hint"><a href="/instructor/groups">← Grupos</a></p>
	<h1>{data.group.name}</h1>
	{#if daysToExam !== null && daysToExam >= 0}
		<p><strong>Faltan {daysToExam} {daysToExam === 1 ? 'día' : 'días'}</strong> para el examen.</p>
	{/if}

	<section class="stack">
		<h2>Temas con más errores del grupo</h2>
		<WeakTopics topics={data.weak} windowDays={data.windowDays} />
	</section>

	<section class="stack">
		<div class="row between">
			<h2>Alumnos ({data.students.length})</h2>
			<a href="/instructor/students?group={data.group.id}">Sumar o mover alumnos</a>
		</div>
		{#if data.students.length}
			<div class="table-wrap">
				<table class="table">
					<thead>
						<tr><th>Alumno</th><th class="num">Respuestas (30 d)</th><th class="num">% bien</th><th>Última actividad</th><th>Último simulacro</th></tr>
					</thead>
					<tbody>
						{#each data.students as s (s.id)}
							<tr>
								<td>{s.fullName ?? s.email}{#if s.fullName}<div class="hint">{s.email}</div>{/if}</td>
								<td class="num">{s.answered}</td>
								<td class="num">{s.accuracy ?? '—'}{s.accuracy !== null ? ' %' : ''}</td>
								<td>{s.lastActivity ? dateFmt.format(new Date(s.lastActivity)) : 'Nunca'}</td>
								<td>
									{#if s.lastExamScore !== null}
										<Badge tone={s.lastExamPassed ? 'success' : 'error'}>{s.lastExamScore} %</Badge>
									{:else}—{/if}
								</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		{:else}
			<p class="hint">El grupo no tiene alumnos todavía.</p>
		{/if}
	</section>

	<section class="stack">
		<h2>Datos del grupo</h2>
		<form method="POST" action="?/save" class="stack">
			<GroupFields staff={data.staff} values={data.group} />
			<Alert message={form && 'error' in form ? form.error : null} />
			<Alert tone="info" message={form && 'saved' in form ? 'Guardado.' : null} />
			<Button inline>Guardar</Button>
		</form>
		<form
			method="POST"
			action="?/delete"
			onsubmit={(e) => {
				if (!confirm(`¿Borrar el grupo "${data.group.name}"? Los alumnos quedan sin grupo; no se borra su historial.`)) e.preventDefault();
			}}
		>
			<Button variant="danger" inline>Borrar grupo</Button>
		</form>
	</section>
</main>

<style>
	h1,
	h2 {
		margin: 0;
	}
	h2 {
		font-size: 1.1rem;
	}
	.between {
		justify-content: space-between;
	}
</style>

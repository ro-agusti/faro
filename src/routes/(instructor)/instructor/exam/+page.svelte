<script lang="ts">
	import { enhance } from '$app/forms';
	import Alert from '$lib/components/ui/Alert.svelte';
	import Badge from '$lib/components/ui/Badge.svelte';
	import Button from '$lib/components/ui/Button.svelte';
	import TextField from '$lib/components/ui/TextField.svelte';
	import { CATEGORIES, CATEGORY_LABEL } from '$lib/quiz/labels';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	// Live total of the distribution, so the instructor sees what is left to draw at random
	let questionCount = $state(0);
	let counts = $state<Record<string, string>>({});
	$effect.pre(() => {
		questionCount = data.config.questionCount;
		counts = Object.fromEntries(data.subjects.map((s) => [s.name, s.count?.toString() ?? '']));
	});
	const fixed = $derived(Object.values(counts).reduce((sum, v) => sum + (Number(v) || 0), 0));
	const range = (key: keyof typeof data.limits) => ({ min: data.limits[key][0], max: data.limits[key][1] });
</script>

<main class="stack">
	<h1>Simulacro oficial</h1>
	<nav class="row" aria-label="Categoría">
		{#each CATEGORIES as c (c)}
			<a href="?category={c}" aria-current={c === data.category ? 'page' : undefined}>{CATEGORY_LABEL[c]}</a>
		{/each}
	</nav>

	{#if data.saved}
		<p><Badge tone="success">Formato guardado</Badge></p>
	{:else}
		<Alert tone="info" message="Todavía usa los valores de prueba (40 preguntas, 60 minutos, 70 %). Guardá el formato real cuando la escuela lo confirme." />
	{/if}

	<form method="POST" class="stack" use:enhance={() => ({ update }) => update({ reset: false })}>
		<div class="row">
			<TextField label="Preguntas" name="questionCount" type="number" {...range('questionCount')} required bind:value={questionCount} />
			<TextField label="Tiempo (minutos)" name="timeLimitMin" type="number" {...range('timeLimitMin')} required value={data.config.timeLimitMin} />
			<TextField label="Para aprobar (%)" name="passPercent" type="number" {...range('passPercent')} required value={data.config.passPercent} />
		</div>

		<h2>Preguntas por materia</h2>
		<p class="hint">
			Vacío = sin cantidad fija. Lo que no se reparte sale al azar de cualquier materia. En luces, balizamiento y sonidos la mitad
			la arma el motor.
		</p>
		{#if data.subjects.length}
			<div class="table-wrap">
				<table class="table">
					<tbody>
						{#each data.subjects as s (s.name)}
							<tr>
								<td>
									<label for="dist-{s.name}">{s.name}</label>
									{#if !s.available}<Badge tone="error">Sin preguntas</Badge>{/if}
								</td>
								<td class="num">
									<input id="dist-{s.name}" name="dist:{s.name}" type="number" min="0" inputmode="numeric" bind:value={counts[s.name]} />
								</td>
							</tr>
						{/each}
					</tbody>
					<tfoot>
						<tr>
							<th>Fijas / total</th>
							<th class="num" class:over={fixed > questionCount}>{fixed} / {questionCount}</th>
						</tr>
					</tfoot>
				</table>
			</div>
		{:else}
			<p class="hint">Esta categoría todavía no tiene preguntas.</p>
		{/if}

		<Alert message={form?.error} />
		<Alert tone="info" message={form?.saved ? 'Guardado. Los próximos simulacros usan este formato.' : null} />
		<Button inline>Guardar formato</Button>
	</form>
</main>

<style>
	h1,
	h2 {
		margin: 0;
	}
	nav a[aria-current='page'] {
		font-weight: 600;
		text-decoration: none;
	}
	input {
		width: 5rem;
		padding: 0.4rem 0.5rem;
		font: inherit;
		text-align: right;
		border: 1px solid var(--color-border, #c8d2da);
		border-radius: var(--radius, 0.5rem);
	}
	.over {
		color: #8a1c13;
	}
</style>

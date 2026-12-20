<script lang="ts">
	import { page } from '$app/state';
	import Visual from '$lib/components/engine/Visual.svelte';
	import Alert from '$lib/components/ui/Alert.svelte';
	import Button from '$lib/components/ui/Button.svelte';
	import SelectField from '$lib/components/ui/SelectField.svelte';
	import TextAreaField from '$lib/components/ui/TextAreaField.svelte';
	import TextField from '$lib/components/ui/TextField.svelte';
	import { parseVisual, VisualCodeError, type VisualSpec } from '$lib/engine/visual';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	// Values: what was just submitted (on error), else the stored question
	const f = $derived(form && 'fields' in form ? form.fields : data.fields);
	const topicId = $derived(form && 'topicId' in form ? form.topicId : data.topicId);
	const q = $derived(data.question);

	let type = $state('choice');
	let visualCode = $state('');
	$effect.pre(() => {
		type = f?.tipo || 'choice';
		visualCode = f?.visual ?? '';
	});

	const preview = $derived.by((): { spec: VisualSpec | null; error: string | null } => {
		if (!visualCode.trim()) return { spec: null, error: null };
		try {
			return { spec: parseVisual(visualCode), error: null };
		} catch (e) {
			return { spec: null, error: e instanceof VisualCodeError ? e.message : 'Código inválido' };
		}
	});

	const typeOptions = [
		{ value: 'choice', label: 'Opciones (A–D)' },
		{ value: 'numeric', label: 'Número (se resuelve en papel y se escribe el resultado)' },
		{ value: 'paper', label: 'En papel (lo corrige el instructor)' }
	];
	const letters = ['a', 'b', 'c', 'd'] as const;
	const saved = $derived((form && 'saved' in form) || page.url.searchParams.has('saved'));
</script>

<main class="stack">
	<p class="hint"><a href="/instructor/content/questions">← Preguntas</a></p>
	<h1>{q ? 'Editar pregunta' : 'Nueva pregunta'}</h1>
	{#if q?.archived}<Alert tone="info" message="Esta pregunta está archivada: no aparece en la práctica ni en el simulacro." />{/if}
	{#if q?.source === 'csv'}
		<p class="hint">Vino de un CSV: si volvés a importar un archivo con el mismo código, esos datos reemplazan estos cambios.</p>
	{/if}

	<form method="POST" action="?/save" class="stack">
		<div class="row top">
			<SelectField label="Tema" name="topicId" options={data.topics} empty="Elegí un tema" value={topicId} required />
			<SelectField label="Tipo" name="tipo" options={typeOptions} value={type} onchange={(e) => (type = e.currentTarget.value)} />
			<TextField label="Código" name="codigo" value={f?.codigo ?? ''} hint="Opcional. Es la columna codigo del CSV." />
		</div>

		<TextAreaField label="Pregunta" name="pregunta" rows={3} required value={f?.pregunta ?? ''} />

		{#if type === 'choice'}
			<fieldset class="stack">
				<legend>Opciones: marcá la correcta</legend>
				{#each letters as l, i (l)}
					<div class="option">
						<input type="radio" name="correcta" value={l.toUpperCase()} checked={f?.correcta === l.toUpperCase()} aria-label="La {l.toUpperCase()} es la correcta" />
						<TextField label="Opción {l.toUpperCase()}" name="opcion_{l}" value={f?.[`opcion_${l}`] ?? ''} required={i < 2} />
					</div>
				{/each}
			</fieldset>
		{:else if type === 'numeric'}
			<div class="row">
				<TextField label="Respuesta" name="respuesta" inputmode="decimal" required value={f?.respuesta ?? ''} />
				<TextField label="Tolerancia (±)" name="tolerancia" inputmode="decimal" value={f?.tolerancia ?? ''} hint="Vacía = 0." />
				<TextField label="Unidad" name="unidad" value={f?.unidad ?? ''} placeholder="mn, °, nudos…" />
			</div>
		{:else}
			<p class="hint">El alumno ve el enunciado y "Resolvelo en papel y mostráselo al instructor". No entra en el simulacro.</p>
		{/if}

		<TextAreaField label="Explicación" name="explicacion" rows={3} value={f?.explicacion ?? ''} hint="Se muestra después de responder." />

		<div class="row top">
			<TextField
				label="Visual (opcional)"
				name="visual"
				bind:value={visualCode}
				placeholder="vessel:trawling:bow:night"
				hint="Luces, marcas, boyas o sonidos del motor. Ver la lista en la ayuda de abajo."
			/>
			<div class="preview">
				{#if preview.spec}<Visual spec={preview.spec} />{:else if preview.error}<p class="error">{preview.error}</p>{/if}
			</div>
		</div>

		{#if form && 'errors' in form}
			{#each form.errors as message (message)}<Alert {message} />{/each}
		{/if}
		<Alert tone="info" message={saved ? 'Guardado.' : null} />
		<Button inline>{q ? 'Guardar' : 'Crear pregunta'}</Button>
	</form>

	{#if q}
		<form method="POST" action={q.archived ? '?/restore' : '?/archive'}>
			<Button variant={q.archived ? 'secondary' : 'danger'} inline>{q.archived ? 'Volver a activar' : 'Archivar'}</Button>
		</form>
	{/if}

	<details>
		<summary>Códigos visuales</summary>
		<ul class="hint">
			<li><code>vessel:&lt;tipo&gt;:&lt;bow|stern|port|starboard&gt;:&lt;night|day&gt;</code> — p. ej. <code>vessel:nuc:port:day</code></li>
			<li><code>buoy:&lt;tipo&gt;:&lt;night|day&gt;</code> — p. ej. <code>buoy:cardinal_s:night</code></li>
			<li><code>light:&lt;ritmo&gt;:&lt;período&gt;:&lt;color&gt;</code> — p. ej. <code>light:Q(6)+LFl:15:white</code></li>
			<li><code>sound:&lt;patrón&gt;</code> — p. ej. <code>sound:LSS</code></li>
		</ul>
	</details>
</main>

<style>
	h1 {
		margin: 0;
	}
	.top {
		align-items: start;
	}
	fieldset {
		border: 1px solid var(--color-border, #c8d2da);
		border-radius: var(--radius, 0.5rem);
		padding: 0.5rem 0.75rem 0.75rem;
	}
	.option {
		display: grid;
		grid-template-columns: auto 1fr;
		gap: 0.75rem;
		align-items: end;
	}
	.option input[type='radio'] {
		width: 1.2rem;
		height: 1.2rem;
		margin-bottom: 0.8rem;
	}
	.preview {
		width: 14rem;
	}
	.error {
		color: #8a1c13;
		font-size: 0.85rem;
	}
</style>

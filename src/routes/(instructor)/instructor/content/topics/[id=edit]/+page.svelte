<script lang="ts">
	import { page } from '$app/state';
	import Alert from '$lib/components/ui/Alert.svelte';
	import Button from '$lib/components/ui/Button.svelte';
	import TextAreaField from '$lib/components/ui/TextAreaField.svelte';
	import TextField from '$lib/components/ui/TextField.svelte';
	import { CATEGORIES, CATEGORY_LABEL } from '$lib/quiz/labels';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	const t = $derived(data.topic);
	const v = $derived(form && 'values' in form ? form.values : null);
	const saved = $derived((form && 'saved' in form) || page.url.searchParams.has('saved'));
</script>

<main class="stack">
	<p class="hint"><a href="/instructor/content">← Contenido</a></p>
	<h1>{t ? t.name : 'Nuevo tema'}</h1>

	<form method="POST" class="stack">
		<div class="row fields">
			<TextField label="Nombre" name="name" required value={v?.name ?? t?.name ?? ''} />
			<TextField
				label="Materia"
				name="subject"
				value={v?.subject ?? t?.subject ?? ''}
				hint="La del programa de Prefectura. Vacía = el nombre. Se usa para el reparto del simulacro."
			/>
			<TextField
				label="Dirección"
				name="slug"
				value={v?.slug ?? t?.slug ?? ''}
				hint="Para el link /study/… Vacía = se arma con el nombre."
			/>
			<TextField label="Orden" name="sortOrder" type="number" value={v?.sortOrder ?? t?.sortOrder ?? 0} />
		</div>

		<fieldset class="row">
			<legend>Categorías (ninguna = todas)</legend>
			{#each CATEGORIES as c (c)}
				<label><input type="checkbox" name="categories" value={c} checked={t?.categories.includes(c) ?? false} /> {CATEGORY_LABEL[c]}</label>
			{/each}
		</fieldset>

		<TextAreaField
			label="Ficha teórica"
			name="content"
			rows={16}
			value={v?.content ?? t?.content ?? ''}
			hint="Texto que el alumno ve al repasar el tema. Separá los párrafos con una línea en blanco."
		/>

		<Alert message={form && 'error' in form ? form.error : null} />
		<Alert tone="info" message={saved ? 'Guardado.' : null} />
		<div class="row">
			<Button inline>{t ? 'Guardar' : 'Crear tema'}</Button>
			{#if t}<a href="/study/{t.slug}" target="_blank">Ver como alumno</a>{/if}
		</div>
	</form>
</main>

<style>
	.fields {
		align-items: start;
	}
	fieldset {
		border: 1px solid var(--color-border, #c8d2da);
		border-radius: var(--radius, 0.5rem);
		padding: 0.5rem 0.75rem 0.75rem;
	}
</style>

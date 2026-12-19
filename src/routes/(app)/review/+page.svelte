<script lang="ts">
	import Alert from '$lib/components/ui/Alert.svelte';
	import Button from '$lib/components/ui/Button.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	const now = $derived(Math.min(data.due, data.batch));
</script>

<main class="stack">
	<h1>Repaso del día</h1>
	<p>
		La app te vuelve a preguntar lo que estás por olvidar: lo que erraste vuelve pronto, y lo que sabés, cada vez más
		espaciado.
	</p>
	<Alert message={form?.error} />
	{#if data.due > 0}
		<form method="POST" action="?/start">
			<Button>Repasar {now} {now === 1 ? 'pregunta' : 'preguntas'}{data.due > now ? ` (de ${data.due})` : ''}</Button>
		</form>
	{:else}
		<p><strong>Estás al día.</strong> Practicá o hacé un simulacro y las preguntas se suman al repaso.</p>
		<a href="/practice">Ir a practicar</a>
	{/if}
</main>

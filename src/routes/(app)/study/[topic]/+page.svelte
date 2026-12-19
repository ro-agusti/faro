<script lang="ts">
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	// Plain text for now: paragraphs split by blank lines (a markdown renderer can come with the instructor's fichas).
	const paragraphs = $derived(data.topic.content.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean));
</script>

<main class="stack">
	<p class="subject">{data.topic.subject}</p>
	<h1>{data.topic.name}</h1>
	{#each paragraphs as p, i (i)}
		<p class="para">{p}</p>
	{:else}
		<p>El instructor todavía no cargó la ficha de este tema.</p>
	{/each}
	<a href="/practice">Practicar</a>
</main>

<style>
	.subject {
		margin: 0;
		opacity: 0.7;
	}
	h1 {
		margin: 0;
	}
	.para {
		white-space: pre-line;
		line-height: 1.6;
	}
</style>

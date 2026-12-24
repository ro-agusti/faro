<script lang="ts">
	import type { Snippet } from 'svelte';

	type Props = {
		title: string;
		/** One line under the title: what this page is for. */
		hint?: string;
		/** Actions on the right (e.g. a "Nuevo" button). */
		children?: Snippet;
	};
	let { title, hint, children }: Props = $props();
</script>

<header class="page-header">
	<div>
		<h1>{title}</h1>
		{#if hint}<p class="hint">{hint}</p>{/if}
	</div>
	{@render children?.()}
</header>

<style>
	.page-header {
		display: flex;
		flex-wrap: wrap;
		justify-content: space-between;
		align-items: end;
		gap: 0.75rem;
	}
	.page-header div {
		display: grid;
		gap: 0.25rem;
	}
</style>

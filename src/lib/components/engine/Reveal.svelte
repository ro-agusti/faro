<script lang="ts">
	/**
	 * The answer of an explorer: shown, or hidden behind "tocá para ver" to study by guessing.
	 * `hidden` comes from the URL (?hide=1); `toggleHref` switches it. Pages wrap it in {#key} so that
 * moving to another item closes it again.
	 */
	import type { Snippet } from 'svelte';

	type Props = { hidden: boolean; toggleHref: string; prompt: string; children: Snippet };
	let { hidden, toggleHref, prompt, children }: Props = $props();
</script>

<div class="reveal stack">
	{#if hidden}
		<details>
			<summary>{prompt} Tocá para ver.</summary>
			<div class="stack answer">{@render children()}</div>
		</details>
	{:else}
		<div class="stack answer">{@render children()}</div>
	{/if}
	<a class="toggle" href={toggleHref} data-sveltekit-noscroll data-sveltekit-replacestate>
		{hidden ? 'Mostrar siempre la respuesta' : 'Ocultar la respuesta para adivinar'}
	</a>
</div>

<style>
	.reveal {
		padding: 0.9rem 1rem;
		border: 1px solid var(--color-border, #c8d2da);
		border-radius: var(--radius, 0.5rem);
	}
	summary {
		cursor: pointer;
		font-weight: 600;
	}
	details[open] summary {
		margin-bottom: 0.5rem;
	}
	.answer :global(p) {
		margin: 0;
	}
	.toggle {
		font-size: 0.85rem;
		justify-self: start;
	}
</style>

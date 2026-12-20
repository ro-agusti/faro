<script lang="ts">
	import type { HTMLTextareaAttributes } from 'svelte/elements';

	type Props = HTMLTextareaAttributes & { label: string; name: string; hint?: string };
	let { label, name, hint, rows = 3, value = '', ...rest }: Props = $props();
</script>

<label class="field">
	<span>{label}</span>
	<textarea {name} {rows} {value} {...rest}></textarea>
	{#if hint}<small class="hint">{hint}</small>{/if}
</label>

<style>
	.field {
		display: grid;
		gap: 0.35rem;
		font-size: 0.95rem;
	}
	textarea {
		padding: 0.65rem 0.75rem;
		border: 1px solid var(--color-border, #c8d2da);
		border-radius: var(--radius, 0.5rem);
		font: inherit;
		resize: vertical;
	}
</style>

<script lang="ts">
	import type { HTMLInputAttributes } from 'svelte/elements';

	type Props = HTMLInputAttributes & { label: string; name: string; hint?: string };
	let { label, name, type = 'text', hint, value = $bindable(), ...rest }: Props = $props();
</script>

<label class="field">
	<span>{label}</span>
	<input {name} {type} bind:value {...rest} />
	{#if hint}<small class="hint">{hint}</small>{/if}
</label>

<style>
	.field {
		display: grid;
		gap: 0.35rem;
		font-size: 0.95rem;
	}
	input {
		padding: 0.65rem 0.75rem;
		border: 1px solid var(--color-border, #c8d2da);
		border-radius: var(--radius, 0.5rem);
		font: inherit;
	}
</style>

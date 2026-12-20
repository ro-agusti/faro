<script lang="ts">
	import type { HTMLSelectAttributes } from 'svelte/elements';

	type Option = { value: string; label: string };
	type Props = HTMLSelectAttributes & { label: string; name: string; options: Option[]; value?: string | null; /** First, empty option. */ empty?: string };
	let { label, name, options, value = '', empty, ...rest }: Props = $props();
</script>

<label class="field">
	<span>{label}</span>
	<select {name} {...rest}>
		{#if empty !== undefined}<option value="" selected={!value}>{empty}</option>{/if}
		{#each options as o (o.value)}
			<option value={o.value} selected={o.value === value}>{o.label}</option>
		{/each}
	</select>
</label>

<style>
	.field {
		display: grid;
		gap: 0.35rem;
		font-size: 0.95rem;
	}
	select {
		padding: 0.6rem 0.75rem;
		border: 1px solid var(--color-border, #c8d2da);
		border-radius: var(--radius, 0.5rem);
		font: inherit;
		background: #fff;
	}
</style>

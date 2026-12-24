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

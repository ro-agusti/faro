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

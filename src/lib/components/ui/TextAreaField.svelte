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

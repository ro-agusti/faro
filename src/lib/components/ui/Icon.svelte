<script lang="ts">
	import { ICONS, type IconName } from './icons';

	type Props = { name: IconName; size?: number | string };
	let { name, size = '1.25em' }: Props = $props();
</script>

<!-- eslint-disable-next-line svelte/no-at-html-tags -- constant markup from ICONS, never user input -->
<svg
	class="icon"
	width={size}
	height={size}
	viewBox="0 0 24 24"
	fill="none"
	stroke="currentColor"
	stroke-width="2"
	stroke-linecap="round"
	stroke-linejoin="round"
	aria-hidden="true">{@html ICONS[name]}</svg
>

<style>
	.icon {
		flex: none;
		display: block;
	}
</style>

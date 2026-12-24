<script lang="ts">
	import '../app.css';
	import { SCHOOL_NAME } from '$lib/brand';

	let { children } = $props();
</script>

<svelte:head>
	<title>{SCHOOL_NAME}</title>
</svelte:head>

{@render children()}

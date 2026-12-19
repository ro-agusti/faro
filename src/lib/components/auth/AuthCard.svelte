<script lang="ts">
	import type { Snippet } from 'svelte';
	import Alert from '$lib/components/ui/Alert.svelte';

	type Props = { title: string; error?: string | null; children: Snippet };
	let { title, error, children }: Props = $props();
</script>

<main class="auth">
	<section class="card">
		<img src="/logo.svg" alt="" class="logo" />
		<h1>{title}</h1>
		<Alert message={error} />
		{@render children()}
	</section>
</main>

<style>
	.auth {
		min-height: 100dvh;
		display: grid;
		place-items: center;
		padding: 1.5rem;
	}
	.card {
		width: min(100%, 24rem);
		display: grid;
		gap: 1rem;
	}
	.logo {
		height: 3rem;
		justify-self: center;
	}
	h1 {
		margin: 0;
		text-align: center;
		font-size: 1.4rem;
	}
</style>

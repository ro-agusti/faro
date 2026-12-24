<script lang="ts">
	import type { Snippet } from 'svelte';
	import Alert from '$lib/components/ui/Alert.svelte';
	import { SCHOOL_NAME } from '$lib/brand';

	type Props = { title: string; error?: string | null; children: Snippet };
	let { title, error, children }: Props = $props();
</script>

<main class="auth">
	<section class="card">
		<div class="brand"><img src="/logo.svg" alt="" /><span>{SCHOOL_NAME}</span></div>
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
		width: min(100%, 25rem);
		display: grid;
		gap: 1rem;
		padding: 2rem 1.75rem;
		border-radius: 2rem;
	}
	.brand {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.6rem;
		font-weight: 800;
		font-size: 1.3rem;
	}
	.brand img {
		width: 2.75rem;
		height: 2.75rem;
		padding: 0.4rem;
		border-radius: var(--radius-pill);
		background: var(--color-primary-soft);
	}
	h1 {
		margin: 0;
		text-align: center;
		font-size: 1.4rem;
	}
</style>

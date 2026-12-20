<script lang="ts">
	import TopBar from '$lib/components/layout/TopBar.svelte';
	import type { LayoutProps } from './$types';

	let { data, children }: LayoutProps = $props();

	const links = [
		{ href: '/', label: 'Inicio' },
		{ href: '/practice', label: 'Practicar' },
		{ href: '/review', label: 'Repaso' },
		{ href: '/exam', label: 'Simulacro' },
		{ href: '/progress', label: 'Progreso' }
	];
</script>

<TopBar {links} aside={data.profile.role === 'student' ? null : { href: '/instructor', label: 'Panel' }} />

<div class="content">
	{@render children()}
</div>

<style>
	.content {
		max-width: 48rem;
		margin: 0 auto;
		padding: 1.5rem 1rem 3rem;
	}
</style>

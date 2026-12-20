<script lang="ts">
	import TopBar from '$lib/components/layout/TopBar.svelte';

	let { children } = $props();

	const links = [
		{ href: '/instructor', label: 'Panel' },
		{ href: '/instructor/students', label: 'Alumnos' },
		{ href: '/instructor/groups', label: 'Grupos' },
		{ href: '/instructor/content', label: 'Contenido' },
		{ href: '/instructor/exam', label: 'Simulacro' }
	];
</script>

<TopBar {links} aside={{ href: '/', label: 'Ver como alumno' }} />

<div class="content">
	{@render children()}
</div>

<style>
	.content {
		max-width: 72rem;
		margin: 0 auto;
		padding: 1.5rem 1rem 3rem;
	}
</style>

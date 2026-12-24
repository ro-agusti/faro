<script lang="ts">
	import AppShell from '$lib/components/layout/AppShell.svelte';
	import type { NavLink } from '$lib/nav';
	import type { LayoutProps } from './$types';

	let { data, children }: LayoutProps = $props();

	const links: NavLink[] = [
		{ href: '/', label: 'Inicio', icon: 'home', hint: 'Qué hacer hoy' },
		{ href: '/practice', label: 'Practicar', icon: 'target', hint: 'Con la respuesta al toque' },
		{ href: '/review', label: 'Repaso', icon: 'repeat', hint: 'Lo que toca repasar hoy' },
		{ href: '/exam', label: 'Simulacro', icon: 'timer', hint: 'Como el examen, con tiempo' },
		{ href: '/progress', label: 'Progreso', icon: 'chart', hint: 'Cómo venís en cada tema' }
	];
	const extra: NavLink[] = $derived(
		data.profile.role === 'student'
			? []
			: [{ href: '/instructor', label: 'Panel del instructor', icon: 'dashboard', hint: 'Alumnos, grupos y contenido' }]
	);
</script>

<AppShell home="/" {links} {extra} person={data.profile}>
	{@render children()}
</AppShell>

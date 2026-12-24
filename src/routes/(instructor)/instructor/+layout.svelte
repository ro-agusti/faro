<script lang="ts">
	import AppShell from '$lib/components/layout/AppShell.svelte';
	import type { NavLink } from '$lib/nav';
	import type { LayoutProps } from './$types';

	let { data, children }: LayoutProps = $props();

	const links: NavLink[] = [
		{ href: '/instructor', label: 'Panel', icon: 'dashboard', hint: 'Resumen de la escuela' },
		{ href: '/instructor/students', label: 'Alumnos', icon: 'user', hint: 'Cuentas y contraseñas' },
		{ href: '/instructor/groups', label: 'Grupos', icon: 'users', hint: 'Cursos y fechas de examen' },
		{ href: '/instructor/content', label: 'Contenido', icon: 'book', hint: 'Fichas y preguntas' },
		{ href: '/instructor/exam', label: 'Simulacro', icon: 'clipboard', hint: 'Formato del examen' }
	];
	const extra: NavLink[] = [{ href: '/', label: 'Ver como alumno', icon: 'eye', hint: 'La app del alumno' }];
</script>

<AppShell home="/instructor" {links} {extra} person={data.profile} width="72rem">
	{@render children()}
</AppShell>

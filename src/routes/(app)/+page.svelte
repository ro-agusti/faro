<script lang="ts">
	import PageHeader from '$lib/components/layout/PageHeader.svelte';
	import ExploreCards from '$lib/components/engine/ExploreCards.svelte';
	import ActionCard from '$lib/components/ui/ActionCard.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const firstName = $derived(data.profile.fullName?.split(' ')[0]);
</script>

<main class="page">
	<PageHeader title={`Hola${firstName ? `, ${firstName}` : ''}`} hint="¿Qué querés hacer hoy?" />

	<ActionCard
		href="/review"
		icon="repeat"
		title="Repaso del día"
		featured={data.due > 0}
		description={data.due > 0
			? `Tenés ${data.due} ${data.due === 1 ? 'pregunta' : 'preguntas'} para repasar hoy. Empezá por acá.`
			: 'No tenés nada pendiente. Practicá para sumar preguntas al repaso.'}
	/>

	<div class="actions">
		<ActionCard
			href="/practice"
			icon="target"
			title="Practicar"
			description="10 preguntas al azar, por materia o tus errores, con la respuesta al toque."
		/>
		<ActionCard
			href="/exam"
			icon="timer"
			title="Simulacro de examen"
			description={data.lastExam
				? `Último: ${data.lastExam.score} % · ${data.lastExam.passed ? 'aprobado' : 'no aprobado'}.`
				: 'Con tiempo límite y sin ver las respuestas hasta el final.'}
		/>
		<ActionCard href="/progress" icon="chart" title="Tu progreso" description="Qué temas tenés firmes y cuáles reforzar." />
	</div>

	<section class="stack">
		<h2>Explorar sin preguntas</h2>
		<ExploreCards />
	</section>
</main>

<style>
	h2 {
		margin: 0.75rem 0 0;
		font-size: 1.1rem;
	}
</style>

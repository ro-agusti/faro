<script lang="ts">
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<main class="stack">
	<h1>Hola{data.profile.fullName ? `, ${data.profile.fullName.split(' ')[0]}` : ''}</h1>

	<a class="card" href="/review">
		<strong>Repaso del día</strong>
		<span>
			{#if data.due > 0}
				Tenés {data.due} {data.due === 1 ? 'pregunta' : 'preguntas'} para repasar hoy.
			{:else}
				No tenés nada pendiente. Practicá para sumar preguntas al repaso.
			{/if}
		</span>
	</a>

	<a class="card" href="/practice">
		<strong>Practicar</strong>
		<span>10 preguntas al azar, por materia o tus errores, con la respuesta al toque.</span>
	</a>

	<a class="card" href="/exam">
		<strong>Simulacro de examen</strong>
		<span>
			{#if data.lastExam}
				Último: {data.lastExam.score} % · {data.lastExam.passed ? 'aprobado' : 'no aprobado'}.
			{:else}
				Con tiempo límite y sin ver las respuestas hasta el final.
			{/if}
		</span>
	</a>
</main>

<style>
	.card {
		display: grid;
		gap: 0.25rem;
		padding: 1rem;
		border: 1px solid var(--color-border, #c8d2da);
		border-radius: var(--radius, 0.5rem);
		color: inherit;
		text-decoration: none;
	}
	.card:hover {
		border-color: var(--color-primary, #0b3d5c);
	}
	.card span {
		opacity: 0.8;
	}
</style>

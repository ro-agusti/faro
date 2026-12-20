<script lang="ts">
	import ExplorerFooter from '$lib/components/engine/ExplorerFooter.svelte';
	import Visual from '$lib/components/engine/Visual.svelte';
	import { SOUND_MEANINGS, soundNotation, type SoundContext } from '$lib/engine';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const SECTIONS: { context: SoundContext; title: string; intro: string }[] = [
		{ context: 'maneuver', title: 'Maniobra (buques a la vista)', intro: 'Lo que hace o pretende hacer el buque que suena.' },
		{ context: 'restricted_visibility', title: 'Visibilidad reducida', intro: 'Quién está ahí cuando no se ve: se repiten a intervalos de no más de 2 minutos.' }
	];
</script>

<main class="stack">
	<p class="hint"><a href="/practice">← Practicar</a></p>
	<h1>Señales sonoras</h1>
	<p class="hint">· es una pitada corta (cerca de 1 segundo) y — una larga (de 4 a 6 segundos). Subí el volumen.</p>

	{#each SECTIONS as s (s.context)}
		<section class="stack">
			<h2>{s.title}</h2>
			<p class="hint">{s.intro}</p>
			<ul class="sounds">
				{#each SOUND_MEANINGS.filter((m) => m.context === s.context) as m (m.pattern + m.context)}
					<li class="stack">
						<div class="head">
							<span class="notation" aria-label="Patrón: {m.pattern.replace(/S/g, 'corta ').replace(/L/g, 'larga ').trim()}">{soundNotation(m.pattern)}</span>
							<span>{m.meaning}</span>
						</div>
						<Visual spec={{ kind: 'sound', pattern: m.pattern }} label={m.meaning} />
					</li>
				{/each}
			</ul>
		</section>
	{/each}

	<ExplorerFooter topic={data.topic} />
</main>

<style>
	h1,
	h2 {
		margin: 0;
	}
	h2 {
		font-size: 1.1rem;
	}
	.sounds {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(15rem, 1fr));
		gap: 0.75rem;
	}
	.sounds li {
		padding: 0.8rem;
		border: 1px solid var(--color-border, #c8d2da);
		border-radius: var(--radius, 0.5rem);
		align-content: space-between;
	}
	.head {
		display: grid;
		gap: 0.3rem;
	}
	.notation {
		font-size: 1.4rem;
		font-weight: 700;
		letter-spacing: 0.15em;
		color: var(--color-primary, #0b3d5c);
	}
</style>

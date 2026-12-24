<script lang="ts">
	import { onDestroy } from 'svelte';
	import Button from '$lib/components/ui/Button.svelte';
	import { buildScene, sceneToSvg, soundDuration, soundSchedule, type VisualSpec } from '$lib/engine';
	import { playSound } from '$lib/engine/audio';

	type Props = {
		spec: VisualSpec;
		/** Neutral description for screen readers: must not give the answer away. */
		label?: string;
	};
	let { spec, label = 'Imagen de la pregunta' }: Props = $props();

	// The SVG comes from engine data only (no user text), so {@html} is safe here.
	const svg = $derived(spec.kind === 'sound' ? '' : sceneToSvg(buildScene(spec), label));

	const blasts = $derived(spec.kind === 'sound' ? soundSchedule(spec.pattern) : []);
	const total = $derived(spec.kind === 'sound' ? soundDuration(spec.pattern) : 0);

	let playing = $state<{ stop: () => void } | null>(null);

	async function play() {
		if (spec.kind !== 'sound') return;
		playing?.stop();
		const p = playSound(spec.pattern);
		playing = p;
		await p.done;
		if (playing === p) playing = null;
	}

	onDestroy(() => playing?.stop());
</script>

{#if spec.kind === 'sound'}
	<div class="sound stack">
		<div class="blasts" aria-hidden="true">
			{#each blasts as b, i (i)}
				<span style:left="{(b.start / total) * 100}%" style:width="{(b.duration / total) * 100}%"></span>
			{/each}
		</div>
		<Button type="button" variant="secondary" onclick={play} disabled={playing !== null}>
			{playing ? 'Sonando…' : 'Escuchar la señal'}
		</Button>
	</div>
{:else}
	<figure class="visual">{@html svg}</figure>
{/if}

<style>
	.visual {
		max-width: 40rem;
		margin: 0;
		border-radius: var(--radius);
		overflow: hidden;
		line-height: 0;
	}
	.visual :global(svg) {
		width: 100%;
		height: auto;
	}
	.blasts {
		position: relative;
		height: 1.25rem;
	}
	.blasts span {
		position: absolute;
		top: 0.375rem;
		height: 0.5rem;
		border-radius: 999px;
		background: var(--color-primary);
	}
</style>

<script lang="ts">
	import { page } from '$app/state';
	import ChoiceLinks from '$lib/components/engine/ChoiceLinks.svelte';
	import ExplorerFooter from '$lib/components/engine/ExplorerFooter.svelte';
	import Reveal from '$lib/components/engine/Reveal.svelte';
	import Visual from '$lib/components/engine/Visual.svelte';
	import { BUOY_KINDS, BUOY_LABEL, BUOY_MEANING, describeBuoy, type BuoyKind } from '$lib/engine';
	import { neighbors, oneOf, withParams } from '$lib/explorer';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const q = $derived(page.url.searchParams);
	const buoy = $derived(oneOf(BUOY_KINDS, q.get('buoy'), 'lateral_port'));
	const hidden = $derived(q.get('hide') === '1');
	const around = $derived(neighbors(BUOY_KINDS, buoy));
	const info = $derived(describeBuoy(buoy));
	const link = (changes: Record<string, string | null>) => withParams(q, changes);
	const href = (b: string) => link({ buoy: b });

	const GROUPS: { label: string; kinds: BuoyKind[] }[] = [
		{ label: 'Laterales y canal preferido', kinds: ['lateral_port', 'lateral_stbd', 'preferred_channel_stbd', 'preferred_channel_port'] },
		{ label: 'Cardinales', kinds: ['cardinal_n', 'cardinal_e', 'cardinal_s', 'cardinal_w'] },
		{ label: 'Otras', kinds: ['isolated_danger', 'safe_water', 'special', 'new_danger'] }
	];
	const options = (kinds: readonly BuoyKind[]) => kinds.map((k) => ({ value: k, label: BUOY_LABEL[k] }));
	// Hiding the answer: one numbered list (the groups would give it away)
	const numbered = BUOY_KINDS.map((k, i) => ({ value: k, label: String(i + 1) }));
</script>

<main class="stack" data-sveltekit-noscroll data-sveltekit-replacestate>
	<p class="hint"><a href="/practice">← Practicar</a></p>
	<h1>Balizamiento</h1>
	<p class="hint">Sistema IALA región B, el de Argentina: entrando a puerto, las rojas quedan a estribor y las verdes a babor.</p>

	{#if hidden}
		<ChoiceLinks label="Marca" options={numbered} current={buoy} {href} />
	{:else}
		{#each GROUPS as g (g.label)}
			<ChoiceLinks label={g.label} options={options(g.kinds)} current={buoy} {href} />
		{/each}
	{/if}

	<div class="pair">
		<div class="stack">
			<Visual spec={{ kind: 'buoy', buoy, time: 'day' }} label={hidden ? 'Marca a identificar, de día' : `${BUOY_LABEL[buoy]}, de día`} />
			<span class="caption">De día</span>
		</div>
		<div class="stack">
			<Visual spec={{ kind: 'buoy', buoy, time: 'night' }} label={hidden ? 'Marca a identificar, de noche' : `${BUOY_LABEL[buoy]}, de noche`} />
			<span class="caption">De noche</span>
		</div>
	</div>

	{#key buoy}
		<Reveal {hidden} toggleHref={link({ hide: hidden ? null : '1' })} prompt="¿Qué marca es?">
			<p><strong>{BUOY_LABEL[buoy]}.</strong> {BUOY_MEANING[buoy]}</p>
			<dl>
				<dt>Forma</dt><dd>{info.shape}</dd>
				<dt>Colores</dt><dd>{info.colors}</dd>
				<dt>Marca de tope</dt><dd>{info.topmark}</dd>
				<dt>Luz</dt><dd>{info.light}</dd>
			</dl>
		</Reveal>
	{/key}

	<nav class="row steps" aria-label="Recorrer las marcas">
		<a href={href(around.prev)}>← Anterior</a>
		<a href={href(around.next)}>Siguiente →</a>
	</nav>
	<p class="hint">Los ritmos de las luces son ejemplos típicos: el de cada marca real está en la carta.</p>

	<ExplorerFooter topic={data.topic} />
</main>

<style>
	h1 {
		margin: 0;
	}
	.pair {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(12rem, 1fr));
		gap: 0.75rem;
	}
	.caption {
		text-align: center;
		font-size: 0.85rem;
		opacity: 0.7;
	}
	dl {
		display: grid;
		grid-template-columns: max-content 1fr;
		gap: 0.3rem 0.9rem;
		margin: 0;
	}
	dt {
		opacity: 0.7;
	}
	dd {
		margin: 0;
	}
	.steps {
		justify-content: space-between;
	}
</style>

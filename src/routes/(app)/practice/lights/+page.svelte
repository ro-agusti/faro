<script lang="ts">
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import ChoiceLinks from '$lib/components/engine/ChoiceLinks.svelte';
	import ExplorerFooter from '$lib/components/engine/ExplorerFooter.svelte';
	import Reveal from '$lib/components/engine/Reveal.svelte';
	import Visual from '$lib/components/engine/Visual.svelte';
	import SelectField from '$lib/components/ui/SelectField.svelte';
	import { describeVessel, TIME_LABEL, TIMES, VESSEL_KINDS, VESSEL_LABEL, VIEW_LABEL, VIEWS } from '$lib/engine';
	import { neighbors, oneOf, withParams } from '$lib/explorer';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const q = $derived(page.url.searchParams);
	const vessel = $derived(oneOf(VESSEL_KINDS, q.get('vessel'), 'power_lt50'));
	const view = $derived(oneOf(VIEWS, q.get('view'), 'bow'));
	const time = $derived(oneOf(TIMES, q.get('time'), 'night'));
	const hidden = $derived(q.get('hide') === '1');
	const around = $derived(neighbors(VESSEL_KINDS, vessel));
	const link = (changes: Record<string, string | null>) => withParams(q, changes);

	const viewOptions = VIEWS.map((v) => ({ value: v, label: VIEW_LABEL[v].replace(/^(de|por) /, '') }));
	const timeOptions = TIMES.map((t) => ({ value: t, label: TIME_LABEL[t] }));
	// Hiding the answer also hides the names in the list
	const vesselOptions = $derived(VESSEL_KINDS.map((k, i) => ({ value: k, label: hidden ? `Buque ${i + 1}` : VESSEL_LABEL[k] })));
</script>

<main class="stack" data-sveltekit-noscroll data-sveltekit-replacestate>
	<p class="hint"><a href="/practice">← Practicar</a></p>
	<h1>Luces y marcas</h1>
	<p class="hint">Elegí un buque y mirálo desde cada lado, de noche y de día. Todos navegan con arrancada.</p>

	<form method="GET" class="row picker">
		<div class="grow">
			<SelectField label="Buque" name="vessel" options={vesselOptions} value={vessel} onchange={(e) => goto(link({ vessel: e.currentTarget.value }), { noScroll: true, replaceState: true })} />
		</div>
		<input type="hidden" name="view" value={view} />
		<input type="hidden" name="time" value={time} />
		{#if hidden}<input type="hidden" name="hide" value="1" />{/if}
		<noscript><button>Ver</button></noscript>
		<a class="step" href={link({ vessel: around.prev })} aria-label="Buque anterior">←</a>
		<a class="step" href={link({ vessel: around.next })} aria-label="Buque siguiente">→</a>
	</form>

	<div class="row">
		<ChoiceLinks label="Lo ves" options={viewOptions} current={view} href={(v) => link({ view: v })} />
		<ChoiceLinks label="Momento" options={timeOptions} current={time} href={(t) => link({ time: t })} />
	</div>

	<Visual spec={{ kind: 'vessel', vessel, view, time }} label={hidden ? 'Buque a identificar' : `${VESSEL_LABEL[vessel]}, visto ${VIEW_LABEL[view]}, ${TIME_LABEL[time]}`} />

	{#key `${vessel}:${view}:${time}`}
		<Reveal {hidden} toggleHref={link({ hide: hidden ? null : '1' })} prompt="¿Qué buque es?">
			<p><strong>{VESSEL_LABEL[vessel]}</strong>, visto {VIEW_LABEL[view]} {TIME_LABEL[time]}.</p>
			<p>{describeVessel(vessel, view, time)}</p>
		</Reveal>
	{/key}

	<ExplorerFooter topic={data.topic} />
</main>

<style>
	h1 {
		margin: 0;
	}
	.picker {
		align-items: end;
	}
	.grow {
		flex: 1;
		min-width: 14rem;
	}
	.step {
		padding: 0.55rem 0.85rem;
		border: 1px solid var(--color-border, #c8d2da);
		border-radius: var(--radius, 0.5rem);
		text-decoration: none;
		color: inherit;
	}
</style>

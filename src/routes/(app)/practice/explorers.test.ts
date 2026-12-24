import { render } from 'svelte/server';
import { describe, expect, it, vi } from 'vitest';
import { BUOY_KINDS, BUOY_LABEL, SOUND_MEANINGS, TIMES, VESSEL_KINDS, VESSEL_LABEL, VIEWS } from '$lib/engine';

// The pages read their options from page.url (?vessel=…&view=…)
const state = vi.hoisted(() => ({ url: new URL('http://x/') }));
vi.mock('$app/state', () => ({ page: state }));
vi.mock('$app/navigation', () => ({ goto: vi.fn() }));

const { default: Lights } = await import('./lights/+page.svelte');
const { default: Buoys } = await import('./buoys/+page.svelte');
const { default: Sounds } = await import('./sounds/+page.svelte');

const topic = { slug: 'luces-y-marcas', name: 'Luces y marcas', subject: 'Luces y marcas', hasContent: true };
const show = (Page: typeof Lights, query: string) => {
	state.url = new URL(`http://x/?${query}`);
	return render(Page, { props: { data: { topic }, params: {} } as never }).body;
};
const decode = (html: string) => html.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'");

describe('engine explorers', () => {
	it('lights: every vessel from every side, by day and by night', () => {
		for (const vessel of VESSEL_KINDS)
			for (const view of VIEWS)
				for (const time of TIMES) {
					const body = show(Lights, `vessel=${vessel}&view=${view}&time=${time}`);
					expect(body).toContain('<svg');
					expect(decode(body)).toContain(VESSEL_LABEL[vessel]);
				}
	});

	it('lights: an unknown value falls back to the default', () => {
		expect(decode(show(Lights, 'vessel=<script>&view=up'))).toContain(VESSEL_LABEL.power_lt50);
	});

	it('hiding the answer does not leak the name anywhere in the page (list and image label too)', () => {
		for (const vessel of VESSEL_KINDS) {
			const body = decode(show(Lights, `vessel=${vessel}&hide=1`));
			const answer = body.split('<details')[1]; // the answer itself is inside <details>
			const outside = body.replace(answer, '');
			for (const label of Object.values(VESSEL_LABEL)) expect(outside).not.toContain(label);
			expect(answer).toContain(VESSEL_LABEL[vessel]);
		}
		for (const buoy of BUOY_KINDS) {
			const body = decode(show(Buoys, `buoy=${buoy}&hide=1`));
			const outside = body.replace(body.split('<details')[1], '');
			for (const label of Object.values(BUOY_LABEL)) expect(outside).not.toContain(label);
		}
	});

	it('buoys: every mark by day and by night, with its description', () => {
		for (const buoy of BUOY_KINDS) {
			const body = decode(show(Buoys, `buoy=${buoy}`));
			expect(body.match(/<svg/g)).toHaveLength(2);
			expect(body).toContain('Marca de tope');
		}
	});

	it('sounds: every signal with its meaning', () => {
		const body = decode(show(Sounds, ''));
		for (const m of SOUND_MEANINGS) expect(body).toContain(m.meaning);
		expect(body).toContain('Ponete a prueba: Luces y marcas');
	});
});

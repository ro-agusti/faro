<script lang="ts">
	import Badge from '$lib/components/ui/Badge.svelte';
	import Button from '$lib/components/ui/Button.svelte';
	import { CATEGORY_LABEL } from '$lib/quiz/labels';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const dateFmt = new Intl.DateTimeFormat('es-AR', { dateStyle: 'medium' });
	// Days come as YYYY-MM-DD (Argentine days): noon UTC keeps the same date when formatting
	const weekday = new Intl.DateTimeFormat('es-AR', { weekday: 'narrow', timeZone: 'UTC' });
	const fullDay = new Intl.DateTimeFormat('es-AR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
	const asDate = (day: string) => new Date(`${day}T12:00:00Z`);
	const maxDay = $derived(Math.max(1, ...data.activity.map((d) => d.answered)));
	const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

	/** How a topic is going, from its accuracy. */
	const level = (accuracy: number) =>
		accuracy >= 80 ? { tone: 'success' as const, label: 'Bien' } : accuracy >= 50 ? { tone: 'info' as const, label: 'A reforzar' } : { tone: 'error' as const, label: 'Flojo' };
</script>

<main class="stack">
	<h1>Tu progreso</h1>

	<ul class="tiles">
		<li>
			<strong>{data.answered}</strong>
			<span>preguntas respondidas en los últimos {data.windowDays} días</span>
		</li>
		<li>
			<strong>{data.accuracy ?? '—'}{data.accuracy !== null ? ' %' : ''}</strong>
			<span>de respuestas bien</span>
		</li>
		<li>
			<strong>{data.activeDays}</strong>
			<span>{data.activeDays === 1 ? 'día' : 'días'} con práctica en las últimas 2 semanas</span>
		</li>
	</ul>

	<section class="stack" aria-labelledby="actividad">
		<h2 id="actividad">Últimas 2 semanas</h2>
		<div class="chart" role="img" aria-label="Preguntas respondidas por día en las últimas 2 semanas">
			{#each data.activity as d (d.day)}
				<div class="day" title="{fullDay.format(asDate(d.day))}: {plural(d.answered, 'pregunta', 'preguntas')}">
					<div class="bar" class:empty={d.answered === 0} style:height="{(d.answered / maxDay) * 100}%"></div>
					<span>{weekday.format(asDate(d.day))}</span>
				</div>
			{/each}
		</div>
	</section>

	{#if data.due > 0 || data.mistakes > 0}
		<section class="row next">
			{#if data.due > 0}
				<a class="pill" href="/review">Repaso del día: {plural(data.due, 'pregunta', 'preguntas')}</a>
			{/if}
			{#if data.mistakes > 0}
				<form method="POST" action="/practice?/mistakes">
					<Button inline variant="secondary">
						Repasar {data.mistakes >= data.mistakesCap ? `${data.mistakesCap} o más` : data.mistakes}
						{data.mistakes === 1 ? 'pregunta que erraste' : 'preguntas que erraste'}
					</Button>
				</form>
			{/if}
		</section>
	{/if}

	<section class="stack" aria-labelledby="temas">
		<h2 id="temas">Por tema</h2>
		{#if data.topics.length}
			<p class="hint">Últimos {data.windowDays} días, de lo más flojo a lo mejor. Con menos de {data.minAnswers} respuestas todavía no hay datos suficientes.</p>
			<ul class="topics">
				{#each data.topics as t (t.topicId)}
					<li>
						<div class="topic-head">
							<a href="/study/{t.slug}">{t.name}</a>
							{#if t.enough}
								<Badge tone={level(t.accuracy).tone}>{level(t.accuracy).label}</Badge>
							{:else}
								<Badge>Pocos datos</Badge>
							{/if}
						</div>
						<div class="meter" aria-hidden="true"><div style:width="{t.accuracy}%" class="fill {t.enough ? level(t.accuracy).tone : 'neutral'}"></div></div>
						<div class="topic-foot">
							<span class="hint">{t.accuracy} % bien · {plural(t.answered, 'respuesta', 'respuestas')}</span>
							<form method="POST" action="/practice?/subject">
								<input type="hidden" name="subject" value={t.subject} />
								<button class="link">Practicar {t.subject}</button>
							</form>
						</div>
					</li>
				{/each}
			</ul>
		{:else}
			<p class="hint">Todavía no respondiste preguntas en los últimos {data.windowDays} días. <a href="/practice">Empezá a practicar</a>.</p>
		{/if}
	</section>

	<section class="stack" aria-labelledby="simulacros">
		<h2 id="simulacros">Simulacros</h2>
		{#if data.exams.length}
			<div class="table-wrap">
				<table class="table">
					<thead><tr><th>Fecha</th><th>Categoría</th><th class="num">Puntaje</th><th></th></tr></thead>
					<tbody>
						{#each data.exams as e (e.id)}
							<tr>
								<td>{dateFmt.format(new Date(e.startedAt))}</td>
								<td>{e.category ? CATEGORY_LABEL[e.category] : '—'}</td>
								<td class="num"><Badge tone={e.passed ? 'success' : 'error'}>{e.score} %</Badge></td>
								<td><a href="/exam/{e.id}/result">Ver errores</a></td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		{:else}
			<p class="hint">Todavía no hiciste ningún simulacro. Cuando quieras, <a href="/exam">probá uno</a>.</p>
		{/if}
	</section>
</main>

<style>
	h1,
	h2 {
		margin: 0;
	}
	h2 {
		font-size: 1.1rem;
	}
	.tiles {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(9rem, 1fr));
		gap: 0.75rem;
	}
	.tiles li {
		display: grid;
		gap: 0.15rem;
		padding: 0.9rem 1rem;
		border: 1px solid var(--color-border, #c8d2da);
		border-radius: var(--radius, 0.5rem);
	}
	.tiles strong {
		font-size: 1.6rem;
		color: var(--color-primary, #0b3d5c);
	}
	.tiles span {
		font-size: 0.85rem;
		opacity: 0.8;
	}
	.chart {
		display: grid;
		grid-template-columns: repeat(14, 1fr);
		gap: 0.3rem;
		height: 7rem;
		align-items: end;
	}
	.day {
		display: grid;
		grid-template-rows: 1fr auto;
		height: 100%;
		gap: 0.25rem;
		text-align: center;
		font-size: 0.75rem;
	}
	.day span {
		opacity: 0.6;
	}
	.bar {
		align-self: end;
		min-height: 3px;
		border-radius: 3px 3px 0 0;
		background: var(--color-primary, #0b3d5c);
	}
	.bar.empty {
		background: var(--color-border, #c8d2da);
	}
	.next {
		align-items: center;
	}
	.pill {
		padding: 0.55rem 0.9rem;
		border-radius: var(--radius, 0.5rem);
		background: var(--color-primary, #0b3d5c);
		color: var(--color-on-primary, #fff);
		text-decoration: none;
	}
	.topics {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		gap: 0.9rem;
	}
	.topic-head,
	.topic-foot {
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: 0.5rem;
		flex-wrap: wrap;
	}
	.meter {
		height: 0.5rem;
		margin: 0.35rem 0;
		border-radius: 999px;
		background: #eef1f3;
		overflow: hidden;
	}
	.fill {
		height: 100%;
		border-radius: inherit;
	}
	.fill.success {
		background: #2e8b57;
	}
	.fill.info {
		background: #d9a400;
	}
	.fill.error {
		background: #c0392b;
	}
	.fill.neutral {
		background: #9aa7b0;
	}
	.link {
		background: none;
		border: 0;
		padding: 0;
		font: inherit;
		font-size: 0.9rem;
		color: var(--color-primary, #0b3d5c);
		text-decoration: underline;
		cursor: pointer;
	}
</style>

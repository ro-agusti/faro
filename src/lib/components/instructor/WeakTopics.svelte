<script lang="ts">
	type Topic = { topicId: string; name: string; slug: string; answered: number; accuracy: number };
	type Props = { topics: Topic[]; windowDays: number };
	let { topics, windowDays }: Props = $props();
</script>

{#if topics.length}
	<ul class="weak">
		{#each topics as t (t.topicId)}
			<li>
				<span class="name"><a href="/study/{t.slug}">{t.name}</a></span>
				<span class="bar" aria-hidden="true"><span style:width="{t.accuracy}%"></span></span>
				<span class="pct">{t.accuracy} % bien</span>
				<span class="hint">{t.answered} respuestas</span>
			</li>
		{/each}
	</ul>
	<p class="hint">Últimos {windowDays} días. Solo temas con al menos 5 respuestas.</p>
{:else}
	<p class="hint">Todavía no hay suficientes respuestas en los últimos {windowDays} días.</p>
{/if}

<style>
	.weak {
		display: grid;
		gap: 0.5rem;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	li {
		display: grid;
		grid-template-columns: minmax(8rem, 1fr) 2fr auto auto;
		gap: 0.75rem;
		align-items: center;
	}
	.bar {
		height: 0.5rem;
		border-radius: 999px;
		background: #fdecea;
		overflow: hidden;
	}
	.bar span {
		display: block;
		height: 100%;
		background: #1d7a3e;
	}
	.pct {
		font-variant-numeric: tabular-nums;
		font-weight: 600;
	}
</style>

<script lang="ts">
	type Entry = { position: number; answered: boolean; isCorrect: boolean | null };
	type Props = { entries: Entry[]; current: number; basePath: string };
	let { entries, current, basePath }: Props = $props();
</script>

<nav class="grid" aria-label="Preguntas">
	{#each entries as e (e.position)}
		<a
			href="{basePath}?q={e.position + 1}"
			class:current={e.position === current}
			class:answered={e.answered}
			class:ok={e.isCorrect === true}
			class:ko={e.isCorrect === false}
			aria-current={e.position === current ? 'step' : undefined}
			aria-label="Pregunta {e.position + 1}{e.answered ? ', respondida' : ''}"
		>
			{e.position + 1}
		</a>
	{/each}
</nav>

<style>
	.grid {
		display: flex;
		flex-wrap: wrap;
		gap: 0.35rem;
	}
	a {
		display: grid;
		place-items: center;
		width: 2rem;
		height: 2rem;
		border: 1px solid var(--color-border, #c8d2da);
		border-radius: 0.35rem;
		font-size: 0.85rem;
		text-decoration: none;
		color: inherit;
	}
	.answered {
		background: #e8f1f8;
	}
	.ok {
		background: #e3f4e8;
		border-color: #1d7a3e;
	}
	.ko {
		background: #fdecea;
		border-color: #b3261e;
	}
	.current {
		outline: 2px solid var(--color-primary, #0b3d5c);
		outline-offset: 1px;
		font-weight: 700;
	}
</style>

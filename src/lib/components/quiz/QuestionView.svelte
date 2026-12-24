<script lang="ts">
	import Visual from '$lib/components/engine/Visual.svelte';
	import type { PublicItem } from '$lib/quiz/item';

	type Reveal = {
		isCorrect: boolean | null;
		correctIndex: number | null;
		answerValue: number | null;
		tolerance: number | null;
		explanation: string | null;
	};
	type Props = {
		item: PublicItem;
		answer: { selectedIndex: number | null; enteredValue: number | null };
		/** Show the solution (and lock the inputs). */
		reveal?: Reveal | null;
		/** Number shown before the prompt (1-based). */
		number?: number;
	};
	let { item, answer, reveal = null, number }: Props = $props();

	const locked = $derived(reveal !== null);
	const fmt = (n: number) => n.toLocaleString('es-AR');
</script>

<!-- inputs are disabled one by one: a disabled fieldset would also disable the sound player -->
<fieldset class="question stack" class:locked>
	<legend>
		{#if number}<span class="number">{number}.</span>{/if}
		{item.prompt}
	</legend>

	{#if item.visual}
		<div class="visual"><Visual spec={item.visual} /></div>
	{/if}
	{#if item.imageUrl}
		<img class="image" src={item.imageUrl} alt="Imagen de la pregunta" />
	{/if}

	{#if item.type === 'choice' && item.options}
		<div class="options stack">
			{#each item.options as option, i (i)}
				{@const chosen = answer.selectedIndex === i}
				{@const right = reveal?.correctIndex === i}
				<label class="option" class:chosen class:right={locked && right} class:wrong={locked && chosen && !right}>
					<input type="radio" name="choice" value={i} checked={chosen} disabled={locked} required />
					<span class="letter">{String.fromCharCode(65 + i)}</span>
					<span>{option}</span>
				</label>
			{/each}
		</div>
	{:else if item.type === 'numeric'}
		<label class="numeric">
			<span>Tu respuesta</span>
			<span class="input-row">
				<input name="value" inputmode="decimal" autocomplete="off" required disabled={locked} value={answer.enteredValue ?? ''} />
				{#if item.unit}<span>{item.unit}</span>{/if}
			</span>
		</label>
	{:else if item.type === 'paper'}
		<p class="paper">Resolvelo en papel y mostráselo al instructor.</p>
	{/if}

	{#if reveal}
		<div class="feedback" class:ok={reveal.isCorrect === true} class:ko={reveal.isCorrect === false} role="status">
			<strong>
				{#if reveal.isCorrect === true}¡Correcto!
				{:else if reveal.isCorrect === false}Incorrecto
				{:else if item.type === 'paper'}Lo corrige el instructor
				{:else}Sin responder{/if}
			</strong>
			{#if item.type === 'numeric' && reveal.answerValue !== null && reveal.isCorrect !== true}
				<span>
					La respuesta es {fmt(reveal.answerValue)}{item.unit ? ` ${item.unit}` : ''}{reveal.tolerance ? ` (±${fmt(reveal.tolerance)})` : ''}.
				</span>
			{/if}
			{#if reveal.explanation}<p>{reveal.explanation}</p>{/if}
		</div>
	{/if}
</fieldset>

<style>
	.question {
		border: 0;
		margin: 0;
		padding: 0;
		min-width: 0;
	}
	legend {
		font-size: 1.1rem;
		font-weight: 600;
		padding: 0;
		margin-bottom: 0.75rem;
	}
	.number {
		opacity: 0.6;
		margin-right: 0.25rem;
	}
	.visual,
	.image {
		max-width: 28rem;
		width: 100%;
	}
	.options {
		gap: 0.5rem;
	}
	.option {
		display: flex;
		gap: 0.75rem;
		align-items: center;
		padding: 0.6rem 1.1rem 0.6rem 0.6rem;
		border: 1px solid transparent;
		border-radius: var(--radius);
		background: var(--color-surface);
		box-shadow: var(--shadow);
		cursor: pointer;
	}
	.option:hover {
		border-color: var(--color-border);
	}
	.option input {
		position: absolute;
		opacity: 0;
		pointer-events: none;
	}
	.letter {
		display: grid;
		place-items: center;
		width: 2.25rem;
		height: 2.25rem;
		flex: none;
		border-radius: var(--radius-pill);
		background: var(--color-primary-soft);
		color: var(--color-primary);
		font-weight: 600;
		font-size: 0.9rem;
	}
	.option:has(input:checked) {
		border-color: var(--color-primary);
		box-shadow: 0 0 0 1px var(--color-primary);
	}
	.option:has(input:checked) .letter {
		background: var(--color-primary);
		border-color: var(--color-primary);
		color: var(--color-on-primary);
	}
	.option:has(input:focus-visible) {
		outline: 2px solid var(--color-primary);
		outline-offset: 2px;
	}
	.locked .option {
		cursor: default;
	}
	.option.right {
		border-color: #1d7a3e;
		background: #e3f4e8;
		box-shadow: none;
	}
	.option.wrong {
		border-color: #b3261e;
		background: #fdecea;
		box-shadow: none;
	}
	.numeric {
		display: grid;
		gap: 0.35rem;
	}
	.input-row {
		display: flex;
		gap: 0.5rem;
		align-items: center;
	}
	.numeric input {
		width: 10rem;
		padding: 0.65rem 0.75rem;
		border: 1px solid var(--color-border);
		border-radius: var(--radius);
		font: inherit;
	}
	.paper {
		margin: 0;
		padding: 0.75rem;
		border-radius: var(--radius);
		background: #fff6dc;
		font-weight: 600;
	}
	.feedback {
		padding: 0.75rem;
		border-radius: var(--radius);
		background: #eef1f3;
	}
	.feedback.ok {
		background: #e3f4e8;
		color: #1d5e33;
	}
	.feedback.ko {
		background: #fdecea;
		color: #8a1c13;
	}
	.feedback p {
		margin: 0.35rem 0 0;
		color: #13212b;
	}
</style>

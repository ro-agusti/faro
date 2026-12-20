<script lang="ts">
	/** End of an explorer: read the ficha and test yourself on the subject. */
	import Button from '$lib/components/ui/Button.svelte';

	type Props = { topic: { slug: string; name: string; subject: string; hasContent: boolean } | null };
	let { topic }: Props = $props();
</script>

{#if topic}
	<footer class="row">
		<form method="POST" action="/practice?/subject">
			<input type="hidden" name="subject" value={topic.subject} />
			<Button inline>Ponete a prueba: {topic.subject}</Button>
		</form>
		{#if topic.hasContent}<a href="/study/{topic.slug}">Leer la ficha de {topic.name}</a>{/if}
	</footer>
{/if}

<style>
	footer {
		align-items: center;
		padding-top: 0.5rem;
		border-top: 1px solid var(--color-border, #c8d2da);
	}
</style>

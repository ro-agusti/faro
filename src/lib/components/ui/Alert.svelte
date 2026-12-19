<script lang="ts">
	type Props = { message?: string | null; tone?: 'error' | 'info' };
	let { message, tone = 'error' }: Props = $props();
</script>

{#if message}
	<p class="alert alert-{tone}" role={tone === 'error' ? 'alert' : 'status'}>{message}</p>
{/if}

<style>
	.alert {
		margin: 0;
		padding: 0.65rem 0.75rem;
		border-radius: var(--radius, 0.5rem);
		font-size: 0.9rem;
	}
	.alert-error {
		background: #fdecea;
		color: #8a1c13;
	}
	.alert-info {
		background: #e8f1f8;
		color: #0b3d5c;
	}
</style>

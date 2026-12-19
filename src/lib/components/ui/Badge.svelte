<script lang="ts">
	import type { Snippet } from 'svelte';

	type Props = { tone?: 'success' | 'info' | 'neutral' | 'error'; children: Snippet };
	let { tone = 'neutral', children }: Props = $props();
</script>

<span class="badge badge-{tone}">{@render children()}</span>

<style>
	.badge {
		display: inline-block;
		padding: 0.15rem 0.5rem;
		border-radius: 999px;
		font-size: 0.8rem;
		font-weight: 600;
		white-space: nowrap;
	}
	.badge-success {
		background: #e3f4e8;
		color: #1d5e33;
	}
	.badge-info {
		background: #e8f1f8;
		color: #0b3d5c;
	}
	.badge-neutral {
		background: #eef1f3;
		color: #4a5963;
	}
	.badge-error {
		background: #fdecea;
		color: #8a1c13;
	}
</style>

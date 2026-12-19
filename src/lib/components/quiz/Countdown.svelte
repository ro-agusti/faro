<script lang="ts">
	import { onMount } from 'svelte';

	type Props = {
		/** ISO date. */
		deadline: string;
		/** Called once when time runs out. */
		onexpire?: () => void;
	};
	let { deadline, onexpire }: Props = $props();

	let now = $state(Date.now());
	const left = $derived(Math.max(0, new Date(deadline).getTime() - now));
	const minutes = $derived(Math.floor(left / 60_000));
	const seconds = $derived(Math.floor((left % 60_000) / 1000));
	const urgent = $derived(left < 5 * 60_000);

	onMount(() => {
		let fired = false;
		const timer = setInterval(() => {
			now = Date.now();
			if (left === 0 && !fired) {
				fired = true;
				onexpire?.();
			}
		}, 1000);
		return () => clearInterval(timer);
	});
</script>

<span class="countdown" class:urgent role="timer" aria-label="Tiempo restante">
	{minutes}:{String(seconds).padStart(2, '0')}
</span>

<style>
	.countdown {
		font-variant-numeric: tabular-nums;
		font-weight: 700;
		font-size: 1.1rem;
	}
	.urgent {
		color: #b3261e;
	}
</style>

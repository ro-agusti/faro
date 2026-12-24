<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { HTMLButtonAttributes } from 'svelte/elements';
	import Icon from './Icon.svelte';
	import type { IconName } from './icons';

	type Props = HTMLButtonAttributes & {
		variant?: 'primary' | 'secondary' | 'danger';
		/** As wide as its text instead of the full width. */
		inline?: boolean;
		/** Icon before the text, to say what the button does at a glance. */
		icon?: IconName;
		children: Snippet;
	};
	let { variant = 'primary', type = 'submit', inline = false, icon, children, ...rest }: Props = $props();
</script>

<button {type} class="btn btn-{variant}" class:inline {...rest}>
	{#if icon}<Icon name={icon} size="1.15em" />{/if}
	<span>{@render children()}</span>
</button>

<style>
	.btn {
		display: inline-flex;
		justify-content: center;
		align-items: center;
		gap: 0.5rem;
		width: 100%;
		padding: 0.75rem 1.4rem;
		border-radius: var(--radius-pill);
		font: inherit;
		font-weight: 600;
		cursor: pointer;
		border: 1px solid transparent;
		transition:
			background 0.15s,
			transform 0.1s;
	}
	.btn:active:not(:disabled) {
		transform: scale(0.98);
	}
	.btn-primary {
		background: var(--color-primary);
		color: var(--color-on-primary);
	}
	.btn-primary:hover:not(:disabled) {
		background: color-mix(in srgb, var(--color-primary) 88%, white);
	}
	.btn-secondary {
		background: var(--color-surface);
		border-color: var(--color-border);
		color: inherit;
	}
	.btn-secondary:hover:not(:disabled) {
		background: var(--color-primary-soft);
	}
	.btn-danger {
		background: var(--color-surface);
		border-color: #e3b4b0;
		color: #8a1c13;
	}
	.btn-danger:hover:not(:disabled) {
		background: #fdecea;
	}
	.inline {
		width: auto;
	}
	.btn:disabled {
		opacity: 0.6;
		cursor: default;
	}
</style>

<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { HTMLButtonAttributes } from 'svelte/elements';

	type Props = HTMLButtonAttributes & {
		variant?: 'primary' | 'secondary' | 'danger';
		/** As wide as its text instead of the full width. */
		inline?: boolean;
		children: Snippet;
	};
	let { variant = 'primary', type = 'submit', inline = false, children, ...rest }: Props = $props();
</script>

<button {type} class="btn btn-{variant}" class:inline {...rest}>{@render children()}</button>

<style>
	.btn {
		width: 100%;
		padding: 0.75rem 1rem;
		border-radius: var(--radius, 0.5rem);
		font: inherit;
		font-weight: 600;
		cursor: pointer;
		border: 1px solid transparent;
	}
	.btn-primary {
		background: var(--color-primary, #0b3d5c);
		color: var(--color-on-primary, #fff);
	}
	.btn-secondary {
		background: transparent;
		border-color: var(--color-border, #c8d2da);
		color: inherit;
	}
	.btn-danger {
		background: transparent;
		border-color: #e3b4b0;
		color: #8a1c13;
	}
	.inline {
		width: auto;
	}
	.btn:disabled {
		opacity: 0.6;
		cursor: default;
	}
</style>

<script lang="ts">
	import type { Snippet } from 'svelte';
	import Icon from './Icon.svelte';
	import type { IconName } from './icons';

	type Props = {
		icon: IconName;
		title: string;
		/** What happens when you tap it, in one short sentence. */
		description?: string;
		/** A link... */
		href?: string;
		/** ...or a form that posts here (e.g. "/practice?/quick"). */
		action?: string;
		/** Hidden inputs of the form. */
		fields?: Record<string, string>;
		/** Filled with the primary color: the main thing to do on the page. */
		featured?: boolean;
		/** Extra content under the description (e.g. a count). */
		children?: Snippet;
	};
	let { icon, title, description, href, action, fields = {}, featured = false, children }: Props = $props();
</script>

{#snippet body()}
	<span class="icon-circle"><Icon name={icon} size="1.4rem" /></span>
	<span class="text">
		<strong>{title}</strong>
		{#if description}<span class="desc">{description}</span>{/if}
		{@render children?.()}
	</span>
	<span class="go"><Icon name="arrow" size="1.1rem" /></span>
{/snippet}

{#if action}
	<form method="POST" {action} class="wrap">
		{#each Object.entries(fields) as [name, value] (name)}<input type="hidden" {name} {value} />{/each}
		<button class="action" class:featured>{@render body()}</button>
	</form>
{:else}
	<a {href} class="action" class:featured>{@render body()}</a>
{/if}

<style>
	.wrap {
		display: contents;
	}
	.action {
		display: flex;
		align-items: center;
		gap: 0.9rem;
		width: 100%;
		padding: 0.9rem 1rem 0.9rem 0.9rem;
		border: 1px solid transparent;
		border-radius: var(--radius);
		background: var(--color-surface);
		box-shadow: var(--shadow);
		color: inherit;
		font: inherit;
		text-align: left;
		text-decoration: none;
		cursor: pointer;
		transition:
			border-color 0.15s,
			transform 0.15s;
	}
	.action:hover {
		border-color: var(--color-primary);
		transform: translateY(-1px);
	}
	.text {
		flex: 1;
		display: grid;
		gap: 0.15rem;
		min-width: 0;
	}
	.desc {
		font-size: 0.9rem;
		color: var(--color-muted);
	}
	.go {
		display: grid;
		place-items: center;
		flex: none;
		width: 2.25rem;
		height: 2.25rem;
		border-radius: var(--radius-pill);
		background: var(--color-bg);
		transition: background 0.15s;
	}
	.action:hover .go {
		background: var(--color-primary);
		color: var(--color-on-primary);
	}
	.featured {
		background: var(--color-primary);
		color: var(--color-on-primary);
	}
	.featured .icon-circle,
	.featured .go {
		background: rgb(255 255 255 / 0.16);
		color: inherit;
	}
	.featured .desc {
		color: inherit;
		opacity: 0.8;
	}
	.featured:hover {
		border-color: transparent;
	}
</style>

<script lang="ts">
	/** A group of options as links (segmented control): the selected one is aria-current. */
	type Option = { value: string; label: string };
	type Props = { label: string; options: Option[]; current: string; href: (value: string) => string };
	let { label, options, current, href }: Props = $props();
</script>

<nav class="choices" aria-label={label}>
	<span class="title">{label}</span>
	<div class="options">
		{#each options as o (o.value)}
			<a href={href(o.value)} aria-current={o.value === current ? 'true' : undefined}>{o.label}</a>
		{/each}
	</div>
</nav>

<style>
	.choices {
		display: grid;
		gap: 0.3rem;
	}
	.title {
		font-size: 0.85rem;
		opacity: 0.75;
	}
	.options {
		display: flex;
		flex-wrap: wrap;
		gap: 0.35rem;
	}
	a {
		padding: 0.4rem 0.75rem;
		border: 1px solid var(--color-border, #c8d2da);
		border-radius: 999px;
		color: inherit;
		text-decoration: none;
		font-size: 0.95rem;
	}
	a:hover {
		border-color: var(--color-primary, #0b3d5c);
	}
	a[aria-current='true'] {
		background: var(--color-primary, #0b3d5c);
		border-color: var(--color-primary, #0b3d5c);
		color: var(--color-on-primary, #fff);
	}
</style>

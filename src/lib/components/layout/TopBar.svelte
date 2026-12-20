<script lang="ts">
	import { page } from '$app/state';

	type Link = { href: string; label: string };
	type Props = { links: Link[]; /** Extra link on the right (e.g. switch to the other area). */ aside?: Link | null };
	let { links, aside = null }: Props = $props();

	// The deepest matching link is active ("/instructor" must not stay active on "/instructor/groups")
	const activeHref = $derived(
		links
			.map((l) => l.href)
			.filter((h) => page.url.pathname === h || page.url.pathname.startsWith(h === '/' ? '/__none__' : `${h}/`))
			.sort((a, b) => b.length - a.length)[0]
	);
</script>

<header class="bar">
	<nav>
		{#each links as l (l.href)}
			<a href={l.href} aria-current={l.href === activeHref ? 'page' : undefined}>{l.label}</a>
		{/each}
	</nav>
	<div class="right">
		{#if aside}<a href={aside.href}>{aside.label}</a>{/if}
		<a href="/change-password">Contraseña</a>
		<form method="POST" action="/logout">
			<button class="link">Salir</button>
		</form>
	</div>
</header>

<style>
	.bar {
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: 1rem;
		padding: 0.75rem 1rem;
		background: var(--color-primary, #0b3d5c);
		color: var(--color-on-primary, #fff);
	}
	nav,
	.right {
		display: flex;
		flex-wrap: wrap;
		gap: 1rem;
		align-items: center;
	}
	a,
	.link {
		color: inherit;
		text-decoration: none;
		opacity: 0.8;
		font: inherit;
	}
	a[aria-current='page'] {
		opacity: 1;
		font-weight: 700;
		text-decoration: underline;
		text-underline-offset: 0.3em;
	}
	.link {
		background: none;
		border: 0;
		cursor: pointer;
		padding: 0;
	}
</style>

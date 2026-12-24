<script lang="ts">
	import type { Snippet } from 'svelte';
	import { page } from '$app/state';
	import { SCHOOL_NAME } from '$lib/brand';
	import Icon from '$lib/components/ui/Icon.svelte';
	import { activeHref, type NavLink } from '$lib/nav';

	type Props = {
		/** Where the logo goes ("Inicio" of this area). */
		home: string;
		links: NavLink[];
		/** Links at the bottom of the menu (e.g. switch to the other area). */
		extra?: NavLink[];
		person: { fullName?: string | null; email: string };
		/** The menu column on desktop. Below 1024px it is a drawer opened by the hamburger. */
		side?: 'left' | 'right';
		/** Max width of the page content. */
		width?: string;
		children: Snippet;
	};
	let { home, links, extra = [], person, side = 'right', width = '60rem', children }: Props = $props();

	const active = $derived(activeHref([...links, ...extra].map((l) => l.href), page.url.pathname));
	const name = $derived(person.fullName?.trim() || person.email);

	// The drawer is a popover: it opens and closes without JS (and with Esc or a tap outside).
	// With JS it also closes after navigating.
	let drawer = $state<HTMLElement>();
	$effect(() => {
		void page.url.pathname;
		if (drawer?.matches(':popover-open')) drawer.hidePopover();
	});
</script>

<div class="shell" class:left={side === 'left'} style:--content-width={width}>
	<header class="bar">
		<a class="brand" href={home}><img src="/logo.svg" alt="" /><span>{SCHOOL_NAME}</span></a>
		<button type="button" class="round" popovertarget="app-menu" aria-label="Abrir el menú">
			<Icon name="menu" />
		</button>
	</header>

	<div class="main">
		{@render children()}
	</div>

	<nav id="app-menu" class="menu" popover="auto" aria-label="Menú" bind:this={drawer}>
		<div class="menu-head">
			<a class="brand" href={home} title="Ir al inicio"><img src="/logo.svg" alt="" /><span>{SCHOOL_NAME}</span></a>
			<button type="button" class="round close" popovertarget="app-menu" popovertargetaction="hide" aria-label="Cerrar el menú">
				<Icon name="close" />
			</button>
		</div>

		{#snippet item(l: NavLink)}
			<li>
				<a href={l.href} class="item" aria-current={l.href === active ? 'page' : undefined}>
					<span class="icon-circle ico"><Icon name={l.icon} /></span>
					<span class="text">
						<strong>{l.label}</strong>
						{#if l.hint}<small>{l.hint}</small>{/if}
					</span>
				</a>
			</li>
		{/snippet}

		<ul class="items">
			{#each links as l (l.href)}{@render item(l)}{/each}
		</ul>

		<div class="foot">
			{#if extra.length}
				<ul class="items">
					{#each extra as l (l.href)}{@render item(l)}{/each}
				</ul>
			{/if}
			<div class="person">
				<span class="avatar" aria-hidden="true">{name.charAt(0).toUpperCase()}</span>
				<span class="who" title={person.email}>{name}</span>
			</div>
			<div class="account">
				<a href="/change-password" class="chip"><Icon name="key" size="1rem" /> Contraseña</a>
				<form method="POST" action="/logout">
					<button class="chip"><Icon name="logout" size="1rem" /> Salir</button>
				</form>
			</div>
		</div>
	</nav>
</div>

<style>
	.shell {
		min-height: 100dvh;
	}
	.main {
		max-width: var(--content-width);
		margin: 0 auto;
		padding: 1.25rem 1rem 3rem;
	}

	.brand {
		display: inline-flex;
		align-items: center;
		gap: 0.6rem;
		color: inherit;
		text-decoration: none;
		font-weight: 800;
		font-size: 1.25rem;
		letter-spacing: -0.01em;
	}
	.brand img {
		width: 2.25rem;
		height: 2.25rem;
		padding: 0.35rem;
		border-radius: var(--radius-pill);
		background: var(--color-primary-soft);
	}
	.round {
		display: grid;
		place-items: center;
		width: 2.75rem;
		height: 2.75rem;
		border: 0;
		border-radius: var(--radius-pill);
		background: var(--color-surface);
		color: inherit;
		box-shadow: var(--shadow);
		cursor: pointer;
	}

	/* Mobile and tablet: top bar with the hamburger, the menu is a drawer */
	.bar {
		position: sticky;
		top: 0;
		z-index: 10;
		display: flex;
		justify-content: space-between;
		align-items: center;
		padding: 0.75rem 1rem;
		background: color-mix(in srgb, var(--color-bg) 85%, transparent);
		backdrop-filter: blur(8px);
	}
	.menu {
		inset: 0 0 0 auto;
		width: min(20rem, 88vw);
		height: 100dvh;
		max-height: none;
		margin: 0;
		padding: 1rem;
		border: 0;
		background: var(--color-surface);
		color: inherit;
		box-shadow: var(--shadow-lg);
		flex-direction: column;
		gap: 1rem;
		overflow-y: auto;
	}
	.left .menu {
		inset: 0 auto 0 0;
	}
	.menu:popover-open {
		display: flex;
	}
	.menu::backdrop {
		background: rgb(10 25 40 / 0.35);
	}

	.menu-head {
		display: flex;
		justify-content: space-between;
		align-items: center;
		padding: 0.25rem 0.25rem 0.5rem;
	}
	.close {
		box-shadow: none;
		background: var(--color-bg);
	}

	.items {
		display: grid;
		gap: 0.25rem;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.item {
		display: flex;
		align-items: center;
		gap: 0.75rem;
		padding: 0.4rem 1rem 0.4rem 0.4rem;
		border-radius: var(--radius-pill);
		color: inherit;
		text-decoration: none;
		transition: background 0.15s;
	}
	.item:hover {
		background: var(--color-bg);
	}
	.ico {
		width: 2.5rem;
		height: 2.5rem;
	}
	.text {
		display: grid;
		line-height: 1.2;
	}
	.text small {
		font-size: 0.78rem;
		color: var(--color-muted);
	}
	.item[aria-current='page'] {
		background: var(--color-primary);
		color: var(--color-on-primary);
	}
	.item[aria-current='page'] .ico {
		background: rgb(255 255 255 / 0.16);
		color: inherit;
	}
	.item[aria-current='page'] small {
		color: inherit;
		opacity: 0.75;
	}

	.foot {
		margin-top: auto;
		display: grid;
		gap: 0.75rem;
		padding-top: 1rem;
		border-top: 1px solid var(--color-border);
	}
	.person {
		display: flex;
		align-items: center;
		gap: 0.6rem;
		padding: 0 0.4rem;
		min-width: 0;
	}
	.avatar {
		display: grid;
		place-items: center;
		flex: none;
		width: 2.25rem;
		height: 2.25rem;
		border-radius: var(--radius-pill);
		background: var(--color-accent);
		color: var(--color-on-primary);
		font-weight: 700;
	}
	.who {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		font-size: 0.9rem;
	}
	.account {
		display: flex;
		gap: 0.5rem;
	}
	.account form {
		display: contents;
	}
	.chip {
		flex: 1;
		display: inline-flex;
		justify-content: center;
		align-items: center;
		gap: 0.4rem;
		padding: 0.55rem 0.75rem;
		border: 1px solid var(--color-border);
		border-radius: var(--radius-pill);
		background: none;
		color: inherit;
		font: inherit;
		font-size: 0.88rem;
		text-decoration: none;
		cursor: pointer;
	}
	.chip:hover {
		background: var(--color-bg);
	}

	/* Desktop: the menu is a fixed column next to the content */
	@media (min-width: 1024px) {
		.shell {
			display: grid;
			grid-template-columns: minmax(0, 1fr) 18rem;
			align-items: start;
		}
		.shell.left {
			grid-template-columns: 18rem minmax(0, 1fr);
		}
		.bar,
		.close {
			display: none;
		}
		.main {
			width: 100%;
			padding: 2rem 2rem 4rem;
			grid-row: 1;
		}
		.menu {
			position: sticky;
			top: 1rem;
			inset: auto;
			display: flex;
			width: auto;
			height: calc(100dvh - 2rem);
			margin: 1rem;
			border-radius: 2rem;
			box-shadow: var(--shadow);
			grid-row: 1;
		}
		.left .menu {
			inset: auto;
			grid-column: 1;
		}
		.menu::backdrop {
			display: none;
		}
	}
</style>

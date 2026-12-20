<script lang="ts">
	/**
	 * Temporary passwords just created or reset. They are shown only once (never stored), so the
	 * instructor can copy them or print one slip per student, with the instructions to sign in.
	 */
	type Account = { email: string; fullName: string | null; password: string };
	type Props = { accounts: Account[]; reset?: boolean; loginUrl: string };
	let { accounts, reset = false, loginUrl }: Props = $props();

	let copied = $state(false);
	async function copy() {
		const lines = accounts.map((a) => [a.fullName ?? '', a.email, a.password].join('\t'));
		await navigator.clipboard.writeText(['Nombre\tEmail\tContraseña temporal', ...lines].join('\n'));
		copied = true;
	}
</script>

<section class="sheet print-area" role="status">
	<div class="no-print stack">
		<p>
			{reset ? 'Contraseña nueva' : accounts.length === 1 ? 'Cuenta creada' : `${accounts.length} cuentas creadas`}.
			Pasale a cada uno su contraseña temporal; la van a tener que cambiar al entrar.
			<strong>No se vuelven a mostrar:</strong> copialas o imprimilas ahora.
		</p>
		<div class="row">
			<button type="button" class="action" onclick={copy}>{copied ? 'Copiado ✓' : 'Copiar (para pegar en una planilla)'}</button>
			<button type="button" class="action" onclick={() => window.print()}>Imprimir</button>
		</div>
	</div>

	<ul>
		{#each accounts as a (a.email)}
			<li class="slip">
				{#if a.fullName}<strong>{a.fullName}</strong>{/if}
				<span>Usuario: {a.email}</span>
				<span>Contraseña temporal: <code>{a.password}</code></span>
				<small>Entrá a {loginUrl} con tu email y esta contraseña. Te va a pedir que elijas una nueva.</small>
			</li>
		{/each}
	</ul>
</section>

<style>
	.sheet {
		padding: 1rem;
		border-radius: var(--radius, 0.5rem);
		background: #fff6dc;
	}
	p {
		margin: 0;
	}
	ul {
		list-style: none;
		margin: 1rem 0 0;
		padding: 0;
		display: grid;
		gap: 0.5rem;
	}
	.slip {
		display: grid;
		gap: 0.15rem;
		padding: 0.6rem 0.75rem;
		background: #fff;
		border: 1px dashed var(--color-border, #c8d2da);
		border-radius: var(--radius, 0.5rem);
		break-inside: avoid;
	}
	code {
		font-size: 1.15rem;
		letter-spacing: 0.08em;
		user-select: all;
	}
	small {
		opacity: 0.75;
	}
	.action {
		padding: 0.45rem 0.8rem;
		font: inherit;
		background: #fff;
		border: 1px solid var(--color-border, #c8d2da);
		border-radius: var(--radius, 0.5rem);
		cursor: pointer;
	}
	@media print {
		.sheet {
			background: none;
			padding: 0;
		}
	}
</style>

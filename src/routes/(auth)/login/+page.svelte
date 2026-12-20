<script lang="ts">
	import AuthCard from '$lib/components/auth/AuthCard.svelte';
	import Button from '$lib/components/ui/Button.svelte';
	import TextField from '$lib/components/ui/TextField.svelte';

	let { data, form } = $props();
</script>

<AuthCard title="Ingresar" error={form?.error ?? data.error}>
	{#if data.google}
		<form method="POST" action="?/google">
			<Button>Continuar con Google</Button>
		</form>
		<p class="divider">o con la contraseña que te dio la escuela</p>
	{:else}
		<p class="divider">Entrá con tu email y la contraseña que te dio la escuela.</p>
	{/if}

	<form method="POST" action="?/password" class="stack">
		<TextField label="Email" name="email" type="email" autocomplete="email" required value={form?.email ?? ''} />
		<TextField label="Contraseña" name="password" type="password" autocomplete="current-password" required />
		<Button variant={data.google ? 'secondary' : 'primary'}>Ingresar</Button>
	</form>
	{#if !data.google}
		<p class="divider">¿Te olvidaste la contraseña? Pedile una nueva a tu instructor.</p>
	{/if}
</AuthCard>

<style>
	.divider {
		margin: 0;
		text-align: center;
		font-size: 0.85rem;
		opacity: 0.7;
	}
</style>

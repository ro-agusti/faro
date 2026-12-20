<script lang="ts">
	import AuthCard from '$lib/components/auth/AuthCard.svelte';
	import Button from '$lib/components/ui/Button.svelte';
	import TextField from '$lib/components/ui/TextField.svelte';

	let { data, form } = $props();
</script>

<AuthCard title={data.forced ? 'Elegí tu contraseña' : 'Cambiar contraseña'} error={form?.error}>
	<form method="POST" class="stack">
		<TextField label="Nueva contraseña" name="password" type="password" autocomplete="new-password" minlength={8} required />
		<TextField label="Repetila" name="confirm" type="password" autocomplete="new-password" minlength={8} required />
		<Button>{data.forced ? 'Guardar y entrar' : 'Guardar'}</Button>
	</form>
	{#if data.forced}
		<p class="note">La contraseña que te dio la escuela es temporal: elegí una propia, de al menos 8 caracteres.</p>
	{:else}
		<p class="note"><a href={data.back}>Cancelar</a></p>
	{/if}
</AuthCard>


<style>
	.note {
		margin: 0;
		text-align: center;
		font-size: 0.85rem;
		opacity: 0.75;
	}
</style>
